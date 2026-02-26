import { useState, useCallback, useRef, useEffect } from 'react';
import { getDatabase, ref, set, get, onValue, update, remove, push, onDisconnect } from 'firebase/database';
import { createRoom } from '../firebase';
import { MATCHMAKING_CONFIG, RANKED_MATCH_CONFIG } from '../utils/mmrCalculation';

export function useMatchmaking() {
  // Queue state
  const [queueStatus, setQueueStatus] = useState('idle'); // idle, searching, matched, error
  const [queueTime, setQueueTime] = useState(0);
  const [currentSearchRange, setCurrentSearchRange] = useState(MATCHMAKING_CONFIG.INITIAL_SEARCH_RANGE);
  const [matchData, setMatchData] = useState(null);
  const [error, setError] = useState(null);

  // Refs
  const queueEntryIdRef = useRef(null);
  const userDataRef = useRef(null);
  const queueTimerRef = useRef(null);
  const rangeExpanderRef = useRef(null);
  const matchCheckerRef = useRef(null);
  const unsubscribeRef = useRef(null);
  const isLeavingRef = useRef(false);

  // Clear all timers
  const clearTimers = useCallback(() => {
    if (queueTimerRef.current) {
      clearInterval(queueTimerRef.current);
      queueTimerRef.current = null;
    }
    if (rangeExpanderRef.current) {
      clearInterval(rangeExpanderRef.current);
      rangeExpanderRef.current = null;
    }
    if (matchCheckerRef.current) {
      clearInterval(matchCheckerRef.current);
      matchCheckerRef.current = null;
    }
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
  }, []);

  // Cleanup function
  const cleanup = useCallback(() => {
    clearTimers();
    queueEntryIdRef.current = null;
    userDataRef.current = null;
  }, [clearTimers]);

  // Expand search range over time
  const expandSearchRange = useCallback(async () => {
    if (!queueEntryIdRef.current || isLeavingRef.current) return;

    const db = getDatabase();
    const entryRef = ref(db, `matchmaking/queue/${queueEntryIdRef.current}`);

    try {
      const snapshot = await get(entryRef);
      if (!snapshot.exists()) return;

      const entry = snapshot.val();
      const newRange = Math.min(
        entry.searchRange + MATCHMAKING_CONFIG.RANGE_EXPANSION_AMOUNT,
        MATCHMAKING_CONFIG.MAX_SEARCH_RANGE
      );

      await update(entryRef, {
        searchRange: newRange,
        lastRangeExpansion: Date.now()
      });

      setCurrentSearchRange(newRange);
      console.log('🔍 Search range expanded to:', newRange);
    } catch (err) {
      console.error('Error expanding search range:', err);
    }
  }, []);

  // Find and create match
  const findMatch = useCallback(async () => {
    if (!queueEntryIdRef.current || !userDataRef.current || isLeavingRef.current) return;

    const db = getDatabase();
    const queueRef = ref(db, 'matchmaking/queue');

    try {
      const snapshot = await get(queueRef);
      if (!snapshot.exists()) return;

      const entries = snapshot.val();
      const myEntry = entries[queueEntryIdRef.current];

      if (!myEntry || myEntry.status !== 'searching') return;

      // Find compatible opponent
      for (const [entryId, entry] of Object.entries(entries)) {
        // Skip self
        if (entryId === queueEntryIdRef.current) continue;
        // Skip non-searching entries
        if (entry.status !== 'searching') continue;
        // Skip same user (shouldn't happen but safety check)
        if (entry.uid === userDataRef.current.uid) continue;

        const mmrDiff = Math.abs(myEntry.mmr - entry.mmr);
        const maxRange = Math.max(myEntry.searchRange, entry.searchRange);

        if (mmrDiff <= maxRange) {
          console.log('🎯 Match found!', { myMMR: myEntry.mmr, oppMMR: entry.mmr, diff: mmrDiff });
          await createRankedMatch(myEntry, entry, entryId);
          return;
        }
      }
    } catch (err) {
      console.error('Error finding match:', err);
    }
  }, []);

  // Create ranked room when match found
  const createRankedMatch = useCallback(async (myEntry, oppEntry, oppEntryId) => {
    if (isLeavingRef.current) return;

    const db = getDatabase();

    try {
      // Mark both as matched atomically
      await update(ref(db, `matchmaking/queue/${queueEntryIdRef.current}`), {
        status: 'matched'
      });
      await update(ref(db, `matchmaking/queue/${oppEntryId}`), {
        status: 'matched'
      });

      // Determine host (higher MMR is host for slight advantage of moving first on toss)
      const iAmHost = myEntry.mmr >= oppEntry.mmr;
      const host = iAmHost ? myEntry : oppEntry;
      const guest = iAmHost ? oppEntry : myEntry;

      // Create ranked room (3 overs as per config)
      const roomCode = await createRoom(
        host.displayName,
        RANKED_MATCH_CONFIG.BALLS,
        RANKED_MATCH_CONFIG.WICKETS
      );

      // Update room with ranked data (set gameState to 'playing' since ranked skips toss/lobby)
      const roomRef = ref(db, `rooms/${roomCode}`);
      await update(roomRef, {
        gameState: 'playing',
        isRanked: true,
        hostUID: host.uid,
        guestUID: guest.uid,
        hostMMR: host.mmr,
        guestMMR: guest.mmr,
        hostTier: host.tier,
        guestTier: guest.tier,
        mmrCalculated: false,
        battingTeam: 'host',
        // Pre-fill guest
        guest: {
          name: guest.displayName,
          element: null,
          ready: false
        }
      });

      // Notify both players via queue entry
      await update(ref(db, `matchmaking/queue/${queueEntryIdRef.current}`), {
        matchedRoomCode: roomCode,
        isHost: iAmHost
      });
      await update(ref(db, `matchmaking/queue/${oppEntryId}`), {
        matchedRoomCode: roomCode,
        isHost: !iAmHost
      });

      console.log('✅ Ranked match created:', roomCode);
    } catch (err) {
      console.error('Error creating ranked match:', err);
      setError('Failed to create match');
      setQueueStatus('error');
    }
  }, []);

  // Listen for match result
  const listenForMatch = useCallback((entryId) => {
    const db = getDatabase();
    const entryRef = ref(db, `matchmaking/queue/${entryId}`);

    unsubscribeRef.current = onValue(entryRef, (snapshot) => {
      if (isLeavingRef.current) return;

      if (snapshot.exists()) {
        const entry = snapshot.val();

        // Check if matched
        if (entry.status === 'matched' && entry.matchedRoomCode) {
          console.log('🎉 Match notification received:', entry.matchedRoomCode);
          setMatchData({
            roomCode: entry.matchedRoomCode,
            isHost: entry.isHost
          });
          setQueueStatus('matched');
          cleanup();
        }
      } else {
        // Entry was deleted (e.g., timeout or error)
        console.log('⚠️ Queue entry no longer exists');
        setQueueStatus('idle');
        cleanup();
      }
    });
  }, [cleanup]);

  // Join matchmaking queue
  const joinQueue = useCallback(async (user, profile) => {
    if (!user || !profile?.ranked) {
      setError('Must be logged in with ranked profile');
      setQueueStatus('error');
      return;
    }

    if (queueStatus === 'searching') {
      console.log('Already in queue');
      return;
    }

    isLeavingRef.current = false;
    const db = getDatabase();
    const queueRef = ref(db, 'matchmaking/queue');
    const entryRef = push(queueRef);

    const queueEntry = {
      uid: user.uid,
      displayName: profile.displayName,
      photoURL: user.photoURL || null,
      mmr: profile.ranked.mmr,
      tier: profile.ranked.tier,
      queuedAt: Date.now(),
      searchRange: MATCHMAKING_CONFIG.INITIAL_SEARCH_RANGE,
      maxSearchRange: MATCHMAKING_CONFIG.MAX_SEARCH_RANGE,
      lastRangeExpansion: Date.now(),
      status: 'searching'
    };

    try {
      await set(entryRef, queueEntry);

      // Set up auto-remove on disconnect
      onDisconnect(entryRef).remove();

      queueEntryIdRef.current = entryRef.key;
      userDataRef.current = { uid: user.uid, ...queueEntry };

      setQueueStatus('searching');
      setQueueTime(0);
      setCurrentSearchRange(MATCHMAKING_CONFIG.INITIAL_SEARCH_RANGE);
      setError(null);
      setMatchData(null);

      console.log('🔍 Joined queue:', queueEntry);

      // Start queue timer
      queueTimerRef.current = setInterval(() => {
        setQueueTime(prev => {
          const newTime = prev + 1;
          // Check for timeout
          if (newTime * 1000 >= MATCHMAKING_CONFIG.QUEUE_TIMEOUT) {
            console.log('⏰ Queue timeout');
            leaveQueue();
            setError('No opponents found. Try again later.');
            setQueueStatus('error');
          }
          return newTime;
        });
      }, 1000);

      // Start range expansion timer
      rangeExpanderRef.current = setInterval(() => {
        expandSearchRange();
      }, MATCHMAKING_CONFIG.RANGE_EXPANSION_INTERVAL);

      // Start match checking
      matchCheckerRef.current = setInterval(() => {
        findMatch();
      }, MATCHMAKING_CONFIG.MATCH_CHECK_INTERVAL);

      // Listen for match
      listenForMatch(entryRef.key);

    } catch (err) {
      console.error('Error joining queue:', err);
      setError('Failed to join queue');
      setQueueStatus('error');
    }
  }, [queueStatus, expandSearchRange, findMatch, listenForMatch]);

  // Leave matchmaking queue
  const leaveQueue = useCallback(async () => {
    isLeavingRef.current = true;

    if (queueEntryIdRef.current) {
      const db = getDatabase();
      try {
        await remove(ref(db, `matchmaking/queue/${queueEntryIdRef.current}`));
        console.log('👋 Left queue');
      } catch (err) {
        console.error('Error leaving queue:', err);
      }
    }

    cleanup();
    setQueueStatus('idle');
    setQueueTime(0);
    setCurrentSearchRange(MATCHMAKING_CONFIG.INITIAL_SEARCH_RANGE);
    setMatchData(null);
    setError(null);
  }, [cleanup]);

  // Reset state (after entering a match)
  const resetMatchData = useCallback(() => {
    setMatchData(null);
    setQueueStatus('idle');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isLeavingRef.current = true;
      cleanup();
    };
  }, [cleanup]);

  return {
    // State
    queueStatus,
    queueTime,
    currentSearchRange,
    matchData,
    error,

    // Actions
    joinQueue,
    leaveQueue,
    resetMatchData
  };
}

export default useMatchmaking;
