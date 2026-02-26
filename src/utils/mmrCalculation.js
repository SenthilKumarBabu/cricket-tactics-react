// MMR Calculation System - Elo-style rating

// MMR Configuration
export const MMR_CONFIG = Object.freeze({
  STARTING_MMR: 1000,
  K_FACTOR_NEW_PLAYER: 40,      // Higher K for first 30 games (faster placement)
  K_FACTOR_STANDARD: 32,        // Standard K-factor
  K_FACTOR_HIGH_MMR: 24,        // Lower K above 2000 MMR (more stable)
  NEW_PLAYER_THRESHOLD: 30,     // Games before standard K-factor
  HIGH_MMR_THRESHOLD: 2000,     // MMR threshold for reduced K-factor
  MIN_MMR: 100,                 // Floor - can't go below this
  MAX_MMR: 3500,                // Ceiling - can't go above this
});

// Ranked Match Settings
export const RANKED_MATCH_CONFIG = Object.freeze({
  OVERS: 3,
  BALLS: 18,
  WICKETS: 3,
  DISCONNECT_TIMEOUT: 60000,    // 60 seconds before auto-forfeit
});

// Matchmaking Configuration
export const MATCHMAKING_CONFIG = Object.freeze({
  INITIAL_SEARCH_RANGE: 100,    // +/- 100 MMR to start
  MAX_SEARCH_RANGE: 400,        // Maximum +/- 400 MMR
  RANGE_EXPANSION_INTERVAL: 10000, // Expand every 10 seconds
  RANGE_EXPANSION_AMOUNT: 50,   // Expand by 50 each time
  QUEUE_TIMEOUT: 120000,        // 2 minute timeout
  MATCH_CHECK_INTERVAL: 2000,   // Check for matches every 2 seconds
});

// Rank Tier Definitions
export const RANK_TIERS = Object.freeze({
  bronze: {
    name: 'Bronze',
    emoji: '🥉',
    min: 0,
    max: 999,
    color: 'from-amber-700 to-amber-800',
    textColor: 'text-amber-400',
    bgColor: 'bg-amber-500/20',
    borderColor: 'border-amber-500/50',
  },
  silver: {
    name: 'Silver',
    emoji: '🥈',
    min: 1000,
    max: 1399,
    color: 'from-gray-300 to-gray-400',
    textColor: 'text-gray-300',
    bgColor: 'bg-gray-500/20',
    borderColor: 'border-gray-500/50',
  },
  gold: {
    name: 'Gold',
    emoji: '🥇',
    min: 1400,
    max: 1799,
    color: 'from-yellow-400 to-yellow-500',
    textColor: 'text-yellow-400',
    bgColor: 'bg-yellow-500/20',
    borderColor: 'border-yellow-500/50',
  },
  platinum: {
    name: 'Platinum',
    emoji: '💎',
    min: 1800,
    max: 2199,
    color: 'from-cyan-400 to-cyan-500',
    textColor: 'text-cyan-400',
    bgColor: 'bg-cyan-500/20',
    borderColor: 'border-cyan-500/50',
  },
  diamond: {
    name: 'Diamond',
    emoji: '💠',
    min: 2200,
    max: 9999,
    color: 'from-purple-400 to-pink-500',
    textColor: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
    borderColor: 'border-purple-500/50',
  },
});

/**
 * Get rank tier key from MMR value
 * @param {number} mmr - Player's MMR
 * @returns {string} Tier key (bronze, silver, gold, platinum, diamond)
 */
export const getTierFromMMR = (mmr) => {
  const mmrValue = Math.max(0, mmr || 0);

  for (const [key, tier] of Object.entries(RANK_TIERS)) {
    if (mmrValue >= tier.min && mmrValue <= tier.max) {
      return key;
    }
  }
  return 'bronze';
};

/**
 * Get full tier data from MMR value
 * @param {number} mmr - Player's MMR
 * @returns {Object} Tier data object
 */
export const getTierData = (mmr) => {
  const tierKey = getTierFromMMR(mmr);
  return { key: tierKey, ...RANK_TIERS[tierKey] };
};

/**
 * Calculate expected score using Elo formula
 * Expected = 1 / (1 + 10^((opponentMMR - playerMMR) / 400))
 * @param {number} playerMMR - Player's current MMR
 * @param {number} opponentMMR - Opponent's current MMR
 * @returns {number} Expected score (0 to 1)
 */
export const getExpectedScore = (playerMMR, opponentMMR) => {
  return 1 / (1 + Math.pow(10, (opponentMMR - playerMMR) / 400));
};

/**
 * Get K-factor based on player's stats
 * New players get higher K for faster placement
 * High MMR players get lower K for stability
 * @param {number} mmr - Player's current MMR
 * @param {number} gamesPlayed - Number of ranked games played
 * @returns {number} K-factor to use
 */
export const getKFactor = (mmr, gamesPlayed) => {
  if (gamesPlayed < MMR_CONFIG.NEW_PLAYER_THRESHOLD) {
    return MMR_CONFIG.K_FACTOR_NEW_PLAYER;
  }
  if (mmr >= MMR_CONFIG.HIGH_MMR_THRESHOLD) {
    return MMR_CONFIG.K_FACTOR_HIGH_MMR;
  }
  return MMR_CONFIG.K_FACTOR_STANDARD;
};

/**
 * Calculate MMR changes after a match
 * @param {number} winnerMMR - Winner's MMR before match
 * @param {number} loserMMR - Loser's MMR before match
 * @param {number} winnerGamesPlayed - Winner's total ranked games
 * @param {number} loserGamesPlayed - Loser's total ranked games
 * @returns {Object} { winnerChange, loserChange, winnerNewMMR, loserNewMMR }
 */
export const calculateMMRChange = (winnerMMR, loserMMR, winnerGamesPlayed = 30, loserGamesPlayed = 30) => {
  // Calculate expected scores
  const winnerExpected = getExpectedScore(winnerMMR, loserMMR);
  const loserExpected = 1 - winnerExpected;

  // Get K-factors
  const winnerK = getKFactor(winnerMMR, winnerGamesPlayed);
  const loserK = getKFactor(loserMMR, loserGamesPlayed);

  // Calculate changes
  // Winner: actual = 1 (win)
  const winnerChange = Math.round(winnerK * (1 - winnerExpected));
  // Loser: actual = 0 (loss)
  const loserChange = Math.round(loserK * (0 - loserExpected));

  // Apply floor and ceiling
  const winnerNewMMR = Math.min(
    MMR_CONFIG.MAX_MMR,
    Math.max(MMR_CONFIG.MIN_MMR, winnerMMR + winnerChange)
  );
  const loserNewMMR = Math.min(
    MMR_CONFIG.MAX_MMR,
    Math.max(MMR_CONFIG.MIN_MMR, loserMMR + loserChange)
  );

  return {
    winnerChange,
    loserChange,
    winnerNewMMR,
    loserNewMMR,
  };
};

/**
 * Format MMR change for display (e.g., "+15" or "-12")
 * @param {number} change - MMR change value
 * @returns {string} Formatted string
 */
export const formatMMRChange = (change) => {
  if (change > 0) return `+${change}`;
  return String(change);
};

/**
 * Get progress to next tier as percentage
 * @param {number} mmr - Current MMR
 * @returns {Object} { progress, nextTier, pointsToNext }
 */
export const getTierProgress = (mmr) => {
  const currentTier = getTierData(mmr);
  const tierKeys = Object.keys(RANK_TIERS);
  const currentIndex = tierKeys.indexOf(currentTier.key);

  // Already at max tier
  if (currentIndex === tierKeys.length - 1) {
    return {
      progress: 100,
      nextTier: null,
      pointsToNext: 0,
    };
  }

  const nextTierKey = tierKeys[currentIndex + 1];
  const nextTier = RANK_TIERS[nextTierKey];

  const tierRange = currentTier.max - currentTier.min + 1;
  const progressInTier = mmr - currentTier.min;
  const progress = Math.round((progressInTier / tierRange) * 100);

  return {
    progress: Math.min(100, Math.max(0, progress)),
    nextTier: { key: nextTierKey, ...nextTier },
    pointsToNext: nextTier.min - mmr,
  };
};

/**
 * Check if tier changed after MMR update
 * @param {number} oldMMR - MMR before match
 * @param {number} newMMR - MMR after match
 * @returns {Object} { changed, promoted, oldTier, newTier }
 */
export const checkTierChange = (oldMMR, newMMR) => {
  const oldTier = getTierFromMMR(oldMMR);
  const newTier = getTierFromMMR(newMMR);

  if (oldTier === newTier) {
    return { changed: false, promoted: false, oldTier, newTier };
  }

  const promoted = RANK_TIERS[newTier].min > RANK_TIERS[oldTier].min;

  return {
    changed: true,
    promoted,
    oldTier,
    newTier,
  };
};

/**
 * Create initial ranked stats for a new player
 * @returns {Object} Initial ranked stats object
 */
export const createInitialRankedStats = () => ({
  mmr: MMR_CONFIG.STARTING_MMR,
  tier: getTierFromMMR(MMR_CONFIG.STARTING_MMR),
  rankedMatchesPlayed: 0,
  rankedMatchesWon: 0,
  rankedMatchesLost: 0,
  peakMMR: MMR_CONFIG.STARTING_MMR,
  currentStreak: 0,
  lastRankedMatch: null,
});
