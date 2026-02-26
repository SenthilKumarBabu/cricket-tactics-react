import { useState, useCallback, useRef, useEffect } from 'react';
import {
  setVoiceOffer,
  setVoiceAnswer,
  addIceCandidate,
  subscribeToVoiceSignaling,
  clearVoiceSignaling
} from '../firebase';

// WebRTC configuration with STUN servers
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ]
};

// Audio constraints for better voice quality
const AUDIO_CONSTRAINTS = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  },
  video: false
};

// Speaking detection threshold (0-255)
const SPEAKING_THRESHOLD = 30;

// Reconnection settings
const MAX_RETRIES = 5;
const INITIAL_RETRY_DELAY = 1000; // 1 second
const MAX_RETRY_DELAY = 16000; // 16 seconds

export function useVoiceChat() {
  // State
  const [isMuted, setIsMuted] = useState(true); // Muted by default
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [error, setError] = useState(null);
  const [opponentSpeaking, setOpponentSpeaking] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // Refs for WebRTC objects (don't trigger re-renders)
  const peerConnection = useRef(null);
  const localStream = useRef(null);
  const remoteAudio = useRef(null);
  const signalingUnsubscribe = useRef(null);
  const roomCodeRef = useRef(null);
  const isHostRef = useRef(false);
  const audioContext = useRef(null);
  const analyser = useRef(null);
  const speakingCheckInterval = useRef(null);
  const processedCandidates = useRef(new Set());
  const answerProcessed = useRef(false);
  const reconnectTimeout = useRef(null);
  const isStopping = useRef(false);
  const wasConnected = useRef(false);
  const scheduleReconnectRef = useRef(null);

  // Clear reconnect timeout
  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null;
    }
  }, []);

  // Cleanup WebRTC connection (but optionally keep local stream)
  const cleanupConnection = useCallback((keepLocalStream = false) => {
    console.log('🧹 Cleaning up voice connection', { keepLocalStream });

    // Stop speaking detection
    if (speakingCheckInterval.current) {
      clearInterval(speakingCheckInterval.current);
      speakingCheckInterval.current = null;
    }

    // Close audio context
    if (audioContext.current) {
      audioContext.current.close().catch(() => {});
      audioContext.current = null;
    }

    // Unsubscribe from signaling
    if (signalingUnsubscribe.current) {
      signalingUnsubscribe.current();
      signalingUnsubscribe.current = null;
    }

    // Stop local stream only if not keeping it
    if (!keepLocalStream && localStream.current) {
      localStream.current.getTracks().forEach(track => track.stop());
      localStream.current = null;
    }

    // Close peer connection
    if (peerConnection.current) {
      peerConnection.current.close();
      peerConnection.current = null;
    }

    // Remove remote audio element
    if (remoteAudio.current) {
      remoteAudio.current.srcObject = null;
    }

    // Reset processed candidates for new connection
    processedCandidates.current = new Set();
    answerProcessed.current = false;
  }, []);

  // Full cleanup
  const cleanup = useCallback(() => {
    console.log('🧹 Full voice chat cleanup');
    isStopping.current = true;
    clearReconnectTimeout();
    cleanupConnection(false);

    // Clear voice data from Firebase
    if (roomCodeRef.current) {
      clearVoiceSignaling(roomCodeRef.current);
    }

    // Reset all state
    roomCodeRef.current = null;
    wasConnected.current = false;
    setIsConnected(false);
    setIsConnecting(false);
    setIsReconnecting(false);
    setOpponentSpeaking(false);
    setError(null);
    setRetryCount(0);
  }, [cleanupConnection, clearReconnectTimeout]);

  // Setup speaking detection for remote audio
  const setupSpeakingDetection = useCallback((stream) => {
    try {
      audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
      analyser.current = audioContext.current.createAnalyser();
      const source = audioContext.current.createMediaStreamSource(stream);
      source.connect(analyser.current);
      analyser.current.fftSize = 256;

      const dataArray = new Uint8Array(analyser.current.frequencyBinCount);

      speakingCheckInterval.current = setInterval(() => {
        if (analyser.current) {
          analyser.current.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
          setOpponentSpeaking(average > SPEAKING_THRESHOLD);
        }
      }, 100);
    } catch (err) {
      console.warn('Speaking detection not available:', err);
    }
  }, []);

  // Core connection logic
  const connect = useCallback(async (roomCode, isHost, isRetry = false) => {
    if (isStopping.current) {
      console.log('Voice chat is stopping, aborting connect');
      return;
    }

    console.log(`📞 ${isRetry ? 'Reconnecting' : 'Connecting'} voice chat: room=${roomCode}, isHost=${isHost}`);

    if (isRetry) {
      setIsReconnecting(true);
      // Clear old signaling data before retry
      await clearVoiceSignaling(roomCode);
    } else {
      setIsConnecting(true);
    }
    setError(null);

    try {
      // Get microphone access (reuse existing stream if available)
      if (!localStream.current) {
        localStream.current = await navigator.mediaDevices.getUserMedia(AUDIO_CONSTRAINTS);
        console.log('✅ Got microphone access');

        // Mute local audio by default
        localStream.current.getAudioTracks().forEach(track => {
          track.enabled = false;
        });
      }

      // Create peer connection
      peerConnection.current = new RTCPeerConnection(RTC_CONFIG);

      // Add local stream tracks to peer connection
      localStream.current.getTracks().forEach(track => {
        peerConnection.current.addTrack(track, localStream.current);
      });

      // Handle incoming remote stream
      peerConnection.current.ontrack = (event) => {
        console.log('🔊 Received remote audio track');
        const [remoteStream] = event.streams;

        // Create audio element for remote audio
        if (!remoteAudio.current) {
          remoteAudio.current = new Audio();
          remoteAudio.current.autoplay = true;
        }
        remoteAudio.current.srcObject = remoteStream;

        // Setup speaking detection
        setupSpeakingDetection(remoteStream);
      };

      // Handle ICE candidates
      peerConnection.current.onicecandidate = (event) => {
        if (event.candidate) {
          const player = isHost ? 'host' : 'guest';
          addIceCandidate(roomCode, player, event.candidate);
        }
      };

      // Handle connection state changes
      peerConnection.current.onconnectionstatechange = () => {
        const state = peerConnection.current?.connectionState;
        console.log('📡 Connection state:', state);

        if (state === 'connected') {
          setIsConnected(true);
          setIsConnecting(false);
          setIsReconnecting(false);
          setRetryCount(0);
          setError(null);
          wasConnected.current = true;
        } else if (state === 'disconnected') {
          // Temporary disconnection - wait before reconnecting
          console.log('⚠️ Voice chat disconnected, will attempt reconnect...');
          setIsConnected(false);
          setError('Reconnecting...');

          // Only auto-reconnect if we were previously connected and not stopping
          if (wasConnected.current && !isStopping.current && roomCodeRef.current) {
            scheduleReconnectRef.current?.();
          }
        } else if (state === 'failed') {
          console.log('❌ Voice chat connection failed');
          setIsConnected(false);
          setIsConnecting(false);
          setIsReconnecting(false);

          // Attempt reconnection if not stopping
          if (!isStopping.current && roomCodeRef.current) {
            scheduleReconnectRef.current?.();
          } else {
            setError('Connection failed');
          }
        }
      };

      // Handle ICE connection state (for additional monitoring)
      peerConnection.current.oniceconnectionstatechange = () => {
        const iceState = peerConnection.current?.iceConnectionState;
        console.log('🧊 ICE state:', iceState);

        if (iceState === 'failed') {
          // ICE failed - try to restart ICE
          console.log('🔄 ICE failed, attempting restart...');
          peerConnection.current?.restartIce?.();
        }
      };

      // Subscribe to signaling
      signalingUnsubscribe.current = subscribeToVoiceSignaling(roomCode, isHost, {
        onOffer: async (offer) => {
          // Guest receives offer
          if (!isHost && peerConnection.current && peerConnection.current.signalingState !== 'closed') {
            console.log('📥 Processing offer');
            try {
              await peerConnection.current.setRemoteDescription(new RTCSessionDescription(offer));
              const answer = await peerConnection.current.createAnswer();
              await peerConnection.current.setLocalDescription(answer);
              await setVoiceAnswer(roomCode, answer);
            } catch (err) {
              console.error('Error processing offer:', err);
            }
          }
        },
        onAnswer: async (answer) => {
          // Host receives answer
          if (isHost && peerConnection.current && !answerProcessed.current && peerConnection.current.signalingState !== 'closed') {
            console.log('📥 Processing answer');
            answerProcessed.current = true;
            try {
              await peerConnection.current.setRemoteDescription(new RTCSessionDescription(answer));
            } catch (err) {
              console.error('Error processing answer:', err);
            }
          }
        },
        onIceCandidate: async (candidate) => {
          // Both receive ICE candidates
          const candidateKey = `${candidate.candidate}-${candidate.sdpMid}`;
          if (!processedCandidates.current.has(candidateKey) && peerConnection.current && peerConnection.current.signalingState !== 'closed') {
            processedCandidates.current.add(candidateKey);
            try {
              await peerConnection.current.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
              // Ignore errors for candidates that arrive before remote description
              if (!err.message?.includes('remote description')) {
                console.warn('Error adding ICE candidate:', err);
              }
            }
          }
        }
      });

      // If host, create and send offer
      if (isHost) {
        console.log('📤 Creating offer (host)');
        const offer = await peerConnection.current.createOffer();
        await peerConnection.current.setLocalDescription(offer);
        await setVoiceOffer(roomCode, offer);
      }

    } catch (err) {
      console.error('❌ Voice chat error:', err);
      const errorMsg = err.name === 'NotAllowedError'
        ? 'Microphone access denied'
        : 'Failed to connect voice chat';
      setError(errorMsg);
      setIsConnecting(false);
      setIsReconnecting(false);

      // Don't auto-reconnect on permission denied
      if (err.name !== 'NotAllowedError' && !isStopping.current && roomCodeRef.current) {
        scheduleReconnectRef.current?.();
      }
    }
  }, [setupSpeakingDetection]);

  // Schedule reconnection with exponential backoff
  const scheduleReconnect = useCallback(() => {
    if (isStopping.current || !roomCodeRef.current) return;

    setRetryCount(prev => {
      const newCount = prev + 1;

      if (newCount > MAX_RETRIES) {
        console.log('❌ Max retries reached, giving up');
        setError('Connection failed - please rejoin the room');
        setIsReconnecting(false);
        return prev;
      }

      // Exponential backoff: 1s, 2s, 4s, 8s, 16s
      const delay = Math.min(INITIAL_RETRY_DELAY * Math.pow(2, prev), MAX_RETRY_DELAY);
      console.log(`🔄 Scheduling reconnect attempt ${newCount}/${MAX_RETRIES} in ${delay}ms`);

      setError(`Reconnecting (${newCount}/${MAX_RETRIES})...`);

      clearReconnectTimeout();
      reconnectTimeout.current = setTimeout(() => {
        if (!isStopping.current && roomCodeRef.current) {
          // Cleanup old connection but keep local stream
          cleanupConnection(true);
          // Reconnect
          connect(roomCodeRef.current, isHostRef.current, true);
        }
      }, delay);

      return newCount;
    });
  }, [connect, cleanupConnection, clearReconnectTimeout]);

  // Keep ref updated with latest scheduleReconnect
  useEffect(() => {
    scheduleReconnectRef.current = scheduleReconnect;
  }, [scheduleReconnect]);

  // Start voice chat
  const startVoiceChat = useCallback(async (roomCode, isHost) => {
    if (isConnecting || isConnected || isReconnecting) {
      console.log('Voice chat already starting or connected');
      return;
    }

    isStopping.current = false;
    roomCodeRef.current = roomCode;
    isHostRef.current = isHost;
    wasConnected.current = false;

    await connect(roomCode, isHost, false);
  }, [isConnecting, isConnected, isReconnecting, connect]);

  // Stop voice chat
  const stopVoiceChat = useCallback(() => {
    console.log('🛑 Stopping voice chat');
    cleanup();
  }, [cleanup]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (localStream.current) {
      const newMuted = !isMuted;
      localStream.current.getAudioTracks().forEach(track => {
        track.enabled = !newMuted;
      });
      setIsMuted(newMuted);
      console.log(newMuted ? '🔇 Muted' : '🎤 Unmuted');
    }
  }, [isMuted]);

  // Manual reconnect
  const reconnect = useCallback(() => {
    if (!roomCodeRef.current) return;

    console.log('🔄 Manual reconnect requested');
    setRetryCount(0);
    cleanupConnection(true);
    connect(roomCodeRef.current, isHostRef.current, true);
  }, [connect, cleanupConnection]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    isMuted,
    isConnected,
    isConnecting,
    isReconnecting,
    error,
    opponentSpeaking,
    retryCount,
    startVoiceChat,
    stopVoiceChat,
    toggleMute,
    reconnect
  };
}

export default useVoiceChat;
