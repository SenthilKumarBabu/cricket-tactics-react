import { useState, useCallback, useRef, useEffect } from 'react';
import { getDatabase, ref, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import {
  subscribeToRoom,
  joinRoom,
  updateGameState,
  deleteRoom,
  removeGuest
} from '../firebase';

// Reconnection settings
const MAX_RECONNECT_ATTEMPTS = 5;
const INITIAL_RECONNECT_DELAY = 1000; // 1 second
const MAX_RECONNECT_DELAY = 16000; // 16 seconds

export function useMultiplayerRoom() {
  // Room state
  const [room, setRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [isHost, setIsHost] = useState(false);

  // Connection state
  const [isConnected, setIsConnected] = useState(true);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [opponentLeft, setOpponentLeft] = useState(false);

  // Refs
  const unsubscribeRoom = useRef(null);
  const unsubscribeConnection = useRef(null);
  const reconnectTimeout = useRef(null);
  const playerNameRef = useRef('');
  const lastRoomDataRef = useRef(null);
  const isLeavingRef = useRef(false);
  const onRoomUpdateRef = useRef(null);

  // Clear reconnect timeout
  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null;
    }
  }, []);

  // Cleanup subscriptions
  const cleanupSubscriptions = useCallback(() => {
    if (unsubscribeRoom.current) {
      unsubscribeRoom.current();
      unsubscribeRoom.current = null;
    }
  }, []);

  // Subscribe to room updates — uses onRoomUpdateRef so the Firebase closure
  // always calls the LATEST callback, not a stale one captured at init time.
  const subscribeToRoomUpdates = useCallback((code) => {
    cleanupSubscriptions();

    console.log('📡 [MultiRoom] Subscribing to room:', code);

    unsubscribeRoom.current = subscribeToRoom(code, (roomData) => {
      if (isLeavingRef.current) return;

      if (roomData) {
        // Detect guest leaving: guest was present before but now null, and game was past 'waiting'
        const prevData = lastRoomDataRef.current;
        if (prevData?.guest && !roomData.guest && roomData.gameState !== 'waiting') {
          console.log('👋 [MultiRoom] Guest left the room');
          setOpponentLeft(true);
        }

        console.log('📡 [MultiRoom] Room update received');
        lastRoomDataRef.current = roomData;
        setRoom(roomData);
        setIsConnected(true);
        setIsReconnecting(false);
        setReconnectAttempt(0);
        setConnectionError(null);
        onRoomUpdateRef.current?.(roomData);
      } else {
        // Room was deleted (host left)
        console.log('⚠️ [MultiRoom] Room no longer exists - opponent left');
        setOpponentLeft(true);
        setRoom(null);
      }
    });
  }, [cleanupSubscriptions]);

  // Schedule reconnection with exponential backoff
  const scheduleReconnect = useCallback((code, playerName, host, onReconnectFail) => {
    if (isLeavingRef.current) return;

    setReconnectAttempt(prev => {
      const newAttempt = prev + 1;

      if (newAttempt > MAX_RECONNECT_ATTEMPTS) {
        console.log('❌ [MultiRoom] Max reconnect attempts reached');
        setIsReconnecting(false);
        setConnectionError('Failed to reconnect - please rejoin the room');
        onReconnectFail?.();
        return prev;
      }

      // Exponential backoff
      const delay = Math.min(INITIAL_RECONNECT_DELAY * Math.pow(2, prev), MAX_RECONNECT_DELAY);
      console.log(`🔄 [MultiRoom] Scheduling reconnect attempt ${newAttempt}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`);

      setConnectionError(`Reconnecting (${newAttempt}/${MAX_RECONNECT_ATTEMPTS})...`);
      setIsReconnecting(true);

      clearReconnectTimeout();
      reconnectTimeout.current = setTimeout(async () => {
        if (isLeavingRef.current) return;

        try {
          // For guests, try to rejoin the room
          if (!host) {
            console.log('🔄 [MultiRoom] Guest attempting to rejoin...');
            await joinRoom(code, playerName);
          }

          // Re-subscribe to room updates
          subscribeToRoomUpdates(code);

        } catch (err) {
          console.error('❌ [MultiRoom] Reconnect failed:', err);

          if (err.message === 'Room not found') {
            setConnectionError('Room no longer exists');
            setIsReconnecting(false);
            onReconnectFail?.();
          } else if (err.message === 'Room is full') {
            setConnectionError('Room is full');
            setIsReconnecting(false);
            onReconnectFail?.();
          } else {
            // Try again
            scheduleReconnect(code, playerName, host, onReconnectFail);
          }
        }
      }, delay);

      return newAttempt;
    });
  }, [clearReconnectTimeout, subscribeToRoomUpdates]);

  // Monitor Firebase connection state
  const monitorConnection = useCallback((code, playerName, host, onReconnectFail) => {
    const db = getDatabase();
    const connectedRef = ref(db, '.info/connected');

    console.log('👀 [MultiRoom] Monitoring Firebase connection');

    unsubscribeConnection.current = onValue(connectedRef, (snapshot) => {
      if (isLeavingRef.current) return;

      const connected = snapshot.val() === true;
      console.log(`📶 [MultiRoom] Firebase connection: ${connected ? 'online' : 'offline'}`);

      if (connected) {
        setIsConnected(true);

        // If we were reconnecting, re-subscribe to room
        if (isReconnecting) {
          console.log('🔄 [MultiRoom] Connection restored, re-subscribing...');
          subscribeToRoomUpdates(code);
        }

        // Set up presence / disconnect cleanup
        if (code) {
          const roomRef = ref(db, `rooms/${code}`);
          if (host) {
            onDisconnect(roomRef).update({
              'host/connected': false,
              'host/lastSeen': serverTimestamp()
            });
          } else {
            // Guest: remove self from room on unexpected disconnect
            onDisconnect(roomRef).update({
              guest: null
            });
          }
        }
      } else {
        setIsConnected(false);
        setConnectionError('Connection lost...');

        // Don't immediately try to reconnect - Firebase will handle it
        // But if we stay disconnected too long, schedule manual reconnect
        clearReconnectTimeout();
        reconnectTimeout.current = setTimeout(() => {
          if (!isLeavingRef.current && !isConnected) {
            scheduleReconnect(code, playerName, host, onReconnectFail);
          }
        }, 5000); // Wait 5 seconds before manual reconnect
      }
    });
  }, [clearReconnectTimeout, subscribeToRoomUpdates, scheduleReconnect, isReconnecting, isConnected]);

  // Initialize room subscription
  const initRoom = useCallback((code, playerName, host, onRoomUpdate, onReconnectFail) => {
    console.log('🎮 [MultiRoom] Initializing room:', { code, playerName, host });

    isLeavingRef.current = false;
    playerNameRef.current = playerName;
    onRoomUpdateRef.current = onRoomUpdate; // Store in ref so Firebase closure always gets latest
    setRoomCode(code);
    setIsHost(host);
    setConnectionError(null);
    setReconnectAttempt(0);
    setOpponentLeft(false);

    // Subscribe to room updates
    subscribeToRoomUpdates(code);

    // Monitor Firebase connection
    monitorConnection(code, playerName, host, onReconnectFail);
  }, [subscribeToRoomUpdates, monitorConnection]);

  // Manual reconnect
  const reconnect = useCallback(() => {
    if (!roomCode || isLeavingRef.current) return;

    console.log('🔄 [MultiRoom] Manual reconnect requested');
    setReconnectAttempt(0);
    setIsReconnecting(true);
    setConnectionError('Reconnecting...');

    // Re-subscribe (uses onRoomUpdateRef automatically)
    subscribeToRoomUpdates(roomCode);
  }, [roomCode, subscribeToRoomUpdates]);

  // Leave room
  const leaveRoom = useCallback(async () => {
    console.log('👋 [MultiRoom] Leaving room');
    isLeavingRef.current = true;

    clearReconnectTimeout();
    cleanupSubscriptions();

    if (unsubscribeConnection.current) {
      unsubscribeConnection.current();
      unsubscribeConnection.current = null;
    }

    if (roomCode) {
      try {
        if (isHost) {
          // Host deletes the entire room
          await deleteRoom(roomCode);
        } else {
          // Guest removes self from room so host is notified
          await removeGuest(roomCode);
        }
      } catch (err) {
        console.error('Error cleaning up room:', err);
      }
    }

    // Reset state
    setRoom(null);
    setRoomCode('');
    setIsHost(false);
    setIsConnected(true);
    setIsReconnecting(false);
    setConnectionError(null);
    setReconnectAttempt(0);
    setOpponentLeft(false);
    lastRoomDataRef.current = null;
  }, [isHost, roomCode, clearReconnectTimeout, cleanupSubscriptions]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isLeavingRef.current = true;
      clearReconnectTimeout();
      cleanupSubscriptions();
      if (unsubscribeConnection.current) {
        unsubscribeConnection.current();
      }
    };
  }, [clearReconnectTimeout, cleanupSubscriptions]);

  return {
    // State
    room,
    roomCode,
    isHost,
    isConnected,
    isReconnecting,
    connectionError,
    reconnectAttempt,
    opponentLeft,

    // Actions
    initRoom,
    leaveRoom,
    reconnect,
    setRoom, // For external updates
  };
}

export default useMultiplayerRoom;
