import { memo } from 'react';
import { RANK_TIERS, getTierFromMMR, formatMMRChange, getTierProgress } from '../utils/mmrCalculation';

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

/**
 * Rank Badge - Displays tier with emoji and gradient color
 */
export const RankBadge = memo(function RankBadge({ tier, mmr, size = 'md', showMMR = true }) {
  const tierData = RANK_TIERS[tier] || RANK_TIERS.bronze;

  const sizes = {
    xs: 'text-sm px-1.5 py-0.5 gap-1',
    sm: 'text-sm px-2 py-1 gap-1',
    md: 'text-sm px-3 py-1.5 gap-2',
    lg: 'text-base px-4 py-2 gap-2'
  };

  return (
    <div className={`inline-flex items-center rounded-full bg-gradient-to-r ${tierData.color} ${sizes[size]} font-bold text-white shadow-lg`}>
      <Emoji>{tierData.emoji}</Emoji>
      <span>{tierData.name}</span>
      {showMMR && mmr !== undefined && (
        <span className="text-white/80 text-[0.85em]">({mmr})</span>
      )}
    </div>
  );
});

/**
 * MMR Display - Shows MMR with optional change indicator
 */
export const MMRDisplay = memo(function MMRDisplay({ mmr, change, showChange = true, size = 'md' }) {
  const sizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl'
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`font-bold text-yellow-400 ${sizes[size]}`}>{mmr}</span>
      {showChange && change !== undefined && change !== 0 && (
        <span className={`text-sm font-bold ${change > 0 ? 'text-green-400' : 'text-red-400'}`}>
          {formatMMRChange(change)}
        </span>
      )}
    </div>
  );
});

/**
 * Queue Screen - Searching for opponent
 */
export const QueueScreen = memo(function QueueScreen({
  queueTime,
  currentSearchRange,
  userMMR,
  userTier,
  maxRange,
  onCancel
}) {
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const rangeProgress = Math.min((currentSearchRange / maxRange) * 100, 100);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
      <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
        {/* Searching Animation */}
        <div className="mb-6">
          <div className="w-24 h-24 mx-auto relative">
            <div className="absolute inset-0 rounded-full border-4 border-yellow-500/30 animate-ping" />
            <div className="absolute inset-2 rounded-full border-4 border-yellow-500/50 animate-pulse" />
            <div className="absolute inset-4 rounded-full bg-yellow-500/20 flex items-center justify-center text-3xl">
              <Emoji>🔍</Emoji>
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-yellow-400 mb-2">Finding Opponent</h2>
        <p className="text-white/60 mb-6">Searching for players near your skill level</p>

        {/* Your Rank */}
        <div className="mb-4">
          <RankBadge tier={userTier} mmr={userMMR} size="md" />
        </div>

        {/* Queue Stats */}
        <div className="bg-white/10 rounded-xl p-4 mb-6 space-y-3">
          <div className="flex justify-between">
            <span className="text-white/60">Time in Queue</span>
            <span className="font-bold text-yellow-400">{formatTime(queueTime)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Search Range</span>
            <span className="font-bold text-green-400">+/- {currentSearchRange} MMR</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-2">
          <div className="flex justify-between text-sm text-white/40 mb-1">
            <span>Narrow</span>
            <span>Wide</span>
          </div>
          <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-yellow-500 to-green-500 transition-all duration-500"
              style={{ width: `${rangeProgress}%` }}
            />
          </div>
        </div>
        <p className="text-sm text-white/40 mb-6">Search range expands over time</p>

        <button
          onClick={onCancel}
          className="w-full p-4 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 font-bold transition-all"
        >
          <Emoji>✕</Emoji> Cancel Search
        </button>
      </div>
    </div>
  );
});

/**
 * MMR Change Display - Post-match result
 */
export const MMRChangeDisplay = memo(function MMRChangeDisplay({
  mmrBefore,
  mmrAfter,
  mmrChange,
  oldTier,
  newTier,
  isWinner
}) {
  const tierChanged = oldTier !== newTier;
  const promoted = tierChanged && RANK_TIERS[newTier].min > RANK_TIERS[oldTier].min;

  return (
    <div className="bg-black/30 rounded-2xl p-4 border border-white/10">
      <p className="text-white/60 text-sm mb-2 text-center">MMR Change</p>

      {/* MMR Numbers */}
      <div className="flex items-center justify-center gap-3 mb-3">
        <span className="text-xl text-white/60">{mmrBefore}</span>
        <span className="text-2xl">→</span>
        <span className={`text-2xl font-bold ${mmrChange > 0 ? 'text-green-400' : 'text-red-400'}`}>
          {formatMMRChange(mmrChange)}
        </span>
        <span className="text-2xl">→</span>
        <span className="text-xl font-bold text-yellow-400">{mmrAfter}</span>
      </div>

      {/* Tier Change */}
      {tierChanged && (
        <div className={`p-3 rounded-xl ${promoted ? 'bg-green-500/20 border border-green-500/40' : 'bg-red-500/20 border border-red-500/40'}`}>
          <p className={`text-sm font-bold text-center mb-2 ${promoted ? 'text-green-400' : 'text-red-400'}`}>
            {promoted ? '🎉 PROMOTED! 🎉' : '📉 Demoted'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <RankBadge tier={oldTier} size="sm" showMMR={false} />
            <span className="text-white/60">→</span>
            <RankBadge tier={newTier} size="sm" showMMR={false} />
          </div>
        </div>
      )}
    </div>
  );
});

/**
 * Mode Selection Screen - Choose Ranked or Casual
 */
export const RankedModeSelect = memo(function RankedModeSelect({
  onRanked,
  onCasual,
  onBack,
  isAuthenticated,
  userMMR,
  userTier,
  rankedGames
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
      <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
        <div className="text-5xl mb-4"><Emoji>⚔️</Emoji></div>
        <h2 className="text-2xl font-bold mb-6 text-cyan-400">Choose Mode</h2>

        {/* Ranked Mode */}
        <button
          onClick={onRanked}
          disabled={!isAuthenticated}
          className={`w-full p-5 rounded-2xl font-bold text-lg mb-3 transition-all border ${
            isAuthenticated
              ? 'bg-gradient-to-r from-yellow-500 to-orange-500 hover:scale-105 hover:shadow-xl border-yellow-400'
              : 'bg-gray-600/50 cursor-not-allowed border-gray-500 opacity-60'
          }`}
        >
          <div className="flex items-center justify-center gap-2 mb-2">
            <Emoji>🏆</Emoji>
            <span>Ranked Match</span>
          </div>
          {isAuthenticated && userTier && (
            <div className="flex justify-center">
              <RankBadge tier={userTier} mmr={userMMR} size="sm" />
            </div>
          )}
        </button>

        {!isAuthenticated && (
          <p className="text-sm text-yellow-400/80 mb-4">
            <Emoji>🔒</Emoji> Sign in to play ranked matches
          </p>
        )}

        {isAuthenticated && rankedGames === 0 && (
          <p className="text-sm text-green-400/80 mb-4">
            <Emoji>✨</Emoji> Play your first ranked match!
          </p>
        )}

        <p className="text-sm text-white/40 mb-4">
          3 overs • MMR-based matchmaking • Affects ranking
        </p>

        {/* Casual Mode */}
        <button
          onClick={onCasual}
          className="w-full p-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 font-bold text-lg mb-3 hover:scale-105 hover:shadow-xl transition-all border border-green-400"
        >
          <div className="flex items-center justify-center gap-2">
            <Emoji>🎮</Emoji>
            <span>Play with Friends</span>
          </div>
        </button>
        <p className="text-sm text-white/40 mb-6">
          Create/join rooms with code • Any overs • No MMR change
        </p>

        <button onClick={onBack} className="text-white/60 hover:text-white transition-all">
          ← Back to Menu
        </button>
      </div>
    </div>
  );
});

/**
 * Match Found Screen - Brief transition screen
 */
export const MatchFoundScreen = memo(function MatchFoundScreen({ opponentName, opponentMMR, opponentTier }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
      <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl animate-pulse">
        <div className="text-6xl mb-4"><Emoji>⚔️</Emoji></div>
        <h2 className="text-3xl font-bold text-green-400 mb-6">Match Found!</h2>

        {opponentName && (
          <div className="mb-4">
            <p className="text-white/60 text-sm mb-2">Opponent</p>
            <p className="text-xl font-bold mb-2">{opponentName}</p>
            {opponentTier && (
              <RankBadge tier={opponentTier} mmr={opponentMMR} size="sm" />
            )}
          </div>
        )}

        <p className="text-white/60 animate-pulse">Loading match...</p>
      </div>
    </div>
  );
});

/**
 * Rank Progress Bar - Shows progress to next tier
 */
export const RankProgressBar = memo(function RankProgressBar({ mmr }) {
  const { progress, nextTier, pointsToNext } = getTierProgress(mmr);
  const currentTier = getTierFromMMR(mmr);
  const currentTierData = RANK_TIERS[currentTier];

  return (
    <div className="w-full">
      <div className="flex justify-between text-sm mb-1">
        <span className={currentTierData.textColor}>{currentTierData.name}</span>
        {nextTier && (
          <span className="text-white/60">{pointsToNext} to {nextTier.name}</span>
        )}
      </div>
      <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${currentTierData.color} transition-all duration-300`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
});

/**
 * Compact Rank Display - For headers/small spaces
 */
export const CompactRankBadge = memo(function CompactRankBadge({ tier, mmr }) {
  const tierData = RANK_TIERS[tier] || RANK_TIERS.bronze;

  return (
    <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${tierData.bgColor} ${tierData.borderColor} border text-sm`}>
      <span>{tierData.emoji}</span>
      <span className={`font-bold ${tierData.textColor}`}>{mmr}</span>
    </div>
  );
});

export default {
  RankBadge,
  MMRDisplay,
  QueueScreen,
  MMRChangeDisplay,
  RankedModeSelect,
  MatchFoundScreen,
  RankProgressBar,
  CompactRankBadge
};
