import { memo, useState, useCallback } from 'react';

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

const AuthModal = memo(function AuthModal({ onClose, onLogin, loading, error }) {
  const [isLoading, setIsLoading] = useState(false);

  const handleBackdropClick = useCallback((e) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  const stopPropagation = useCallback((e) => {
    e.stopPropagation();
  }, []);

  const handleGoogleLogin = useCallback(async () => {
    setIsLoading(true);
    try {
      await onLogin();
      onClose();
    } catch (err) {
      console.error('Login failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [onLogin, onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-gradient-to-br from-emerald-900 to-teal-900 rounded-3xl p-6 max-w-sm w-full border border-white/20 shadow-2xl"
        onClick={stopPropagation}
      >
        <div className="text-center mb-6">
          <div className="text-6xl mb-3"><Emoji>🏏</Emoji></div>
          <h3 className="text-2xl font-bold text-yellow-400">Sign In</h3>
          <p className="text-sm text-white/60 mt-2">
            Save your progress and compete on the leaderboard!
          </p>
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-3 mb-4 text-center">
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-3">
          <button
            onClick={handleGoogleLogin}
            disabled={isLoading || loading}
            className={`
              w-full p-4 rounded-xl font-bold flex items-center justify-center gap-3
              bg-white text-gray-800 hover:bg-gray-100
              ${(isLoading || loading) ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}
              transition-all shadow-lg
            `}
          >
            {(isLoading || loading) ? (
              <span className="animate-spin text-xl">⏳</span>
            ) : (
              <>
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Continue with Google
              </>
            )}
          </button>
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-white/40 mb-4">
            Your game stats will be saved to your account
          </p>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white text-sm underline"
          >
            Play as Guest
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex justify-center gap-4 text-sm text-white/40">
            <span className="flex items-center gap-1">
              <Emoji>📊</Emoji> Track Stats
            </span>
            <span className="flex items-center gap-1">
              <Emoji>🏆</Emoji> Leaderboard
            </span>
            <span className="flex items-center gap-1">
              <Emoji>☁️</Emoji> Cloud Save
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export default AuthModal;
