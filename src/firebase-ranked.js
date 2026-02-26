// Ranked-specific Firebase functions
import {
  doc,
  updateDoc,
  getDoc,
  increment,
  serverTimestamp,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  where
} from 'firebase/firestore';
import { firestore } from './firebase';
import {
  calculateMMRChange,
  getTierFromMMR,
  createInitialRankedStats,
  checkTierChange
} from './utils/mmrCalculation';

/**
 * Initialize ranked profile for a user who doesn't have one
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Initial ranked stats
 */
export const initializeRankedProfile = async (uid) => {
  const userRef = doc(firestore, 'users', uid);
  const initialStats = createInitialRankedStats();

  try {
    await updateDoc(userRef, {
      ranked: initialStats
    });
    console.log('✅ Ranked profile initialized for user:', uid);
    return initialStats;
  } catch (error) {
    console.error('❌ Error initializing ranked profile:', error);
    throw error;
  }
};

/**
 * Check if user has ranked profile, initialize if not
 * Also ensures tier is in sync with current MMR
 * @param {string} uid - User ID
 * @returns {Promise<Object>} Ranked stats (existing or newly created)
 */
export const ensureRankedProfile = async (uid) => {
  const userRef = doc(firestore, 'users', uid);

  try {
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      throw new Error('User profile does not exist');
    }

    const userData = userSnap.data();

    if (!userData.ranked) {
      // Initialize ranked profile
      return await initializeRankedProfile(uid);
    }

    // Ensure tier is in sync with MMR (fix for stale tier data)
    const correctTier = getTierFromMMR(userData.ranked.mmr);
    if (userData.ranked.tier !== correctTier) {
      console.log('🔧 Fixing tier mismatch:', userData.ranked.tier, '->', correctTier);
      await updateDoc(userRef, {
        'ranked.tier': correctTier
      });
      return { ...userData.ranked, tier: correctTier };
    }

    return userData.ranked;
  } catch (error) {
    console.error('❌ Error ensuring ranked profile:', error);
    throw error;
  }
};

/**
 * Update MMR and stats after a ranked match
 * @param {string} winnerUID - Winner's user ID
 * @param {string} loserUID - Loser's user ID
 * @param {Object} matchData - Additional match data (scores, etc.)
 * @returns {Promise<Object>} MMR change results for both players
 */
export const updateRankedStats = async (winnerUID, loserUID, matchData = {}) => {
  const winnerRef = doc(firestore, 'users', winnerUID);
  const loserRef = doc(firestore, 'users', loserUID);

  try {
    // Get both profiles
    const [winnerSnap, loserSnap] = await Promise.all([
      getDoc(winnerRef),
      getDoc(loserRef)
    ]);

    if (!winnerSnap.exists() || !loserSnap.exists()) {
      throw new Error('One or both user profiles not found');
    }

    const winnerData = winnerSnap.data();
    const loserData = loserSnap.data();

    // Ensure both have ranked profiles
    const winnerRanked = winnerData.ranked || createInitialRankedStats();
    const loserRanked = loserData.ranked || createInitialRankedStats();

    // Calculate MMR changes
    const {
      winnerChange,
      loserChange,
      winnerNewMMR,
      loserNewMMR
    } = calculateMMRChange(
      winnerRanked.mmr,
      loserRanked.mmr,
      winnerRanked.rankedMatchesPlayed,
      loserRanked.rankedMatchesPlayed
    );

    // Determine new tiers
    const winnerNewTier = getTierFromMMR(winnerNewMMR);
    const loserNewTier = getTierFromMMR(loserNewMMR);

    // Check for tier changes
    const winnerTierChange = checkTierChange(winnerRanked.mmr, winnerNewMMR);
    const loserTierChange = checkTierChange(loserRanked.mmr, loserNewMMR);

    // Calculate new streaks
    const winnerNewStreak = winnerRanked.currentStreak >= 0
      ? winnerRanked.currentStreak + 1
      : 1;
    const loserNewStreak = loserRanked.currentStreak <= 0
      ? loserRanked.currentStreak - 1
      : -1;

    // Update winner
    await updateDoc(winnerRef, {
      'ranked.mmr': winnerNewMMR,
      'ranked.tier': winnerNewTier,
      'ranked.rankedMatchesPlayed': increment(1),
      'ranked.rankedMatchesWon': increment(1),
      'ranked.currentStreak': winnerNewStreak,
      'ranked.peakMMR': Math.max(winnerRanked.peakMMR || 1000, winnerNewMMR),
      'ranked.lastRankedMatch': serverTimestamp()
    });

    // Update loser
    await updateDoc(loserRef, {
      'ranked.mmr': loserNewMMR,
      'ranked.tier': loserNewTier,
      'ranked.rankedMatchesPlayed': increment(1),
      'ranked.rankedMatchesLost': increment(1),
      'ranked.currentStreak': loserNewStreak,
      'ranked.lastRankedMatch': serverTimestamp()
    });

    console.log('✅ Ranked stats updated:', {
      winner: { mmr: winnerNewMMR, change: winnerChange },
      loser: { mmr: loserNewMMR, change: loserChange }
    });

    return {
      winner: {
        displayName: winnerData.displayName,
        mmrBefore: winnerRanked.mmr,
        mmrAfter: winnerNewMMR,
        mmrChange: winnerChange,
        oldTier: winnerRanked.tier,
        newTier: winnerNewTier,
        tierChange: winnerTierChange
      },
      loser: {
        displayName: loserData.displayName,
        mmrBefore: loserRanked.mmr,
        mmrAfter: loserNewMMR,
        mmrChange: loserChange,
        oldTier: loserRanked.tier,
        newTier: loserNewTier,
        tierChange: loserTierChange
      }
    };
  } catch (error) {
    console.error('❌ Error updating ranked stats:', error);
    throw error;
  }
};

/**
 * Get leaderboard sorted by MMR
 * @param {number} limitCount - Number of players to fetch
 * @param {string|null} tierFilter - Optional tier to filter by
 * @returns {Promise<Array>} Leaderboard entries
 */
export const getRankedLeaderboard = async (limitCount = 20, tierFilter = null) => {
  try {
    const usersRef = collection(firestore, 'users');

    let q;
    if (tierFilter) {
      q = query(
        usersRef,
        where('ranked.tier', '==', tierFilter),
        orderBy('ranked.mmr', 'desc'),
        limit(limitCount)
      );
    } else {
      q = query(
        usersRef,
        orderBy('ranked.mmr', 'desc'),
        limit(limitCount)
      );
    }

    const snapshot = await getDocs(q);

    const leaderboard = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      if (data.ranked && data.ranked.rankedMatchesPlayed > 0) {
        leaderboard.push({
          uid: doc.id,
          displayName: data.displayName,
          photoURL: data.photoURL,
          mmr: data.ranked.mmr,
          tier: data.ranked.tier,
          rankedWins: data.ranked.rankedMatchesWon,
          rankedLosses: data.ranked.rankedMatchesLost,
          rankedGames: data.ranked.rankedMatchesPlayed,
          peakMMR: data.ranked.peakMMR,
          streak: data.ranked.currentStreak
        });
      }
    });

    console.log('✅ Ranked leaderboard fetched:', leaderboard.length, 'players');
    return leaderboard;
  } catch (error) {
    console.error('❌ Error getting ranked leaderboard:', error);
    throw error;
  }
};

/**
 * Get a player's rank position on leaderboard
 * @param {string} uid - User ID
 * @returns {Promise<number|null>} Rank position (1-indexed) or null
 */
export const getPlayerRank = async (uid) => {
  try {
    // Get user's MMR
    const userRef = doc(firestore, 'users', uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists() || !userSnap.data().ranked) {
      return null;
    }

    const userMMR = userSnap.data().ranked.mmr;

    // Count players with higher MMR
    const usersRef = collection(firestore, 'users');
    const q = query(
      usersRef,
      where('ranked.mmr', '>', userMMR)
    );

    const snapshot = await getDocs(q);
    return snapshot.size + 1; // +1 because rank is 1-indexed
  } catch (error) {
    console.error('❌ Error getting player rank:', error);
    return null;
  }
};

/**
 * Handle forfeit due to disconnect
 * @param {string} disconnectedUID - UID of disconnected player (loses)
 * @param {string} connectedUID - UID of connected player (wins)
 * @returns {Promise<Object>} MMR change results
 */
export const handleForfeit = async (disconnectedUID, connectedUID) => {
  console.log('⚠️ Processing forfeit:', { disconnectedUID, connectedUID });

  // Treat as a normal win/loss
  return await updateRankedStats(connectedUID, disconnectedUID, {
    forfeit: true
  });
};
