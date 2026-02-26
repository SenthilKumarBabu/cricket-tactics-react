import { memo, useState, useEffect, useCallback } from 'react';
import { getLeaderboard } from '../firebase';
import { getRankedLeaderboard } from '../firebase-ranked';
import { RankBadge } from './RankedComponents';
import { RANK_TIERS } from '../utils/mmrCalculation';

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

const RANK_STYLES = {
  1: { bg: 'bg-gradient-to-r from-yellow-500 to-amber-500', emoji: '🥇' },
  2: { bg: 'bg-gradient-to-r from-gray-300 to-gray-400', emoji: '🥈' },
  3: { bg: 'bg-gradient-to-r from-amber-600 to-orange-600', emoji: '🥉' },
};

const LeaderboardRow = memo(function LeaderboardRow({ player, rank, isCurrentUser }) {
  const rankStyle = RANK_STYLES[rank];
  const winRate = player.matchesPlayed > 0
    ? Math.round((player.matchesWon / player.matchesPlayed) * 100)
    : 0;

  return (
    <div className={`
      flex items-center gap-3 p-3 rounded-xl mb-2
      ${isCurrentUser ? 'bg-yellow-500/20 border border-yellow-500/50' : 'bg-black/20'}
      ${rankStyle ? 'ring-2 ring-white/20' : ''}
    `}>
      {/* Rank */}
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
        ${rankStyle ? rankStyle.bg + ' text-black' : 'bg-white/10 text-white/60'}
      `}>
        {rankStyle ? <Emoji>{rankStyle.emoji}</Emoji> : rank}
      </div>

      {/* Avatar */}
      {player.photoURL ? (
        <img
          src={player.photoURL}
          alt={player.displayName}
          className="w-10 h-10 rounded-full border-2 border-white/20"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center font-bold">
          {player.displayName?.charAt(0) || '?'}
        </div>
      )}

      {/* Name & Stats */}
      <div className="flex-1 min-w-0">
        <div className="font-bold text-white truncate">
          {player.displayName}
          {isCurrentUser && <span className="text-yellow-400 text-sm ml-2">(You)</span>}
        </div>
        <div className="text-sm text-white/60">
          {player.matchesPlayed} matches • {winRate}% win rate
        </div>
      </div>

      {/* Wins */}
      <div className="text-right">
        <div className="text-xl font-bold text-green-400">{player.matchesWon}</div>
        <div className="text-sm text-white/60">wins</div>
      </div>
    </div>
  );
});

// MMR Leaderboard Row
const MMRLeaderboardRow = memo(function MMRLeaderboardRow({ player, rank, isCurrentUser }) {
  const rankStyle = RANK_STYLES[rank];
  const winRate = player.rankedGames > 0
    ? Math.round((player.rankedWins / player.rankedGames) * 100)
    : 0;

  return (
    <div className={`
      flex items-center gap-3 p-3 rounded-xl mb-2
      ${isCurrentUser ? 'bg-yellow-500/20 border border-yellow-500/50' : 'bg-black/20'}
      ${rankStyle ? 'ring-2 ring-white/20' : ''}
    `}>
      {/* Position Rank */}
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
        ${rankStyle ? rankStyle.bg + ' text-black' : 'bg-white/10 text-white/60'}
      `}>
        {rankStyle ? <Emoji>{rankStyle.emoji}</Emoji> : rank}
      </div>

      {/* Avatar */}
      {player.photoURL ? (
        <img
          src={player.photoURL}
          alt={player.displayName}
          className="w-10 h-10 rounded-full border-2 border-white/20"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center font-bold">
          {player.displayName?.charAt(0) || '?'}
        </div>
      )}

      {/* Name & Tier Badge */}
      <div className="flex-1 min-w-0">
        <div className="font-bold text-white truncate flex items-center gap-2">
          {player.displayName}
          {isCurrentUser && <span className="text-yellow-400 text-sm">(You)</span>}
        </div>
        <div className="mt-1">
          <RankBadge tier={player.tier} size="xs" showMMR={false} />
        </div>
      </div>

      {/* MMR */}
      <div className="text-right">
        <div className="text-xl font-bold text-yellow-400">{player.mmr}</div>
        <div className="text-sm text-white/60">{player.rankedWins}W {player.rankedLosses}L</div>
      </div>
    </div>
  );
});

const Leaderboard = memo(function Leaderboard({ onClose, currentUserId }) {
  const [players, setPlayers] = useState([]);
  const [rankedPlayers, setRankedPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('mmr'); // 'wins' or 'mmr'

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      setError(null);
      try {
        if (activeTab === 'wins') {
          const data = await getLeaderboard(20);
          setPlayers(data);
        } else {
          const data = await getRankedLeaderboard(20);
          setRankedPlayers(data);
        }
      } catch (err) {
        setError('Failed to load leaderboard');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [activeTab]);

  const handleBackdropClick = useCallback((e) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  const stopPropagation = useCallback((e) => {
    e.stopPropagation();
  }, []);

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-gradient-to-br from-emerald-900 to-teal-900 rounded-3xl p-6 max-w-md w-full border border-white/20 shadow-2xl max-h-[80vh] flex flex-col"
        onClick={stopPropagation}
      >
        {/* Header */}
        <div className="text-center mb-4">
          <h3 className="text-2xl font-bold text-yellow-400 flex items-center justify-center gap-2">
            <Emoji>🏆</Emoji> Leaderboard <Emoji>🏆</Emoji>
          </h3>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab('mmr')}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-sm transition-all ${
              activeTab === 'mmr'
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-black'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <Emoji>💎</Emoji> By MMR
          </button>
          <button
            onClick={() => setActiveTab('wins')}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-sm transition-all ${
              activeTab === 'wins'
                ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-black'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <Emoji>🏆</Emoji> By Wins
          </button>
        </div>

        <p className="text-sm text-white/60 text-center mb-3">
          {activeTab === 'mmr' ? 'Top players by ranked MMR' : 'Top players by total wins'}
        </p>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="text-center py-8">
              <div className="text-4xl animate-bounce mb-2"><Emoji>🏏</Emoji></div>
              <p className="text-white/60">Loading...</p>
            </div>
          )}

          {error && (
            <div className="text-center py-8">
              <div className="text-4xl mb-2"><Emoji>😕</Emoji></div>
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {/* Wins Tab */}
          {activeTab === 'wins' && !loading && !error && players.length === 0 && (
            <div className="text-center py-8">
              <div className="text-4xl mb-2"><Emoji>🏟️</Emoji></div>
              <p className="text-white/60">No players yet. Be the first!</p>
            </div>
          )}

          {activeTab === 'wins' && !loading && !error && players.length > 0 && (
            <div className="space-y-1">
              {players.map((player, index) => (
                <LeaderboardRow
                  key={player.uid}
                  player={player}
                  rank={index + 1}
                  isCurrentUser={player.uid === currentUserId}
                />
              ))}
            </div>
          )}

          {/* MMR Tab */}
          {activeTab === 'mmr' && !loading && !error && rankedPlayers.length === 0 && (
            <div className="text-center py-8">
              <div className="text-4xl mb-2"><Emoji>🏟️</Emoji></div>
              <p className="text-white/60">No ranked players yet.</p>
              <p className="text-sm text-white/40 mt-1">Play ranked matches to appear here!</p>
            </div>
          )}

          {activeTab === 'mmr' && !loading && !error && rankedPlayers.length > 0 && (
            <div className="space-y-1">
              {rankedPlayers.map((player, index) => (
                <MMRLeaderboardRow
                  key={player.uid}
                  player={player}
                  rank={index + 1}
                  isCurrentUser={player.uid === currentUserId}
                />
              ))}
            </div>
          )}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="w-full mt-4 p-3 rounded-xl font-bold bg-gradient-to-r from-green-500 to-emerald-500 hover:scale-105 transition-all"
        >
          Close
        </button>
      </div>
    </div>
  );
});

export default Leaderboard;
