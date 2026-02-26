import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get, onValue, update, remove, push } from 'firebase/database';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  increment,
  serverTimestamp
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDj1GfjSObtl8Mxf1-OteOlxQh6l1QEBw8",
  authDomain: "crickettactics.firebaseapp.com",
  databaseURL: "https://crickettactics-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "crickettactics",
  storageBucket: "crickettactics.firebasestorage.app",
  messagingSenderId: "306552033871",
  appId: "1:306552033871:web:52f74f6c98130347b3103a",
  measurementId: "G-XKS5G53ZMH"
};

console.log('🔥 Initializing Firebase...');
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const firestore = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
console.log('✅ Firebase initialized successfully');

// ============ AUTH FUNCTIONS ============

// Sign in with Google
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    console.log('✅ Signed in as:', user.displayName);

    // Create/update user profile in Firestore
    await createOrUpdateUserProfile(user);
    return user;
  } catch (error) {
    console.error('❌ Sign in error:', error);
    throw error;
  }
};

// Sign out
export const signOut = async () => {
  try {
    await firebaseSignOut(auth);
    console.log('✅ Signed out');
  } catch (error) {
    console.error('❌ Sign out error:', error);
    throw error;
  }
};

// Subscribe to auth state changes
export const subscribeToAuth = (callback) => {
  return onAuthStateChanged(auth, callback);
};

// ============ USER PROFILE FUNCTIONS ============

// Create or update user profile
export const createOrUpdateUserProfile = async (user) => {
  const userRef = doc(firestore, 'users', user.uid);

  try {
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      // New user - create profile with ranked stats
      await setDoc(userRef, {
        uid: user.uid,
        displayName: user.displayName || 'Player',
        email: user.email,
        photoURL: user.photoURL,
        stats: {
          matchesPlayed: 0,
          matchesWon: 0,
          matchesLost: 0,
          totalRuns: 0,
          totalWickets: 0,
          highestScore: 0,
          bestBowling: 0
        },
        // Ranked stats for competitive multiplayer
        ranked: {
          mmr: 1000,
          tier: 'bronze',
          rankedMatchesPlayed: 0,
          rankedMatchesWon: 0,
          rankedMatchesLost: 0,
          peakMMR: 1000,
          currentStreak: 0,
          lastRankedMatch: null
        },
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp()
      });
      console.log('✅ New user profile created with ranked stats');
    } else {
      // Existing user - update last login
      await updateDoc(userRef, {
        lastLogin: serverTimestamp(),
        displayName: user.displayName,
        photoURL: user.photoURL
      });
      console.log('✅ User profile updated');
    }
  } catch (error) {
    console.error('❌ Error with user profile:', error);
    throw error;
  }
};

// Get user profile
export const getUserProfile = async (uid) => {
  try {
    const userRef = doc(firestore, 'users', uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      return userSnap.data();
    }
    return null;
  } catch (error) {
    console.error('❌ Error getting profile:', error);
    throw error;
  }
};

// Update user stats after match
export const updateUserStats = async (uid, matchResult) => {
  const userRef = doc(firestore, 'users', uid);

  try {
    const updates = {
      'stats.matchesPlayed': increment(1),
      'stats.totalRuns': increment(matchResult.runsScored || 0),
      'stats.totalWickets': increment(matchResult.wicketsTaken || 0)
    };

    if (matchResult.won) {
      updates['stats.matchesWon'] = increment(1);
    } else {
      updates['stats.matchesLost'] = increment(1);
    }

    await updateDoc(userRef, updates);

    // Check for high score
    const userSnap = await getDoc(userRef);
    const userData = userSnap.data();

    if (matchResult.runsScored > userData.stats.highestScore) {
      await updateDoc(userRef, {
        'stats.highestScore': matchResult.runsScored
      });
    }

    if (matchResult.wicketsTaken > userData.stats.bestBowling) {
      await updateDoc(userRef, {
        'stats.bestBowling': matchResult.wicketsTaken
      });
    }

    console.log('✅ Stats updated');
  } catch (error) {
    console.error('❌ Error updating stats:', error);
    throw error;
  }
};

// Update user display name
export const updateDisplayName = async (uid, newName) => {
  const userRef = doc(firestore, 'users', uid);

  try {
    await updateDoc(userRef, {
      displayName: newName
    });
    console.log('✅ Display name updated to:', newName);
    return true;
  } catch (error) {
    console.error('❌ Error updating display name:', error);
    throw error;
  }
};

// ============ LEADERBOARD FUNCTIONS ============

// Get top players by wins
export const getLeaderboard = async (limitCount = 10) => {
  try {
    const usersRef = collection(firestore, 'users');
    const q = query(usersRef, orderBy('stats.matchesWon', 'desc'), limit(limitCount));
    const snapshot = await getDocs(q);

    const leaderboard = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      leaderboard.push({
        uid: doc.id,
        displayName: data.displayName,
        photoURL: data.photoURL,
        matchesWon: data.stats.matchesWon,
        matchesPlayed: data.stats.matchesPlayed,
        highestScore: data.stats.highestScore
      });
    });

    console.log('✅ Leaderboard fetched:', leaderboard.length, 'players');
    return leaderboard;
  } catch (error) {
    console.error('❌ Error getting leaderboard:', error);
    throw error;
  }
};

// Generate random room code
export const generateRoomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Create a new room
export const createRoom = async (hostName, maxBalls = 30, maxWickets = 5) => {
  const roomCode = generateRoomCode();
  console.log(`🎮 Creating room: ${roomCode} for host: ${hostName}, maxBalls: ${maxBalls}, maxWickets: ${maxWickets}`);

  const roomRef = ref(db, `rooms/${roomCode}`);

  try {
    await set(roomRef, {
      host: {
        name: hostName,
        element: null,
        ready: false,
        pendingPowerup: null,
      },
      guest: null,
      gameState: 'waiting',
      currentInnings: 1,
      battingTeam: null,
      score: 0,
      wickets: 0,
      balls: 0,
      target: null,
      maxWickets,
      maxBalls,
      firstInningsScore: null,
      createdAt: Date.now(),
      toss: {
        hostChoice: null,
        result: null,
        winner: null,
        battingChoice: null,
        isFlipping: false,
      },
    });

    console.log(`✅ Room ${roomCode} created successfully`);
    return roomCode;
  } catch (error) {
    console.error('❌ Error creating room:', error);
    throw error;
  }
};

// Join existing room
export const joinRoom = async (roomCode, guestName) => {
  console.log(`🚪 Joining room: ${roomCode} as: ${guestName}`);
  
  const roomRef = ref(db, `rooms/${roomCode}`);
  
  try {
    const snapshot = await get(roomRef);
    
    if (!snapshot.exists()) {
      console.error('❌ Room not found:', roomCode);
      throw new Error('Room not found');
    }
    
    const room = snapshot.val();
    console.log('📦 Room data:', room);
    
    if (room.guest) {
      console.error('❌ Room is full:', roomCode);
      throw new Error('Room is full');
    }
    
    await update(roomRef, {
      guest: {
        name: guestName,
        element: null,
        ready: false
      },
      gameState: 'lobby'
    });

    console.log(`✅ Joined room ${roomCode} successfully`);
    return room;
  } catch (error) {
    console.error('❌ Error joining room:', error);
    throw error;
  }
};

// Listen to room changes
export const subscribeToRoom = (roomCode, callback) => {
  console.log(`👀 Subscribing to room: ${roomCode}`);

  const roomRef = ref(db, `rooms/${roomCode}`);
  return onValue(roomRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.val();
      console.log('📡 Room update:', data);
      callback(data);
    } else {
      console.log('⚠️ Room no longer exists');
      callback(null);
    }
  }, (error) => {
    console.error('❌ Subscription error:', error);
  });
};

// Select element
export const selectElement = async (roomCode, player, element) => {
  console.log(`🎯 ${player} selected: ${element}`);
  
  const playerRef = ref(db, `rooms/${roomCode}/${player}`);
  
  try {
    await update(playerRef, {
      element: element,
      ready: true
    });
    console.log(`✅ Element selection saved`);
  } catch (error) {
    console.error('❌ Error selecting element:', error);
    throw error;
  }
};

// Reset elements for next ball
export const resetElements = async (roomCode) => {
  console.log(`🔄 Resetting elements for room: ${roomCode}`);
  
  const roomRef = ref(db, `rooms/${roomCode}`);
  
  try {
    await update(roomRef, {
      'host/element': null,
      'host/ready': false,
      'host/pendingPowerup': null,
      'guest/element': null,
      'guest/ready': false,
      'guest/pendingPowerup': null,
    });
    console.log(`✅ Elements reset`);
  } catch (error) {
    console.error('❌ Error resetting elements:', error);
    throw error;
  }
};

// Write a player's pending powerup activation for the upcoming ball
export const setPlayerPowerup = async (roomCode, role, powerup) => {
  const roomRef = ref(db, `rooms/${roomCode}`);
  await update(roomRef, {
    [`${role}/pendingPowerup`]: powerup
      ? { rewardType: powerup.rewardType, rewardValue: powerup.rewardValue }
      : null,
  });
};

// Update game state
export const updateGameState = async (roomCode, updates) => {
  console.log(`📝 Updating game state:`, updates);
  
  const roomRef = ref(db, `rooms/${roomCode}`);
  
  try {
    await update(roomRef, updates);
    console.log(`✅ Game state updated`);
  } catch (error) {
    console.error('❌ Error updating game state:', error);
    throw error;
  }
};

// Remove guest from room (when guest leaves)
export const removeGuest = async (roomCode) => {
  console.log(`👋 Removing guest from room: ${roomCode}`);
  const roomRef = ref(db, `rooms/${roomCode}`);

  try {
    await update(roomRef, { guest: null });
    console.log(`✅ Guest removed from room`);
  } catch (error) {
    console.error('❌ Error removing guest:', error);
  }
};

// Delete room
export const deleteRoom = async (roomCode) => {
  console.log(`🗑️ Deleting room: ${roomCode}`);

  const roomRef = ref(db, `rooms/${roomCode}`);

  try {
    await remove(roomRef);
    console.log(`✅ Room deleted`);
  } catch (error) {
    console.error('❌ Error deleting room:', error);
    throw error;
  }
};

// ============ VOICE CHAT SIGNALING ============

// Set WebRTC offer (host creates this)
export const setVoiceOffer = async (roomCode, offer) => {
  console.log(`📞 Setting voice offer for room: ${roomCode}`);
  const voiceRef = ref(db, `rooms/${roomCode}/voice`);

  try {
    await update(voiceRef, {
      offer: {
        type: offer.type,
        sdp: offer.sdp
      }
    });
    console.log(`✅ Voice offer set`);
  } catch (error) {
    console.error('❌ Error setting voice offer:', error);
    throw error;
  }
};

// Set WebRTC answer (guest creates this)
export const setVoiceAnswer = async (roomCode, answer) => {
  console.log(`📞 Setting voice answer for room: ${roomCode}`);
  const voiceRef = ref(db, `rooms/${roomCode}/voice`);

  try {
    await update(voiceRef, {
      answer: {
        type: answer.type,
        sdp: answer.sdp
      }
    });
    console.log(`✅ Voice answer set`);
  } catch (error) {
    console.error('❌ Error setting voice answer:', error);
    throw error;
  }
};

// Add ICE candidate
export const addIceCandidate = async (roomCode, player, candidate) => {
  const candidatesRef = ref(db, `rooms/${roomCode}/voice/${player}Candidates`);

  try {
    await push(candidatesRef, {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex
    });
  } catch (error) {
    console.error('❌ Error adding ICE candidate:', error);
    throw error;
  }
};

// Subscribe to voice signaling data
export const subscribeToVoiceSignaling = (roomCode, isHost, callbacks) => {
  console.log(`👂 Subscribing to voice signaling: ${roomCode}, isHost: ${isHost}`);
  const unsubscribers = [];

  // Listen for offer (guest needs this)
  if (!isHost) {
    const offerRef = ref(db, `rooms/${roomCode}/voice/offer`);
    const unsubOffer = onValue(offerRef, (snapshot) => {
      if (snapshot.exists()) {
        const offer = snapshot.val();
        console.log('📡 Received offer');
        callbacks.onOffer?.(offer);
      }
    });
    unsubscribers.push(unsubOffer);
  }

  // Listen for answer (host needs this)
  if (isHost) {
    const answerRef = ref(db, `rooms/${roomCode}/voice/answer`);
    const unsubAnswer = onValue(answerRef, (snapshot) => {
      if (snapshot.exists()) {
        const answer = snapshot.val();
        console.log('📡 Received answer');
        callbacks.onAnswer?.(answer);
      }
    });
    unsubscribers.push(unsubAnswer);
  }

  // Listen for ICE candidates from the other player
  const otherPlayer = isHost ? 'guest' : 'host';
  const candidatesRef = ref(db, `rooms/${roomCode}/voice/${otherPlayer}Candidates`);
  const unsubCandidates = onValue(candidatesRef, (snapshot) => {
    if (snapshot.exists()) {
      const candidates = snapshot.val();
      Object.values(candidates).forEach(candidate => {
        callbacks.onIceCandidate?.(candidate);
      });
    }
  });
  unsubscribers.push(unsubCandidates);

  // Return cleanup function
  return () => {
    unsubscribers.forEach(unsub => unsub());
  };
};

// Clear voice signaling data
export const clearVoiceSignaling = async (roomCode) => {
  console.log(`🧹 Clearing voice signaling for room: ${roomCode}`);
  const voiceRef = ref(db, `rooms/${roomCode}/voice`);

  try {
    await remove(voiceRef);
    console.log(`✅ Voice signaling cleared`);
  } catch (error) {
    console.error('❌ Error clearing voice signaling:', error);
  }
};

export { db, ref, onValue, update, get, auth, firestore };
