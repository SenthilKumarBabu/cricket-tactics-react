import { memo, useState, useCallback } from 'react';
import { RankBadge, RankProgressBar, CompactRankBadge } from './RankedComponents';

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

// Compact user badge for header
export const UserBadge = memo(function UserBadge({ user, profile, onLogout, onLogin }) {
  if (!user) {
    return (
      <button
        onClick={onLogin}
        className="flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-full transition-all text-sm"
      >
        <Emoji>👤</Emoji>
        <span className="text-white/80">Sign In</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName}
            className="w-6 h-6 rounded-full border border-white/30"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-yellow-500 flex items-center justify-center text-sm font-bold">
            {user.displayName?.charAt(0) || '?'}
          </div>
        )}
        <span className="text-sm text-white/80 max-w-[100px] truncate">
          {user.displayName || 'Player'}
        </span>
        {profile?.ranked ? (
          <CompactRankBadge tier={profile.ranked.tier} mmr={profile.ranked.mmr} />
        ) : profile && (
          <span className="text-sm text-yellow-400 font-bold">
            {profile.stats.matchesWon}W
          </span>
        )}
      </div>
      <button
        onClick={onLogout}
        className="p-1.5 bg-red-500/20 hover:bg-red-500/40 rounded-full transition-all"
        title="Sign Out"
      >
        <Emoji>🚪</Emoji>
      </button>
    </div>
  );
});

// Full profile modal
const UserProfile = memo(function UserProfile({ user, profile, onClose, onLogout, onUpdateName }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);

  const handleBackdropClick = useCallback((e) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  const stopPropagation = useCallback((e) => {
    e.stopPropagation();
  }, []);

  const handleLogout = useCallback(() => {
    onLogout();
    onClose();
  }, [onLogout, onClose]);

  const handleEditClick = useCallback(() => {
    setEditName(profile?.displayName || '');
    setIsEditing(true);
  }, [profile?.displayName]);

  const handleSaveName = useCallback(async () => {
    if (!editName.trim() || editName.trim() === profile?.displayName) {
      setIsEditing(false);
      return;
    }

    setSaving(true);
    try {
      await onUpdateName(editName.trim());
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update name:', err);
    } finally {
      setSaving(false);
    }
  }, [editName, profile?.displayName, onUpdateName]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    setEditName(profile?.displayName || '');
  }, [profile?.displayName]);

  if (!user || !profile) return null;

  const winRate = profile.stats.matchesPlayed > 0
    ? Math.round((profile.stats.matchesWon / profile.stats.matchesPlayed) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-gradient-to-br from-emerald-900 to-teal-900 rounded-3xl p-6 max-w-sm w-full border border-white/20 shadow-2xl"
        onClick={stopPropagation}
      >
        {/* Header */}
        <div className="text-center mb-6">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              className="w-20 h-20 rounded-full border-4 border-yellow-400 mx-auto mb-3"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-3xl font-bold mx-auto mb-3">
              {profile.displayName?.charAt(0) || '?'}
            </div>
          )}

          {/* Editable Name */}
          {isEditing ? (
            <div className="flex items-center justify-center gap-2 mb-1">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="bg-black/40 border border-yellow-400/50 rounded-lg px-3 py-1.5 text-yellow-400 font-bold text-center w-40 focus:outline-none focus:border-yellow-400"
                maxLength={20}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                  if (e.key === 'Escape') handleCancelEdit();
                }}
              />
              <button
                onClick={handleSaveName}
                disabled={saving}
                className="p-1.5 bg-green-500/30 hover:bg-green-500/50 rounded-lg transition-all"
                title="Save"
              >
                {saving ? <span className="animate-spin">...</span> : <Emoji>✓</Emoji>}
              </button>
              <button
                onClick={handleCancelEdit}
                className="p-1.5 bg-red-500/30 hover:bg-red-500/50 rounded-lg transition-all"
                title="Cancel"
              >
                <Emoji>✕</Emoji>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 mb-1">
              <h3 className="text-xl font-bold text-yellow-400">
                {profile.displayName || 'Player'}
              </h3>
              <button
                onClick={handleEditClick}
                className="p-1 bg-white/10 hover:bg-white/20 rounded-lg transition-all text-sm"
                title="Edit name"
              >
                <Emoji>✏️</Emoji>
              </button>
            </div>
          )}
          <p className="text-sm text-white/60">{user.email}</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-black/30 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-white">{profile.stats.matchesPlayed}</div>
            <div className="text-sm text-white/60">Matches</div>
          </div>
          <div className="bg-black/30 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-green-400">{profile.stats.matchesWon}</div>
            <div className="text-sm text-white/60">Wins</div>
          </div>
          <div className="bg-black/30 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-yellow-400">{winRate}%</div>
            <div className="text-sm text-white/60">Win Rate</div>
          </div>
        </div>

        {/* Ranked Stats */}
        {profile.ranked && (
          <div className="bg-black/30 rounded-xl p-4 mb-6">
            <h4 className="text-sm font-bold text-white/80 mb-3 flex items-center gap-2">
              <Emoji>🏆</Emoji> Ranked Stats
            </h4>

            {/* Rank Badge and MMR */}
            <div className="flex items-center justify-between mb-4">
              <RankBadge tier={profile.ranked.tier} mmr={profile.ranked.mmr} size="md" />
              {profile.ranked.currentStreak !== 0 && (
                <div className={`text-sm font-bold ${profile.ranked.currentStreak > 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {profile.ranked.currentStreak > 0 ? (
                    <><Emoji>🔥</Emoji> {profile.ranked.currentStreak} Win Streak</>
                  ) : (
                    <><Emoji>❄️</Emoji> {Math.abs(profile.ranked.currentStreak)} Loss Streak</>
                  )}
                </div>
              )}
            </div>

            {/* Progress to next tier */}
            <div className="mb-4">
              <RankProgressBar mmr={profile.ranked.mmr} />
            </div>

            {/* Ranked Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-black/20 rounded-lg p-2 text-center">
                <div className="text-lg font-bold text-green-400">{profile.ranked.rankedMatchesWon || 0}</div>
                <div className="text-sm text-white/60">Ranked Wins</div>
              </div>
              <div className="bg-black/20 rounded-lg p-2 text-center">
                <div className="text-lg font-bold text-red-400">{profile.ranked.rankedMatchesLost || 0}</div>
                <div className="text-sm text-white/60">Ranked Losses</div>
              </div>
              <div className="bg-black/20 rounded-lg p-2 text-center">
                <div className="text-lg font-bold text-yellow-400">{profile.ranked.peakMMR || profile.ranked.mmr}</div>
                <div className="text-sm text-white/60">Peak MMR</div>
              </div>
              <div className="bg-black/20 rounded-lg p-2 text-center">
                <div className="text-lg font-bold text-cyan-400">{profile.ranked.rankedMatchesPlayed || 0}</div>
                <div className="text-sm text-white/60">Ranked Games</div>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Stats */}
        <div className="bg-black/30 rounded-xl p-4 mb-6">
          <h4 className="text-sm font-bold text-white/80 mb-3 flex items-center gap-2">
            <Emoji>📊</Emoji> Career Stats
          </h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-white/60">Total Runs Scored</span>
              <span className="font-bold text-white">{profile.stats.totalRuns}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">Total Wickets Taken</span>
              <span className="font-bold text-white">{profile.stats.totalWickets}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">Highest Score</span>
              <span className="font-bold text-yellow-400">{profile.stats.highestScore}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">Best Bowling</span>
              <span className="font-bold text-green-400">{profile.stats.bestBowling} wickets</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <button
            onClick={onClose}
            className="w-full p-3 rounded-xl font-bold bg-gradient-to-r from-green-500 to-emerald-500 hover:scale-105 transition-all"
          >
            Close
          </button>
          <button
            onClick={handleLogout}
            className="w-full p-3 rounded-xl font-bold bg-red-500/20 hover:bg-red-500/40 text-red-300 transition-all"
          >
            <Emoji>🚪</Emoji> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
});

export default UserProfile;
