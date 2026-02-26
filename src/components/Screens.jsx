import { memo, useCallback, useState } from 'react';
import { AI_DIFFICULTIES, OVERS_OPTIONS } from '../utils/gameLogic';
import { AI_STRATEGIES } from '../utils/aiStrategies';
import { GlowBackground, ElementGrid, Scoreboard, ResultPopup, BallAnimation, ConfettiEffect, HistoryBar, CricketAnimation, TutorialTip, TUTORIAL_CYCLE, getTutorialCounter, SparkBar, AiBar, ShopModal } from './GameComponents';
import { GiCricketBat } from './Icons';
import { motion, AnimatePresence } from './Motion';
import { MMRChangeDisplay } from './RankedComponents';

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children, className = '' }) => (
  <span style={EMOJI_STYLE} className={className}>{children}</span>
);

// Material Symbol helper
const MIcon = ({ name, className = '' }) => (
  <span className={`material-symbols-outlined ${className}`}>{name}</span>
);

// Menu Screen — Brawl Stars-inspired home
export const MenuScreen = memo(function MenuScreen({
  playerName,
  setPlayerName,
  error,
  onSinglePlayer,
  onMultiplayer,
  onWorldCup,
  onTutorial,
  onMatrix,
  onSettings,
  showComingSoonBadges = true,
  user,
  profile,
  onLogin,
  onLogout,
  onProfile,
  onLeaderboard,
}) {
  const displayName = user?.displayName || playerName || 'Player';

  return (
    <div
      className="min-h-screen font-body text-white overflow-hidden relative"
      style={{
        background: `repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,0.05) 40px, rgba(255,255,255,0.05) 80px), linear-gradient(135deg, #4f46e5 0%, #7c3aed 40%, #a855f7 70%, #c084fc 100%)`
      }}
    >
      {/* Vignette overlay */}
      <div className="fixed inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 150px rgba(0,0,0,0.5)' }} />
      <div className="min-h-screen flex flex-col p-4 max-w-md mx-auto relative">
        {/* Header */}
        <header className="flex justify-between items-start mb-4 z-10">
          <div className="flex gap-3">
            <button
              onClick={onTutorial}
              className="w-14 h-14 rounded-full sphere-blue flex items-center justify-center active:scale-95 transition-transform relative"
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 to-transparent pointer-events-none" />
              <MIcon name="question_mark" className="text-white text-3xl font-bold drop-shadow-md z-10" />
            </button>
            <button
              onClick={onMatrix}
              className="w-14 h-14 rounded-full sphere-purple flex items-center justify-center active:scale-95 transition-transform relative"
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 to-transparent pointer-events-none" />
              <MIcon name="grid_view" className="text-white text-3xl font-bold drop-shadow-md z-10" />
            </button>
            <button
              onClick={onSettings}
              className="w-14 h-14 rounded-full sphere-green flex items-center justify-center active:scale-95 transition-transform relative"
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 to-transparent pointer-events-none" />
              <MIcon name="settings" className="text-white text-3xl font-bold drop-shadow-md z-10" />
            </button>
          </div>
          <button
            onClick={onLeaderboard}
            className="px-5 py-2.5 rounded-full bg-gray-900/90 border-2 border-yellow-500/60 text-yellow-400 font-black flex items-center gap-2 shadow-xl active:scale-95 transition-all text-sm tracking-wide"
          >
            <MIcon name="leaderboard" className="text-yellow-400" />
            LEADERBOARD
          </button>
        </header>

        {/* Side badges — Coming Soon features (toggleable via Settings) */}
        {showComingSoonBadges && (
          <div className="absolute left-4 top-24 z-20 flex flex-col gap-3">
            <div className="bg-white/20 backdrop-blur-lg p-2.5 rounded-2xl w-16 flex flex-col items-center border border-white/30 shadow-lg opacity-70">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-yellow-300 to-amber-600 flex items-center justify-center shadow-md border border-yellow-200/50">
                <MIcon name="military_tech" className="text-white text-2xl drop-shadow-md" />
              </div>
              <span className="text-sm mt-1.5 font-black text-white/60 tracking-wider">SOON</span>
            </div>
            <div className="bg-white/20 backdrop-blur-lg p-2.5 rounded-2xl w-16 flex flex-col items-center border border-white/30 shadow-lg opacity-70">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-300 to-blue-600 flex items-center justify-center shadow-md border border-cyan-200/50">
                <MIcon name="assignment" className="text-white text-2xl drop-shadow-md" />
              </div>
              <span className="text-sm mt-1.5 font-black text-white/60 tracking-wider">SOON</span>
            </div>
          </div>
        )}

        {/* Hero section */}
        <div className="flex-1 flex flex-col items-center justify-center mt-2 relative">
          <div className="absolute inset-0 bg-yellow-400/10 rounded-full blur-[100px] pointer-events-none" />
          {/* Circular badge logo */}
          <div className="relative z-10 animate-float">
            <div className="absolute inset-0 bg-yellow-400/20 blur-3xl rounded-full scale-150" />
            <div className="relative">
              {/* Outer golden ring */}
              <div className="w-52 h-52 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 p-2 shadow-[0_0_50px_rgba(234,179,8,0.4)]">
                {/* Inner dark circle */}
                <div className="w-full h-full rounded-full bg-gradient-to-br from-indigo-950 via-purple-900 to-indigo-950 flex flex-col items-center justify-center border-2 border-yellow-500/30 overflow-hidden">
                  <MIcon name="crown" style={{ fontSize: '52px' }} className="text-yellow-400 -mb-3 drop-shadow-[0_0_12px_rgba(234,179,8,0.5)]" />
                  <span className="font-display text-yellow-400 leading-none tracking-wide drop-shadow-[0_0_14px_rgba(234,179,8,0.6)]" style={{ fontSize: '72px' }}>CT</span>
                </div>
              </div>
            </div>
          </div>

          {/* Logo text */}
          <div className="mt-8 text-center relative z-20">
            <div className="relative inline-block transform -rotate-2">
              <h1 className="font-display text-5xl md:text-6xl text-center leading-none tracking-wider drop-shadow-[0_8px_0px_#1e1b4b]">
                <span className="block text-stroke logo-text-base">CRICKET</span>
                <span className="block text-stroke logo-text-base -mt-2">TACTICS</span>
              </h1>
            </div>
            <div className="mt-4 bg-black/40 backdrop-blur-sm px-4 py-1 rounded-full border border-white/20 inline-flex items-center gap-2 shadow-lg">
              <span className="text-orange-400 text-sm">⚡</span>
              <span className="text-sm font-black tracking-widest uppercase text-white drop-shadow-md">Outsmart your opponent!</span>
              <span className="text-orange-400 text-sm">⚡</span>
            </div>
          </div>
        </div>

        {/* Guest name input */}
        {!user && (
          <div className="z-10 mb-3 px-2">
            <input
              type="text"
              placeholder="Enter your name..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full p-3 rounded-2xl bg-black/40 backdrop-blur-md text-white outline-none focus:ring-2 focus:ring-yellow-400/60 border border-white/20 placeholder-white/40 text-center font-medium text-sm"
              maxLength={15}
            />
          </div>
        )}

        {error && (
          <div className="z-10 mb-3 px-2 text-red-400 text-sm bg-red-500/20 p-3 rounded-xl border border-red-500/40 animate-pulse text-center">
            {error}
          </div>
        )}

        {/* Game mode buttons */}
        <div className="grid gap-4 mt-auto mb-6 z-10">
          {/* Single Player */}
          <button
            onClick={onSinglePlayer}
            className="relative group h-[72px] overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600 to-indigo-600 border-b-4 border-indigo-900 shadow-lg active:translate-y-1 active:border-b-0 transition-all"
          >
            <div className="absolute right-0 top-0 bottom-0 w-24 bg-white/10 -skew-x-12 translate-x-12" />
            <div className="relative flex items-center justify-between px-6 h-full">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center shadow-inner">
                  <MIcon name="sports_esports" className="text-3xl group-hover:scale-125 transition-transform" />
                </div>
                <span className="font-display text-2xl tracking-wide text-stroke-sm">SINGLE PLAYER</span>
              </div>
              <MIcon name="arrow_forward_ios" className="opacity-50" />
            </div>
          </button>

          {/* World Cup */}
          <button
            onClick={onWorldCup}
            className="relative group h-[72px] overflow-hidden rounded-3xl bg-gradient-to-r from-orange-500 to-yellow-500 border-b-4 border-orange-800 shadow-xl active:translate-y-1 active:border-b-0 transition-all"
          >
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/20 rounded-full blur-xl" />
            <div className="relative flex items-center justify-between px-6 h-full">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/30 rounded-xl flex items-center justify-center shadow-inner border-2 border-white/40">
                  <MIcon name="emoji_events" className="text-3xl text-white drop-shadow-md group-hover:scale-125 transition-transform" />
                </div>
                <div className="text-left">
                  <span className="font-display text-2xl tracking-wide block leading-none text-stroke-sm">WORLD CUP</span>
                  <span className="text-sm font-black uppercase opacity-80 tracking-tighter bg-black/20 px-1 rounded">Seasonal Event</span>
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-sm font-black bg-red-600 px-2 py-0.5 rounded-full mb-1 animate-pulse">LIVE</span>
                <MIcon name="chevron_right" />
              </div>
            </div>
          </button>

          {/* Multiplayer */}
          <button
            onClick={onMultiplayer}
            className="relative group h-[72px] overflow-hidden rounded-3xl bg-gradient-to-r from-cyan-500 to-blue-600 border-b-4 border-blue-900 shadow-lg active:translate-y-1 active:border-b-0 transition-all"
          >
            <div className="absolute right-0 top-0 bottom-0 w-24 bg-white/10 -skew-x-12 translate-x-12" />
            <div className="relative flex items-center justify-between px-6 h-full">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center shadow-inner">
                  <MIcon name="groups" className="text-3xl group-hover:scale-125 transition-transform" />
                </div>
                <span className="font-display text-2xl tracking-wide text-stroke-sm">MULTIPLAYER</span>
              </div>
              <div className="flex items-center gap-1 opacity-70">
                <div className="w-2 h-2 rounded-full bg-green-400" />
                <span className="text-sm font-black">ONLINE</span>
              </div>
            </div>
          </button>
        </div>

        {/* Footer — Player info */}
        <footer className="mt-2 bg-gray-900/95 backdrop-blur-xl rounded-full p-2 pr-6 border border-white/10 shadow-2xl relative z-30 mx-2 flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <button onClick={user ? onProfile : onLogin} className="relative -ml-1">
              <div className="w-14 h-14 rounded-full bg-yellow-400 flex items-center justify-center shadow-[0_0_15px_rgba(250,204,21,0.5)] border-4 border-yellow-400 overflow-hidden">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt={displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-400 to-purple-600 flex items-center justify-center">
                    <span className="text-xl font-bold text-white">{displayName.charAt(0).toUpperCase()}</span>
                  </div>
                )}
              </div>
              {profile && (
                <div className="absolute -bottom-1 -right-1 bg-blue-600 text-white text-sm font-black px-1.5 py-0.5 rounded-md border-2 border-white shadow-sm z-20">
                  {profile.stats.matchesWon}W
                </div>
              )}
            </button>
            {/* Name */}
            <div className="bg-gray-800/80 rounded-lg py-1 px-3 border-t border-white/5 shadow-inner">
              <div className="text-sm font-black text-blue-300 uppercase tracking-wider">{user ? 'Pro Player' : 'Guest'}</div>
              <div className="font-display text-lg text-white tracking-wide leading-tight">{displayName.toUpperCase()}</div>
            </div>
          </div>
          {/* Sign in / Sign out */}
          {user ? (
            <button onClick={onLogout} className="text-sm text-white/40 hover:text-white/70 transition-colors px-2">
              Sign Out
            </button>
          ) : (
            <button onClick={onLogin} className="text-sm font-bold text-yellow-400 hover:text-yellow-300 transition-colors px-2 bg-yellow-400/10 rounded-full py-1">
              Sign In
            </button>
          )}
        </footer>
      </div>
    </div>
  );
});

// Game Settings Screen (Difficulty + Overs for Single Player)
export const GameSettingsScreen = memo(function GameSettingsScreen({
  aiDifficulty,
  setAiDifficulty,
  selectedOvers,
  setSelectedOvers,
  onContinue,
  onBack,
  showDifficulty = true,
  continueLabel = 'Continue to Toss 🪙',
}) {
  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl">
        <div className="text-5xl mb-3"><Emoji>⚙️</Emoji></div>
        <h2 className="font-display text-2xl mb-4 text-yellow-400">Game Settings</h2>

        {/* AI Strategy Selection - Only for Single Player */}
        {showDifficulty && (
          <>
            <p className="text-sm font-display text-white/60 mb-2 tracking-wider uppercase">AI Opponent</p>
            <div className="flex gap-2 mb-5">
              {Object.entries(AI_STRATEGIES).map(([key, { name, emoji, description }]) => (
                <button
                  key={key}
                  onClick={() => setAiDifficulty(key)}
                  className={`flex-1 p-3 rounded-xl font-bold transition-all duration-300 border ${
                    aiDifficulty === key
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 scale-105 shadow-lg shadow-green-500/40 border-green-400'
                      : 'bg-white/10 hover:bg-white/20 border-white/30'
                  }`}
                >
                  <div className="text-2xl mb-1"><Emoji>{emoji}</Emoji></div>
                  <div className="text-sm font-bold">{name}</div>
                  <div className="text-sm text-white/50 mt-0.5">{description}</div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Overs Selection */}
        <p className="text-sm font-display text-white/60 mb-2 tracking-wider uppercase">Overs</p>
        <div className="flex gap-2 mb-6">
          {OVERS_OPTIONS.map((option) => (
            <button
              key={option.overs}
              onClick={() => setSelectedOvers(option.overs)}
              className={`flex-1 p-3 rounded-xl font-bold transition-all duration-300 border ${
                selectedOvers === option.overs
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-500 scale-105 shadow-lg shadow-blue-500/40 border-blue-400'
                  : 'bg-white/10 hover:bg-white/20 border-white/30'
              }`}
            >
              <div className="text-2xl mb-1"><Emoji>{option.emoji}</Emoji></div>
              <div className="text-sm font-bold">{option.overs}</div>
              <div className="text-sm text-white/60">Over{option.overs > 1 ? 's' : ''}</div>
            </button>
          ))}
        </div>

        <button
          onClick={onContinue}
          className="w-full p-5 rounded-2xl bg-gradient-to-r from-yellow-500 to-orange-500 border-b-4 border-orange-800 font-display text-lg mb-4 active:translate-y-0.5 active:border-b-0 transition-all"
        >
          {continueLabel}
        </button>

        <button onClick={onBack} className="text-white/60 hover:text-white">← Back</button>
      </div>
    </div>
  );
});

// Keep old exports for backwards compatibility
export const DifficultyScreen = GameSettingsScreen;
export const OversScreen = GameSettingsScreen;

// Toss Screen
export const TossScreen = memo(function TossScreen({
  tossChoice,
  setTossChoice,
  isFlipping,
  onFlip,
  onBack,
}) {
  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
        <h2 className="font-display text-3xl mb-2 text-yellow-400"><Emoji>🪙</Emoji> Toss Time!</h2>
        <p className="text-white/60 mb-8">Choose Heads or Tails</p>

        {isFlipping ? (
          <div className="py-10">
            <div className="text-8xl animate-spin" style={{ animationDuration: '0.2s' }}><Emoji>🪙</Emoji></div>
            <p className="text-yellow-400 mt-4 animate-pulse text-lg">Flipping...</p>
          </div>
        ) : (
          <div className="flex gap-4 justify-center mb-8">
            <button
              onClick={() => setTossChoice('heads')}
              className={`p-6 rounded-2xl font-display transition-all duration-300 border-2 ${
                tossChoice === 'heads'
                  ? 'bg-gradient-to-br from-yellow-400 to-amber-500 scale-110 shadow-xl border-yellow-300 text-black border-b-4 border-b-amber-700'
                  : 'game-card-inner hover:bg-white/10 border-white/20'
              }`}
            >
              <div className="text-5xl mb-2"><Emoji>👑</Emoji></div>Heads
            </button>
            <button
              onClick={() => setTossChoice('tails')}
              className={`p-6 rounded-2xl font-display transition-all duration-300 border-2 ${
                tossChoice === 'tails'
                  ? 'bg-gradient-to-br from-yellow-400 to-amber-500 scale-110 shadow-xl border-yellow-300 text-black border-b-4 border-b-amber-700'
                  : 'game-card-inner hover:bg-white/10 border-white/20'
              }`}
            >
              <div className="text-5xl mb-2"><Emoji>🦅</Emoji></div>Tails
            </button>
          </div>
        )}

        <button
          onClick={onFlip}
          disabled={!tossChoice || isFlipping}
          className={`w-full p-5 rounded-2xl font-display text-lg mb-4 transition-all ${
            tossChoice && !isFlipping
              ? 'bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0'
              : 'bg-gray-600/50 cursor-not-allowed'
          }`}
        >
          {isFlipping ? <><Emoji>🪙</Emoji> Flipping...</> : <>Flip Coin! <Emoji>🪙</Emoji></>}
        </button>

        <button onClick={onBack} className="text-white/60 hover:text-white">← Back</button>
      </div>
    </div>
  );
});

// Toss Result Screen
export const TossResultScreen = memo(function TossResultScreen({
  tossResult,
  tossWinner,
  aiChoice,
  gameMode,
  onBatFirst,
  onBowlFirst,
  onStartGame,
  onContinue,
}) {
  const playerWon = tossWinner === 'player';

  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
        <div className="text-7xl mb-3">
          <Emoji>{tossResult === 'heads' ? '👑' : '🦅'}</Emoji>
        </div>
        <h2 className="font-display text-2xl mb-2">
          It's <span className="text-yellow-400">{tossResult?.toUpperCase()}</span>!
        </h2>
        <p className={`text-xl mb-4 font-display ${playerWon ? 'text-green-400' : 'text-red-400'}`}>
          {playerWon ? <><Emoji>🎉</Emoji> You won the toss!</> : <><Emoji>😔</Emoji> You lost the toss</>}
        </p>

        {playerWon ? (
          <div className="space-y-3">
            <p className="text-white/60 text-sm">What would you like to do?</p>
            <button
              onClick={onBatFirst}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
            >
              <Emoji>🏏</Emoji> Bat First
            </button>
            <button
              onClick={onBowlFirst}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 border-b-4 border-red-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
            >
              <Emoji>🎯</Emoji> Bowl First
            </button>
          </div>
        ) : gameMode === 'single' ? (
          <>
            <div className="mb-5 p-4 game-card-inner rounded-2xl">
              <p className="text-white/60 text-sm mb-2">AI's decision:</p>
              <p className="text-yellow-400 font-display text-xl">
                {aiChoice === 'bat' ? <><Emoji>🏏</Emoji> AI chose to Bat</> : <><Emoji>🎯</Emoji> AI chose to Bowl</>}
              </p>
              <p className="text-white/50 text-sm mt-2">
                You will {aiChoice === 'bat' ? 'bowl' : 'bat'} first
              </p>
            </div>
            <button
              onClick={onStartGame}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
            >
              Start Game <Emoji>🏏</Emoji>
            </button>
          </>
        ) : (
          <button
            onClick={onContinue}
            className="w-full p-4 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 border-b-4 border-blue-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
          >
            Continue to Lobby →
          </button>
        )}
      </div>
    </div>
  );
});

// Multiplayer Toss Screen
export const MultiTossScreen = memo(function MultiTossScreen({
  isHost,
  tossChoice,
  setTossChoice,
  isFlipping,
  onFlip,
  hostName,
  guestName,
}) {
  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
        <h2 className="font-display text-3xl mb-2 text-yellow-400"><Emoji>🪙</Emoji> Toss Time!</h2>
        <p className="text-white/60 mb-6">{hostName} vs {guestName}</p>

        {isHost ? (
          <>
            <p className="text-green-300 mb-4 font-display">You call! Choose Heads or Tails</p>
            {isFlipping ? (
              <div className="py-10">
                <div className="text-8xl animate-spin" style={{ animationDuration: '0.2s' }}><Emoji>🪙</Emoji></div>
                <p className="text-yellow-400 mt-4 animate-pulse text-lg">Flipping...</p>
              </div>
            ) : (
              <div className="flex gap-4 justify-center mb-8">
                <button
                  onClick={() => setTossChoice('heads')}
                  className={`p-6 rounded-2xl font-display transition-all duration-300 border-2 ${
                    tossChoice === 'heads'
                      ? 'bg-gradient-to-br from-yellow-400 to-amber-500 scale-110 shadow-xl border-yellow-300 text-black border-b-4 border-b-amber-700'
                      : 'game-card-inner hover:bg-white/10 border-white/20'
                  }`}
                >
                  <div className="text-5xl mb-2"><Emoji>👑</Emoji></div>Heads
                </button>
                <button
                  onClick={() => setTossChoice('tails')}
                  className={`p-6 rounded-2xl font-display transition-all duration-300 border-2 ${
                    tossChoice === 'tails'
                      ? 'bg-gradient-to-br from-yellow-400 to-amber-500 scale-110 shadow-xl border-yellow-300 text-black border-b-4 border-b-amber-700'
                      : 'game-card-inner hover:bg-white/10 border-white/20'
                  }`}
                >
                  <div className="text-5xl mb-2"><Emoji>🦅</Emoji></div>Tails
                </button>
              </div>
            )}
            {!isFlipping && (
              <button
                onClick={onFlip}
                disabled={!tossChoice}
                className={`w-full p-5 rounded-2xl font-display text-lg transition-all ${
                  tossChoice
                    ? 'bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0'
                    : 'bg-gray-600/50 cursor-not-allowed'
                }`}
              >
                Flip Coin! <Emoji>🪙</Emoji>
              </button>
            )}
          </>
        ) : (
          <>
            <p className="text-cyan-300 mb-4 font-display">{hostName} is calling the toss...</p>
            {isFlipping ? (
              <div className="py-10">
                <div className="text-8xl animate-spin" style={{ animationDuration: '0.2s' }}><Emoji>🪙</Emoji></div>
                <p className="text-yellow-400 mt-4 animate-pulse text-lg">Flipping...</p>
              </div>
            ) : (
              <div className="py-10">
                <div className="text-8xl animate-bounce"><Emoji>🪙</Emoji></div>
                <p className="text-white/60 mt-4 animate-pulse">Waiting for {hostName}...</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});

// Multiplayer Toss Result Screen
export const MultiTossResultScreen = memo(function MultiTossResultScreen({
  isHost,
  tossResult,
  tossWinner,
  hostName,
  guestName,
  onBatFirst,
  onBowlFirst,
}) {
  const iAmWinner = (tossWinner === 'host' && isHost) || (tossWinner === 'guest' && !isHost);
  const winnerName = tossWinner === 'host' ? hostName : guestName;

  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
        <div className="text-7xl mb-3">
          <Emoji>{tossResult === 'heads' ? '👑' : '🦅'}</Emoji>
        </div>
        <h2 className="font-display text-2xl mb-2">
          It's <span className="text-yellow-400">{tossResult?.toUpperCase()}</span>!
        </h2>
        <p className={`text-xl mb-6 font-display ${iAmWinner ? 'text-green-400' : 'text-red-400'}`}>
          {iAmWinner ? <><Emoji>🎉</Emoji> You won the toss!</> : `${winnerName} won the toss`}
        </p>

        {iAmWinner ? (
          <div className="space-y-3">
            <p className="text-white/60 text-sm">What would you like to do?</p>
            <button
              onClick={onBatFirst}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
            >
              <Emoji>🏏</Emoji> Bat First
            </button>
            <button
              onClick={onBowlFirst}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 border-b-4 border-red-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
            >
              <Emoji>🎯</Emoji> Bowl First
            </button>
          </div>
        ) : (
          <div className="py-4">
            <p className="text-white/60 animate-pulse">
              <Emoji>⏳</Emoji> Waiting for {winnerName} to choose...
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

// Playing Screen
export const PlayingScreen = memo(function PlayingScreen({
  state,
  gameMode,
  roomCode,
  isHost,
  isBatting,
  selectedElement,
  oppElement,
  oppReady,
  oppName,
  lastOutcome,
  showResult,
  showBallAnimation,
  scoreAnimation,
  canSelect,
  onSelectElement,
  onShowMatrix,
  onLeave,
  playerHistory = [],
  aiHistory = [],
  outcomeHistory = [],
  rewardToast = null,
  activeBuffs = null,
  voiceChat, // { isMuted, isConnected, isReconnecting, opponentSpeaking, toggleMute, reconnect, error } or null
  connectionStatus, // { isConnected, isReconnecting, error, reconnect } or null
  showClash = false,
  clashData = null,
  popupSeparate = false,
  tutorialStep = null,
  tutorialForcedElement = null,
  onTutorialNext,
  onTutorialDismiss,
  // Shop props
  sparks = 0,
  inventory = [null, null],
  onBuy,
  onActivate,
  showShop = false,
  onOpenShop,
  onCloseShop,
  lockoutBalls = 0,
  bankerBalls = 0,
  disabledElements = [],
  powerupHistory = [],
  aiPowerupHistory = [],
  playerIsBatting = true,
  aiSparks = 0,
  aiInventory = null,
  powerupUsedThisBall = false,
}) {
  // Disable selection while processing or waiting
  const isDisabled = !canSelect || showBallAnimation;
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  // Tutorial: which element to highlight on steps 1 and 3
  const tutorialFocusEl =
    tutorialStep === 1 ? tutorialForcedElement :
    tutorialStep === 3 ? getTutorialCounter(oppElement) :
    null;

  // Check if connection is lost (multiplayer only)
  const isDisconnected = connectionStatus && !connectionStatus.isConnected;

  return (
    <div className="h-screen game-bg p-2 text-white overflow-hidden">
      <div className="max-w-lg mx-auto h-full flex flex-col">
        {/* Connection Status Banner */}
        {isDisconnected && (
          <div className="mb-3 flex items-center justify-between bg-red-500/20 backdrop-blur rounded-2xl p-3 border border-red-500/40 animate-pulse">
            <div className="flex items-center gap-2">
              <Emoji>📡</Emoji>
              <span className="text-red-300 text-sm font-bold">
                {connectionStatus.error || 'Connection lost...'}
              </span>
            </div>
            {!connectionStatus.isReconnecting && (
              <button
                onClick={connectionStatus.reconnect}
                className="px-3 py-1.5 rounded-lg text-sm font-bold bg-red-500/30 text-red-300 hover:bg-red-500/50 transition-all"
              >
                Reconnect
              </button>
            )}
          </div>
        )}

        {/* Voice Chat Reconnecting Banner */}
        {voiceChat?.isReconnecting && !isDisconnected && (
          <div className="mb-3 flex items-center justify-between bg-yellow-500/20 backdrop-blur rounded-2xl p-3 border border-yellow-500/40">
            <div className="flex items-center gap-2">
              <Emoji>📞</Emoji>
              <span className="text-yellow-300 text-sm">
                {voiceChat.error || 'Voice reconnecting...'}
              </span>
            </div>
            <button
              onClick={voiceChat.reconnect}
              className="px-3 py-1.5 rounded-lg text-sm font-bold bg-yellow-500/30 text-yellow-300 hover:bg-yellow-500/50 transition-all"
            >
              Retry
            </button>
          </div>
        )}

        {/* Header row 1 — controls */}
        <div className="flex justify-between items-center mb-1.5 game-card-inner rounded-2xl px-3 py-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLeaveConfirm(true)}
              className="w-7 h-7 rounded-lg bg-red-500/20 border border-red-500/40 flex items-center justify-center hover:bg-red-500/30 transition-all"
            >
              <MIcon name="close" className="text-red-400 text-sm" />
            </button>
            {gameMode === 'multi' && (
              <span className="text-sm text-white/50 bg-white/10 px-2 py-0.5 rounded">
                {roomCode}
              </span>
            )}
            {gameMode === 'single' && (
              <span className="text-sm text-white/50">vs {oppName}</span>
            )}
            <span className={`text-sm px-2 py-0.5 rounded-full font-display ${isBatting ? 'bg-green-500' : 'bg-red-500'}`}>
              {isBatting ? 'BAT' : 'BOWL'}
            </span>
            <span className="text-sm text-white/40">Inn {state.currentInnings}/2</span>
          </div>
          <div className="flex items-center gap-1.5">
            {/* Voice Chat Controls - Multiplayer only */}
            {voiceChat && (
              <div className="flex items-center gap-1">
                <button
                  onClick={voiceChat.toggleMute}
                  disabled={!voiceChat.isConnected}
                  className={`w-7 h-7 rounded-lg text-xs flex items-center justify-center transition-all ${
                    voiceChat.isConnected
                      ? voiceChat.isMuted
                        ? 'bg-red-500/30 text-red-300'
                        : 'bg-green-500/30 text-green-300'
                      : 'bg-gray-500/30 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <MIcon name={voiceChat.isMuted ? 'mic_off' : 'mic'} className="text-sm" />
                </button>
                {voiceChat.opponentSpeaking && (
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                )}
              </div>
            )}
            <button
              onClick={onShowMatrix}
              className="w-7 h-7 rounded-lg bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center hover:bg-yellow-500/30 transition-all"
            >
              <MIcon name="grid_view" className="text-yellow-400 text-sm" />
            </button>
          </div>
        </div>

        {/* Header row 2 — last 3 picks (clickable → opens full history) */}
        {playerHistory.length > 0 && (
          <HistoryBar
            playerHistory={playerHistory}
            aiHistory={aiHistory}
            outcomeHistory={outcomeHistory}
            powerupHistory={powerupHistory}
            aiPowerupHistory={aiPowerupHistory}
            playerIsBatting={playerIsBatting}
          />
        )}

        {/* Scoreboard */}
        <Scoreboard
          score={state.score}
          wickets={state.wickets}
          maxWickets={state.maxWickets}
          balls={state.balls}
          maxBalls={state.maxBalls}
          target={state.target}
          currentInnings={state.currentInnings}
          animate={scoreAnimation}
          activeBuffs={activeBuffs}
          rewardToast={rewardToast}
        />

        {/* Spark bar + inventory slots (player row) */}
        <SparkBar
          sparks={sparks}
          inventory={inventory}
          onActivate={onActivate}
          onOpenShop={onOpenShop}
          lockoutBalls={lockoutBalls}
          bankerBalls={bankerBalls}
          canSelect={canSelect}
          powerupUsedThisBall={powerupUsedThisBall}
        />

        {/* In-game tutorial tips — new single player users only */}
        <TutorialTip
          step={tutorialStep}
          state={state}
          isBatting={isBatting}
          oppElement={oppElement}
          forcedElement={tutorialForcedElement}
          onNext={onTutorialNext}
          onDismiss={onTutorialDismiss}
        />

        {/* Ball Animation - shown while AI is thinking */}
        {showBallAnimation && <BallAnimation />}

        {/* Waiting state - shown while waiting for opponent in multiplayer */}
        {selectedElement && !showResult && !showBallAnimation && gameMode === 'multi' && (
          <div className="game-card-inner rounded-2xl p-4 mb-4 text-center">
            <p className="text-sm mb-1">You picked: <span className="font-bold">{selectedElement}</span></p>
            <p className="text-white/60 text-sm">
              {oppReady ? (
                <span className="animate-pulse"><Emoji>⚔️</Emoji> Resolving...</span>
              ) : (
                <><Emoji>⏳</Emoji> Waiting for {oppName}...</>
              )}
            </p>
          </div>
        )}

        {/* Element Selection - ALWAYS visible */}
        <div className="game-card rounded-2xl p-3">
          <p className="text-center text-sm mb-2 text-yellow-400/80 font-display">
            {isDisabled ? <><Emoji>⏳</Emoji> Wait...</> : <>Choose your {isBatting ? <><Emoji>🏏</Emoji> Shot</> : <><Emoji>🎯</Emoji> Delivery</>}!</>}
          </p>
          <ElementGrid
            onSelect={onSelectElement}
            disabled={isDisabled}
            selectedElement={null}
            focusElement={tutorialFocusEl}
            disabledElements={disabledElements}
          />
        </div>

        {/* AI row — pinned to screen bottom */}
        <AiBar sparks={aiSparks} inventory={aiInventory} />

      </div>

      {/* Shop Modal */}
      {showShop && (
        <ShopModal
          role={isBatting ? 'batting' : 'bowling'}
          sparks={sparks}
          inventory={inventory}
          onBuy={onBuy}
          onClose={onCloseShop}
        />
      )}

      {/* Cricket Animation — shown for 900ms before result popup */}
      {showClash && clashData && (
        <CricketAnimation
          outcome={clashData.outcome}
          rawOutcome={clashData.rawOutcome}
          hideLabel={popupSeparate}
          positionBottom={popupSeparate}
        />
      )}

      {/* Result Popup Overlay
          popupSeparate=false (sequence): popup appears AFTER cricket animation finishes
          popupSeparate=true  (simultaneous): score popup at TOP, animation at BOTTOM */}
      {(popupSeparate ? showClash : showResult) && lastOutcome && (
        <ResultPopup
          key={`result-${playerHistory.length}`}
          outcome={lastOutcome}
          myElement={selectedElement || oppElement}
          oppElement={oppElement}
          rewardToast={rewardToast}
          topSlide={popupSeparate && showClash}
        />
      )}

      {/* Leave Confirm Dialog */}
      <AnimatePresence>
        {showLeaveConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowLeaveConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              className="game-card rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <MIcon name="warning" className="text-yellow-400 text-4xl mb-2" />
              <h3 className="text-lg font-display text-white mb-1">Leave Game?</h3>
              <p className="text-sm text-white/50 mb-5">Your progress will be lost.</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLeaveConfirm(false)}
                  className="flex-1 py-3 rounded-xl game-card-inner font-display text-sm hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={onLeave}
                  className="flex-1 py-3 rounded-xl bg-red-500 border-b-4 border-red-800 font-display text-sm active:translate-y-0.5 active:border-b-0 transition-all"
                >
                  Leave
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// Innings Break Screen
export const InningsBreakScreen = memo(function InningsBreakScreen({
  state,
  isBatting,
  gameMode,
  isHost,
  onContinue,
  outcomeHistory = [],
  playerHistory = [],
}) {
  // Compute 1st innings highlights
  const boundaries = outcomeHistory.filter(o => o === '4' || o === '6').length;
  const sixes = outcomeHistory.filter(o => o === '6').length;
  const dots = outcomeHistory.filter(o => o === '0').length;
  const wickets = outcomeHistory.filter(o => o === 'W').length;

  // Most picked element
  const pickCounts = {};
  playerHistory.forEach(el => { pickCounts[el] = (pickCounts[el] || 0) + 1; });
  const topPick = Object.entries(pickCounts).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col items-center justify-center">
      <div className="game-card rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
        <div className="text-6xl mb-4 animate-bounce"><Emoji>🔄</Emoji></div>
        <h2 className="font-display text-3xl mb-4 text-yellow-400">Innings Break</h2>

        <div className="game-card-inner rounded-2xl p-6 mb-4">
          <p className="text-white/60 mb-2">1st Innings Score</p>
          <p className="font-display text-6xl text-yellow-400 mb-4">{state?.firstInningsScore}</p>
          <div className="h-px bg-white/20 my-4" />
          <p className="text-white/60 mb-2">Target</p>
          <p className="font-display text-4xl text-green-400">{state?.target}</p>
        </div>

        {/* 1st Innings Highlights */}
        {outcomeHistory.length > 0 && (
          <div className="game-card-inner rounded-xl p-3 mb-4">
            <p className="text-sm font-display text-yellow-400/60 uppercase tracking-wider mb-2">1st Innings Highlights</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="font-display text-xl text-yellow-400">{boundaries}</p>
                <p className="text-sm text-white/40">Boundaries</p>
              </div>
              <div>
                <p className="font-display text-xl text-purple-400">{sixes}</p>
                <p className="text-sm text-white/40">Sixes</p>
              </div>
              <div>
                <p className="font-display text-xl text-white/60">{dots}</p>
                <p className="text-sm text-white/40">Dots</p>
              </div>
            </div>
            <div className="flex justify-center gap-4 mt-2 text-sm text-white/50">
              {wickets > 0 && <span><span className="text-red-400 font-bold">{wickets}</span> wicket{wickets > 1 ? 's' : ''}</span>}
              {topPick && <span>Fav: <span className="text-cyan-400 font-bold">{topPick[0]}</span></span>}
            </div>
          </div>
        )}

        <p className="text-lg mb-5 font-display">
          {isBatting ? (
            <span className="text-green-400"><Emoji>🏏</Emoji> Your turn to bat!</span>
          ) : (
            <span className="text-red-400"><Emoji>🎯</Emoji> Your turn to bowl!</span>
          )}
        </p>

        {(gameMode === 'single' || gameMode === 'worldcup' || isHost) && (
          <button
            onClick={onContinue}
            className="w-full p-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 font-display text-lg active:translate-y-0.5 active:border-b-0 transition-all"
          >
            Start 2nd Innings →
          </button>
        )}

        {gameMode === 'multi' && !isHost && (
          <p className="text-white/60">Waiting for host...</p>
        )}
      </div>
    </div>
  );
});

// Result Screen
export const ResultScreen = memo(function ResultScreen({
  state,
  isWinner,
  isTied = false,
  winnerName,
  gameMode,
  isHost,
  onPlayAgain,
  onLeave,
  isRanked = false,
  mmrChange = null,
  outcomeHistory = [],
  playerHistory = [],
}) {
  // Compute match stats
  const boundaries = outcomeHistory.filter(o => o === '4' || o === '6').length;
  const sixes = outcomeHistory.filter(o => o === '6').length;
  const dots = outcomeHistory.filter(o => o === '0').length;
  const wickets = outcomeHistory.filter(o => o === 'W').length;
  const totalRuns = outcomeHistory.reduce((sum, o) => sum + (o !== 'W' ? parseInt(o) || 0 : 0), 0);
  const balls = outcomeHistory.length;
  const runRate = balls > 0 ? ((totalRuns / balls) * 6).toFixed(1) : '0.0';

  // Most picked element
  const pickCounts = {};
  playerHistory.forEach(el => { pickCounts[el] = (pickCounts[el] || 0) + 1; });
  const topPick = Object.entries(pickCounts).sort((a, b) => b[1] - a[1])[0];

  // Longest scoring streak (consecutive non-zero, non-wicket)
  let maxStreak = 0, curStreak = 0;
  outcomeHistory.forEach(o => {
    if (o !== '0' && o !== 'W') { curStreak++; maxStreak = Math.max(maxStreak, curStreak); }
    else curStreak = 0;
  });

  return (
    <div className="min-h-screen game-bg p-4 text-white flex flex-col relative overflow-hidden">
      {isWinner && <ConfettiEffect />}

      <div className="flex-1 flex flex-col items-center justify-center relative z-10">
        <div className={`game-card text-center p-6 rounded-3xl max-w-sm w-full ${
          isWinner
            ? 'shadow-[0_0_60px_rgba(234,179,8,0.15)]'
            : isTied
              ? 'shadow-[0_0_40px_rgba(59,130,246,0.1)]'
              : 'shadow-[0_0_40px_rgba(239,68,68,0.1)]'
        }`} style={isWinner ? { borderColor: 'rgba(234,179,8,0.4)' } : isTied ? { borderColor: 'rgba(96,165,250,0.3)' } : { borderColor: 'rgba(239,68,68,0.3)' }}>
          {/* Ranked Badge */}
          {isRanked && (
            <div className="mb-3">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 text-sm font-display">
                <Emoji>🏆</Emoji> Ranked Match
              </span>
            </div>
          )}

          <div
            className="text-7xl mb-3"
            style={{ animation: isWinner ? 'bounce 1s infinite' : 'none' }}
          >
            <Emoji>{isWinner ? '🏆' : isTied ? '🤝' : '😔'}</Emoji>
          </div>

          <h1 className={`font-display text-5xl text-stroke mb-1 ${isWinner ? 'text-yellow-400' : isTied ? 'text-blue-400' : 'text-red-400'}`}>
            {isWinner ? 'VICTORY!' : isTied ? 'TIED!' : 'DEFEATED!'}
          </h1>

          <p className="text-lg mb-3 text-white/80">{isTied ? 'Match tied!' : `${winnerName} wins!`}</p>

          <div className="game-card-inner rounded-2xl p-4 mb-3">
            <p className="text-white/60 text-sm mb-1">Final Score</p>
            <p className="font-display text-4xl">
              {state?.score}<span className="text-red-400">/{state?.wickets}</span>
            </p>
            <p className="text-white/60 mt-1 text-sm">Target was: {state?.target}</p>
          </div>

          {/* Match Stats */}
          {balls > 0 && (
            <div className="game-card-inner rounded-xl p-3 mb-3">
              <p className="text-sm font-display text-yellow-400/60 uppercase tracking-wider mb-2">Match Stats</p>
              <div className="grid grid-cols-4 gap-1 text-center mb-2">
                <div>
                  <p className="font-display text-lg text-yellow-400">{boundaries}</p>
                  <p className="text-sm text-white/40">Fours & Sixes</p>
                </div>
                <div>
                  <p className="font-display text-lg text-purple-400">{sixes}</p>
                  <p className="text-sm text-white/40">Sixes</p>
                </div>
                <div>
                  <p className="font-display text-lg text-white/50">{dots}</p>
                  <p className="text-sm text-white/40">Dots</p>
                </div>
                <div>
                  <p className="font-display text-lg text-cyan-400">{runRate}</p>
                  <p className="text-sm text-white/40">Run Rate</p>
                </div>
              </div>
              <div className="flex justify-center gap-3 text-sm text-white/40">
                {maxStreak > 1 && <span>Best streak: <span className="text-green-400 font-bold">{maxStreak}</span></span>}
                {topPick && <span>Fav pick: <span className="text-cyan-400 font-bold">{topPick[0]}</span></span>}
              </div>
            </div>
          )}

          {/* MMR Change Display for Ranked */}
          {isRanked && mmrChange && (
            <div className="mb-3">
              <MMRChangeDisplay
                mmrBefore={mmrChange.mmrBefore}
                mmrAfter={mmrChange.mmrAfter}
                mmrChange={mmrChange.mmrChange}
                oldTier={mmrChange.oldTier}
                newTier={mmrChange.newTier}
                isWinner={isWinner}
              />
            </div>
          )}

          {(gameMode === 'single' || isHost) && !isRanked && (
            <button
              onClick={onPlayAgain}
              className="w-full p-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 border-b-4 border-green-800 font-display text-lg mb-3 active:translate-y-0.5 active:border-b-0 transition-all"
            >
              Play Again <Emoji>🔄</Emoji>
            </button>
          )}

          <button onClick={onLeave} className="text-white/60 hover:text-white font-display text-sm">
            {isRanked ? 'Back to Menu' : 'Main Menu'}
          </button>
        </div>
      </div>
    </div>
  );
});

// ── Settings Screen ──────────────────────────────────────────────────────────
// Feature-flag / A-B test panel accessible from the main menu.
// settings: { comingSoonBadges, cricketAnimation, historyBar }
export const SettingsScreen = memo(function SettingsScreen({ settings, onToggle, onBack }) {
  const sections = [
    {
      title: 'MAIN MENU',
      icon: 'home',
      color: 'text-cyan-400',
      items: [
        {
          key: 'comingSoonBadges',
          label: 'Coming Soon Badges',
          desc: 'Level & Quest badges on the side panel',
          icon: 'military_tech',
        },
      ],
    },
    {
      title: 'GAMEPLAY',
      icon: 'sports_cricket',
      color: 'text-yellow-400',
      items: [
        {
          key: 'cricketAnimation',
          label: 'Cricket Animation',
          desc: 'Ball & bat animation after picking an element',
          icon: 'animation',
        },
        {
          key: 'popupSeparate',
          label: 'Show Score Simultaneously',
          desc: 'Score popup appears during animation (off = animation first, then popup)',
          icon: 'layers',
        },
        {
          key: 'historyBar',
          label: 'History Bar',
          desc: 'Ball-by-ball outcome strip at the top',
          icon: 'history',
        },
      ],
    },
  ];

  return (
    <div
      className="min-h-screen font-body text-white overflow-hidden relative"
      style={{
        background: `repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,0.05) 40px, rgba(255,255,255,0.05) 80px),
          linear-gradient(135deg, #4f46e5 0%, #7c3aed 40%, #a855f7 70%, #c084fc 100%)`
      }}
    >
      <div className="fixed inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 150px rgba(0,0,0,0.5)' }} />

      <div className="min-h-screen flex flex-col p-4 max-w-md mx-auto relative">
        {/* Header */}
        <header className="flex items-center gap-3 mb-6 mt-2">
          <button
            onClick={onBack}
            className="w-12 h-12 rounded-full sphere-blue flex items-center justify-center active:scale-95 transition-transform relative flex-shrink-0"
          >
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 to-transparent pointer-events-none" />
            <MIcon name="arrow_back" className="text-white text-2xl z-10" />
          </button>
          <h1
            className="font-display text-4xl text-white"
            style={{ textShadow: '0 2px 12px rgba(0,0,0,0.6)' }}
          >
            SETTINGS
          </h1>
        </header>

        {/* Sections */}
        <div className="flex flex-col gap-5">
          {sections.map(section => (
            <div key={section.title}>
              <div className="flex items-center gap-2 mb-2 px-1">
                <MIcon name={section.icon} className={`${section.color} text-lg`} />
                <span className={`font-display text-sm ${section.color} tracking-wider`}>{section.title}</span>
              </div>

              <div className="bg-black/40 backdrop-blur-xl rounded-2xl border border-white/15 overflow-hidden">
                {section.items.map((item, i) => (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between px-4 py-3.5 ${i > 0 ? 'border-t border-white/10' : ''}`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                        <MIcon name={item.icon} className="text-white/70 text-xl" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-white">{item.label}</p>
                        <p className="text-xs text-white/50 mt-0.5">{item.desc}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => onToggle(item.key)}
                      className={`relative w-12 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ml-4 border ${
                        settings[item.key]
                          ? 'bg-purple-500 border-purple-400'
                          : 'bg-white/15 border-white/20'
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all duration-200 ${
                          settings[item.key] ? 'left-6' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-white/30 mt-8">
          Settings save automatically · Changes apply immediately
        </p>
      </div>
    </div>
  );
});
