import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import {
  createRoom,
  joinRoom,
  selectElement,
  resetElements,
  updateGameState,
  setPlayerPowerup
} from './firebase';
import { GAME_CONFIG, OVERS_OPTIONS } from './utils/gameLogic';
import { useSinglePlayerGame, useToss } from './hooks/useGameState';
import { useTutorial } from './hooks/useTutorial';
import { useShop } from './hooks/useShop';
import { useAuth } from './hooks/useAuth';
import { useVoiceChat } from './hooks/useVoiceChat';
import { useMultiplayerRoom } from './hooks/useMultiplayerRoom';
import { useMatchmaking } from './hooks/useMatchmaking';
import { useWorldCup } from './hooks/useWorldCup';
import { WORLD_CUP_CONFIG, ROUND_NAMES, getTeamByName } from './utils/worldCupConfig';
import {
  WorldCupMenuScreen,
  TeamSelectionScreen,
  TournamentBracketScreen,
  PreMatchScreen,
  WorldCupResultScreen,
} from './components/WorldCupScreens';
import {
  MenuScreen,
  GameSettingsScreen,
  SettingsScreen,
  TossScreen,
  TossResultScreen,
  MultiTossScreen,
  MultiTossResultScreen,
  PlayingScreen,
  InningsBreakScreen,
  ResultScreen,
} from './components/Screens';
import { RankedModeSelect, QueueScreen, MatchFoundScreen } from './components/RankedComponents';
import { updateRankedStats } from './firebase-ranked';
import { MATCHMAKING_CONFIG } from './utils/mmrCalculation';

// Lazy load modals for better initial bundle size
const TutorialModal = lazy(() => import('./components/TutorialModal'));
const MatrixModal = lazy(() => import('./components/MatrixModal'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const UserProfile = lazy(() => import('./components/UserProfile'));
const Leaderboard = lazy(() => import('./components/Leaderboard'));

// Reusable emoji outline style
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

// Loading fallback
const ModalLoader = () => (
  <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center">
    <div className="text-white text-xl animate-pulse">Loading...</div>
  </div>
);

export default function App() {
  // Navigation state
  const [screen, setScreen] = useState('menu');
  const [gameMode, setGameMode] = useState(null);
  
  // User input state
  const [playerName, setPlayerName] = useState('');
  const [error, setError] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('analyst');
  const [selectedOvers, setSelectedOvers] = useState(5);
  // Modal state
  const [showTutorial, setShowTutorial] = useState(false);
  const [showMatrix, setShowMatrix] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // Auth hook
  const auth = useAuth();

  // Auto-fill player name from Google account
  useEffect(() => {
    if (auth.user?.displayName && !playerName) {
      setPlayerName(auth.user.displayName);
    }
  }, [auth.user?.displayName]);

  // App settings — persisted in localStorage, used for A/B testing features
  const DEFAULT_SETTINGS = {
    comingSoonBadges: true,
    cricketAnimation: true,
    historyBar: true,
    popupSeparate: false,
  };
  const [appSettings, setAppSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('cricket_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch { return DEFAULT_SETTINGS; }
  });
  const toggleSetting = useCallback((key) => {
    setAppSettings(prev => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem('cricket_settings', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  // Multiplayer state
  const [inputRoomCode, setInputRoomCode] = useState('');
  const [selectedElement, setSelectedElement] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [lastOutcome, setLastOutcome] = useState(null);
  const [scoreAnimation, setScoreAnimation] = useState(false);
  const [clashData, setClashData] = useState(null); // { myEl, oppEl, outcome }
  const [showClash, setShowClash] = useState(false);

  // Custom hooks
  const singlePlayer = useSinglePlayerGame();
  const shop = useShop();
  const [showShop, setShowShop] = useState(false);
  const lastPowerupRef = useRef([]); // array — collects all powerups activated before current ball
  const [powerupHistory, setPowerupHistory] = useState([]);
  const [aiPowerupHistory, setAiPowerupHistory] = useState([]);
  const [powerupUsedThisBall, setPowerupUsedThisBall] = useState(false);
  const [multiBlindSpots, setMultiBlindSpots] = useState([]);
  const lastCrossEffectIdRef = useRef(null);
  const shopRef = useRef(shop);
  // const tutorial = useTutorial();
  const tutorial = { step: null, forcedElement: null, advance: () => {}, dismiss: () => {}, jumpTo: () => {}, init: () => {} };
  const toss = useToss();
  const voiceChat = useVoiceChat();
  const multiRoom = useMultiplayerRoom();
  const matchmaking = useMatchmaking();
  const worldCup = useWorldCup();
  const [battingChoice, setBattingChoice] = useState(null);

  // World Cup state
  const [wcPlayerScore, setWcPlayerScore] = useState(null);
  const [wcOpponentScore, setWcOpponentScore] = useState(null);
  const [aiTossChoice, setAiTossChoice] = useState(null);
  const [matchRecorded, setMatchRecorded] = useState(false);
  const [isRankedMode, setIsRankedMode] = useState(false);
  const [mmrChangeData, setMmrChangeData] = useState(null);
  const [showOpponentLeftModal, setShowOpponentLeftModal] = useState(false);

  // Multiplayer history tracking (for history bar / results)
  const multiHistoryRef = useRef({ myPicks: [], oppPicks: [], outcomes: [] });

  // Ref to track voice chat connection state to prevent infinite loops
  const voiceChatStartedRef = useRef(false);

  // Refs to track state for stable callbacks (avoids stale closure in room subscription)
  const showResultRef = useRef(false);
  const isHostRef = useRef(false);
  const roomCodeRef = useRef('');

  // Destructure multiRoom for convenience
  const { room, roomCode, isHost } = multiRoom;

  // Helper to get maxBalls and maxWickets from selectedOvers
  const getMaxBalls = () => {
    const option = OVERS_OPTIONS.find(o => o.overs === selectedOvers);
    return option ? option.balls : 30;
  };

  const getMaxWickets = () => {
    const option = OVERS_OPTIONS.find(o => o.overs === selectedOvers);
    return option ? option.wickets : 5;
  };

  // Handle both players ready (element selected)
  // Uses refs for isHost and roomCode to avoid stale closure in room subscription
  const handleBothReady = useCallback(async (roomData) => {
    // Guard FIRST — before any async work — to prevent double-trigger
    if (showResultRef.current) return;
    showResultRef.current = true;

    const hostEl = roomData.host.element;
    const guestEl = roomData.guest.element;
    const { getOutcome, calculateResult } = await import('./utils/gameLogic');

    const outcome = getOutcome(
      roomData.battingTeam === 'host' ? hostEl : guestEl,
      roomData.battingTeam === 'host' ? guestEl : hostEl
    );
    let { runs, isWicket } = calculateResult(outcome);
    const myRole = isHostRef.current ? 'host' : 'guest';

    // === MULTIPLAYER POWERUP APPLICATION ===
    const crossEffects = [];
    const extraGameUpdates = {};
    {
      const RUN_LADDER = ['W', '0', '1', '2', '4', '6'];
      const batter = roomData.battingTeam;
      const bowler = batter === 'host' ? 'guest' : 'host';
      const batterPowerup = roomData[batter]?.pendingPowerup;
      const bowlerPowerup = roomData[bowler]?.pendingPowerup;

      if (batterPowerup) {
        const { rewardType, rewardValue } = batterPowerup;
        if (rewardType === 'free_hit' && isWicket) { isWicket = false; runs = 0; }
        else if (rewardType === 'double_runs') runs *= 2;
        else if (rewardType === 'triple_runs') runs *= 3;
        else if (rewardType === 'tier_up' && !isWicket) {
          const idx = RUN_LADDER.indexOf(String(runs));
          if (idx !== -1) { const v = RUN_LADDER[Math.min(idx + 1, 5)]; runs = v === 'W' ? 0 : parseInt(v); }
        }
        else if (rewardType === 'boundary_only' && !isWicket && runs < 2) runs = 2;
        else if (rewardType === 'lockout') crossEffects.push({ target: bowler, type: 'lockout', value: rewardValue });
        else if (rewardType === 'exhaust') crossEffects.push({ target: bowler, type: 'exhaust', value: rewardValue });
        else if (rewardType === 'spark_tax') crossEffects.push({ target: bowler, type: 'steal_sparks', value: rewardValue });
      }

      if (bowlerPowerup && !isWicket) {
        const { rewardType, rewardValue } = bowlerPowerup;
        if (rewardType === 'half_runs') runs = Math.floor(runs / 2);
        else if (rewardType === 'run_cap') runs = Math.min(runs, 2);
        else if (rewardType === 'tier_down') {
          const idx = RUN_LADDER.indexOf(String(runs));
          if (idx !== -1) { const v = RUN_LADDER[Math.max(idx - 1, 1)]; runs = v === 'W' ? 0 : parseInt(v); }
        }
        else if (rewardType === 'trap') {
          const batterPicks = batter === myRole ? multiHistoryRef.current.myPicks : multiHistoryRef.current.oppPicks;
          if (batterPicks.length >= 2 && batterPicks.at(-1) === batterPicks.at(-2)) { isWicket = true; runs = 0; }
        }
      }
      if (bowlerPowerup) {
        const { rewardType, rewardValue } = bowlerPowerup;
        if (rewardType === 'lockout') crossEffects.push({ target: batter, type: 'lockout', value: rewardValue });
        else if (rewardType === 'exhaust') crossEffects.push({ target: batter, type: 'exhaust', value: rewardValue });
        else if (rewardType === 'spark_tax') crossEffects.push({ target: batter, type: 'steal_sparks', value: rewardValue });
        else if (rewardType === 'blind_spots') {
          const ELEMENTS = ['Fire', 'Water', 'Air', 'Earth', 'Trick', 'Guard', 'Pace', 'Force', 'Aim', 'Blitz'];
          const shuffled = [...ELEMENTS].sort(() => Math.random() - 0.5);
          crossEffects.push({ target: batter, type: 'blind_spots', elements: shuffled.slice(0, 3) });
        }
      }

      // Both clients earn spark
      shopRef.current.earnSpark();

      // Apply cross effects targeting this client immediately
      crossEffects.forEach(e => {
        if (e.target === myRole) {
          if (e.type === 'lockout') shopRef.current.applyLockout(e.value);
          if (e.type === 'exhaust') shopRef.current.applyExhaust(e.value);
          if (e.type === 'steal_sparks') shopRef.current.stealSparks(e.value);
          if (e.type === 'blind_spots') setMultiBlindSpots(e.elements || []);
        }
      });

      // HOST builds extra updates for opponent effects + game-state powerups
      if (isHostRef.current) {
        const opponentEffects = crossEffects.filter(e => e.target !== myRole);
        [batterPowerup, bowlerPowerup].filter(Boolean).forEach(p => {
          if (p.rewardType === 'bonus_ball') extraGameUpdates.maxBalls = (roomData.maxBalls || 30) + p.rewardValue;
          if (p.rewardType === 'burn_ball') extraGameUpdates.maxBalls = Math.max((roomData.balls || 0) + 2, (roomData.maxBalls || 30) - p.rewardValue);
          if (p.rewardType === 'extra_life') extraGameUpdates.maxWickets = (roomData.maxWickets || 5) + p.rewardValue;
        });
        if (opponentEffects.length > 0) {
          extraGameUpdates.pendingCrossEffects = { id: Date.now(), effects: opponentEffects };
        }
      }
    }
    setPowerupUsedThisBall(false);

    // Track history for challenges (local per player)
    const myEl = myRole === 'host' ? hostEl : guestEl;
    const oppEl = myRole === 'host' ? guestEl : hostEl;
    const outcomeStr = isWicket ? 'W' : String(runs);
    multiHistoryRef.current.myPicks.push(myEl);
    multiHistoryRef.current.oppPicks.push(oppEl);
    multiHistoryRef.current.outcomes.push(outcomeStr);

    setLastOutcome(outcome);
    // Show cricket animation first, then result popup after 1500ms
    setClashData({ myEl, oppEl, outcome });
    setShowClash(true);
    setTimeout(() => {
      setShowClash(false);
      setShowResult(true);
      setScoreAnimation(true);
    }, 1500);

    const newScore = roomData.score + runs;
    const newWickets = roomData.wickets + (isWicket ? 1 : 0);
    const newBalls = roomData.balls + 1;

    setTimeout(async () => {
      // Use refs to get current values (avoids stale closure)
      const currentIsHost = isHostRef.current;
      const currentRoomCode = roomCodeRef.current;

      if (currentIsHost) {
        const inningsOver = newWickets >= roomData.maxWickets || newBalls >= roomData.maxBalls;
        const targetChased = roomData.currentInnings === 2 && newScore >= roomData.target;

        if (targetChased) {
          await updateGameState(currentRoomCode, {
            score: newScore,
            wickets: newWickets,
            balls: newBalls,
            gameState: 'finished',
            winner: roomData.battingTeam,
            ...extraGameUpdates,
          });
        } else if (inningsOver) {
          if (roomData.currentInnings === 1) {
            await updateGameState(currentRoomCode, {
              firstInningsScore: newScore,
              target: newScore + 1,
              score: 0,
              wickets: 0,
              balls: 0,
              currentInnings: 2,
              battingTeam: roomData.battingTeam === 'host' ? 'guest' : 'host',
              gameState: 'innings_break',
              ...extraGameUpdates,
            });
          } else {
            const winner = newScore >= roomData.target
              ? roomData.battingTeam
              : (roomData.battingTeam === 'host' ? 'guest' : 'host');
            await updateGameState(currentRoomCode, {
              score: newScore,
              wickets: newWickets,
              balls: newBalls,
              gameState: 'finished',
              winner,
              ...extraGameUpdates,
            });
          }
        } else {
          await updateGameState(currentRoomCode, {
            score: newScore,
            wickets: newWickets,
            balls: newBalls,
            ...extraGameUpdates,
          });
        }
        await resetElements(currentRoomCode);
      }

      setSelectedElement(null);
      setShowResult(false);
      setShowClash(false);
      setClashData(null);
      setScoreAnimation(false);
      setMultiBlindSpots([]);
      // showResultRef is reset by handleRoomUpdate when host's resetElements fires (ready→false)
    }, 2500);
  }, []);

  // Keep refs in sync with state (for stable callbacks that avoid stale closures)
  useEffect(() => {
    isHostRef.current = isHost;
    roomCodeRef.current = roomCode;
  }, [isHost, roomCode]);
  useEffect(() => { shopRef.current = shop; }, [shop]);

  // Handle room updates (for checking both ready state)
  // Uses ref instead of state to avoid stale closure in room subscription
  const handleRoomUpdate = useCallback((roomData) => {
    // Process cross effects written by host (opponent-targeting powerup effects)
    const crossData = roomData?.pendingCrossEffects;
    if (crossData?.id && crossData.id !== lastCrossEffectIdRef.current) {
      lastCrossEffectIdRef.current = crossData.id;
      const myRole = isHostRef.current ? 'host' : 'guest';
      (crossData.effects || []).forEach(e => {
        if (e.target === myRole) {
          if (e.type === 'lockout') shopRef.current.applyLockout(e.value);
          if (e.type === 'exhaust') shopRef.current.applyExhaust(e.value);
          if (e.type === 'steal_sparks') shopRef.current.stealSparks(e.value);
          if (e.type === 'blind_spots') setMultiBlindSpots(e.elements || []);
        }
      });
    }

    const hostReady = roomData?.host?.ready;
    const guestReady = roomData?.guest?.ready;
    // Reset guard when host resets elements — prevents guest timeout from unlocking too early
    if (showResultRef.current && (!hostReady || !guestReady)) {
      showResultRef.current = false;
    }
    if (hostReady && guestReady && !showResultRef.current) {
      handleBothReady(roomData);
    }
  }, [handleBothReady]);

  // Handle reconnection failure
  const handleReconnectFail = useCallback(() => {
    console.log('❌ Multiplayer reconnection failed, returning to menu');
    // Don't auto-navigate, let user see the error and decide
  }, []);

  // Sync multiplayer game state with screen
  useEffect(() => {
    if (!room || gameMode !== 'multi') return;

    if (room.gameState === 'lobby' && screen !== 'lobby') {
      setScreen('lobby');
    } else if (room.gameState === 'toss' && screen !== 'multi_toss') {
      toss.reset();
      setScreen('multi_toss');
    } else if (room.gameState === 'toss_result' && screen !== 'multi_toss_result') {
      setScreen('multi_toss_result');
    } else if (room.gameState === 'playing' && screen !== 'playing') {
      multiHistoryRef.current = { myPicks: [], oppPicks: [], outcomes: [] };
      setScreen('playing');
    } else if (room.gameState === 'innings_break') {
      setScreen('innings_break');
    } else if (room.gameState === 'finished') {
      setScreen('result');
    }
  }, [room?.gameState, gameMode, screen]);

  // Detect opponent leaving
  useEffect(() => {
    if (gameMode !== 'multi') return;
    if (multiRoom.opponentLeft) {
      setShowOpponentLeftModal(true);
    }
  }, [multiRoom.opponentLeft, gameMode]);

  // Process combo challenges after each ball (single player / world cup only)
  // Tutorial step 1→2: after ball 1 resolves
  // useEffect(() => {
  //   if (gameMode !== 'single' || tutorial.step !== 1) return;
  //   if (singlePlayer.outcomeHistory.length >= 1) tutorial.advance();
  // }, [singlePlayer.outcomeHistory.length]);

  // Tutorial step 3→4: after ball 2 resolves (step 2→3 is manual "Try for a SIX →")
  // useEffect(() => {
  //   if (gameMode !== 'single' || tutorial.step !== 3) return;
  //   if (singlePlayer.outcomeHistory.length >= 2) tutorial.advance();
  // }, [singlePlayer.outcomeHistory.length]);

  // Tutorial →5: jump to step 5 whenever second innings starts (regardless of current step)
  // useEffect(() => {
  //   if (gameMode !== 'single') return;
  //   if (!tutorial.step || tutorial.step >= 5) return;
  //   if (singlePlayer.state?.currentInnings === 2 && singlePlayer.state?.balls === 0) {
  //     tutorial.jumpTo(5);
  //   }
  // }, [singlePlayer.state?.currentInnings, singlePlayer.state?.balls]);

  // Record match result for authenticated users
  useEffect(() => {
    if (screen !== 'result' || matchRecorded || !auth.isAuthenticated) return;

    const state = gameMode === 'single' ? singlePlayer.state : room;
    if (!state) return;

    const isTied = state.winner === 'tied';
    const isWinner = !isTied && (gameMode === 'single'
      ? state.winner === 'player'
      : (state.winner === 'host' && isHost) || (state.winner === 'guest' && !isHost));

    // Calculate runs scored and wickets taken based on batting in each innings
    const playerBattedFirst = gameMode === 'single'
      ? state.battingTeam === 'player'
      : (state.battingTeam === 'host' && isHost) || (state.battingTeam === 'guest' && !isHost);

    const runsScored = playerBattedFirst ? state.firstInningsScore : state.score;
    const wicketsTaken = playerBattedFirst ? state.wickets : (state.maxWickets - state.wickets);

    auth.recordMatchResult({
      won: isWinner,
      runsScored: runsScored || 0,
      wicketsTaken: Math.max(0, wicketsTaken || 0)
    });

    // Handle ranked MMR update
    if (isRankedMode && room?.isRanked && !room?.mmrCalculated && isHost) {
      const winnerUID = room.winner === 'host' ? room.hostUID : room.guestUID;
      const loserUID = room.winner === 'host' ? room.guestUID : room.hostUID;

      updateRankedStats(winnerUID, loserUID, { roomCode })
        .then((mmrResult) => {
          console.log('MMR updated:', mmrResult);
          // Set MMR change data for display
          setMmrChangeData(mmrResult);
          // Mark MMR as calculated to prevent duplicate updates
          updateGameState(roomCode, { mmrCalculated: true });
          // Refresh user profile to get updated MMR
          auth.refreshProfile();
        })
        .catch((err) => {
          console.error('Failed to update MMR:', err);
        });
    }

    setMatchRecorded(true);
  }, [screen, matchRecorded, auth.isAuthenticated, gameMode, singlePlayer.state, room, isHost, isRankedMode, roomCode]);

  // Voice chat - connect in lobby when both players are present
  // Uses ref to prevent infinite loops from connection state changes
  useEffect(() => {
    if (gameMode !== 'multi' || !roomCode) {
      // Reset ref when not in multiplayer
      voiceChatStartedRef.current = false;
      return;
    }

    // Host: start when guest joins (in lobby)
    // Guest: start immediately after joining
    const shouldConnect = (isHost && room?.guest) || (!isHost && room);

    // Only start if we haven't already started for this room
    if (shouldConnect && !voiceChatStartedRef.current) {
      voiceChatStartedRef.current = true;
      voiceChat.startVoiceChat(roomCode, isHost);
    }
  }, [gameMode, roomCode, isHost, room?.guest]);

  // Separate cleanup effect for voice chat - only runs when leaving multiplayer
  useEffect(() => {
    return () => {
      if (voiceChatStartedRef.current) {
        voiceChatStartedRef.current = false;
        voiceChat.stopVoiceChat();
      }
    };
  }, [roomCode]);

  // Handle ranked match found from queue
  useEffect(() => {
    if (matchmaking.queueStatus === 'matched' && matchmaking.matchData) {
      const { roomCode: matchedRoomCode, isHost: matchedIsHost } = matchmaking.matchData;

      setScreen('match_found');
      setIsRankedMode(true);

      // Brief delay to show match found screen, then join room
      setTimeout(async () => {
        try {
          // For ranked matches, guest is already pre-filled in room during createRankedMatch
          // Both players just need to subscribe to room updates (no joinRoom needed)
          multiRoom.initRoom(matchedRoomCode, auth.profile?.displayName || playerName, matchedIsHost, handleRoomUpdate, handleReconnectFail);
          setGameMode('multi');
          setScreen('playing');
          matchmaking.resetMatchData();
        } catch (err) {
          console.error('Failed to join ranked match:', err);
          setScreen('mode_select');
        }
      }, 2000);
    }
  }, [matchmaking.queueStatus, matchmaking.matchData]);

  // Handlers
  const handleError = useCallback((msg) => {
    setError(msg);
    setTimeout(() => setError(''), 3000);
  }, []);

  const validateName = useCallback(() => {
    if (!playerName.trim()) {
      handleError('Please enter your name');
      return false;
    }
    return true;
  }, [playerName, handleError]);

  const handleSinglePlayerStart = useCallback(() => {
    if (!validateName()) return;
    setError('');
    setGameMode('single');
    setScreen('settings');
  }, [validateName]);

  const handleMultiplayerStart = useCallback(() => {
    if (!validateName()) return;
    setError('');
    setGameMode('multi');
    setScreen('mode_select');
  }, [validateName]);

  // Ranked mode handlers
  const handleRankedSelect = useCallback(() => {
    if (!auth.isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    matchmaking.joinQueue(auth.user, auth.profile);
    setScreen('queue');
  }, [auth.isAuthenticated, auth.user, auth.profile, matchmaking]);

  const handleCancelQueue = useCallback(() => {
    matchmaking.leaveQueue();
    setScreen('mode_select');
  }, [matchmaking]);

  const handleCasualSelect = useCallback(() => {
    setIsRankedMode(false);
    setScreen('casual_select');
  }, []);

  const handleTossFlip = useCallback(() => {
    toss.flipCoin(toss.tossChoice, (result, winner) => {
      // If player loses toss in single player, pre-generate AI choice
      if (winner !== 'player' && gameMode === 'single') {
        const aiBats = Math.random() < 0.5;
        setAiTossChoice(aiBats ? 'bat' : 'bowl');
      }
      setScreen('toss_result');
    });
  }, [toss, gameMode]);

  const handleBattingChoice = useCallback((choice) => {
    setBattingChoice(choice);
    const playerBatsFirst = choice === 'bat';
    const maxBalls = getMaxBalls();
    const maxWickets = getMaxWickets();

    singlePlayer.initGame(playerName, aiDifficulty, playerBatsFirst, maxBalls, maxWickets);
    shop.reset();
    setPowerupHistory([]);
    setAiPowerupHistory([]);
    lastPowerupRef.current = [];
    setPowerupUsedThisBall(false);
    // tutorial.init();
    setScreen('playing');
  }, [playerName, aiDifficulty, singlePlayer, shop, selectedOvers, tutorial]);

  const handleStartAfterAIChoice = useCallback(() => {
    const maxBalls = getMaxBalls();
    const maxWickets = getMaxWickets();
    const playerBatsFirst = aiTossChoice === 'bowl'; // If AI bowls, player bats first
    singlePlayer.initGame(playerName, aiDifficulty, playerBatsFirst, maxBalls, maxWickets);
    shop.reset();
    setPowerupHistory([]);
    setAiPowerupHistory([]);
    lastPowerupRef.current = [];
    setPowerupUsedThisBall(false);
    // tutorial.init();
    setScreen('playing');
  }, [playerName, aiDifficulty, singlePlayer, shop, selectedOvers, aiTossChoice, tutorial]);

  const handleCreateRoom = useCallback(async () => {
    try {
      const maxBalls = getMaxBalls();
      const maxWickets = getMaxWickets();
      const code = await createRoom(playerName, maxBalls, maxWickets);

      // Initialize room subscription with reconnection support
      multiRoom.initRoom(code, playerName, true, handleRoomUpdate, handleReconnectFail);

      setScreen('lobby');
      setError('');
    } catch {
      handleError('Failed to create room');
    }
  }, [playerName, handleError, selectedOvers, multiRoom, handleRoomUpdate, handleReconnectFail]);

  const handleJoinRoom = useCallback(async () => {
    if (!playerName.trim()) {
      handleError('Please enter your name');
      return;
    }
    if (!inputRoomCode.trim()) {
      handleError('Please enter room code');
      return;
    }

    try {
      const code = inputRoomCode.toUpperCase();
      await joinRoom(code, playerName);

      // Initialize room subscription with reconnection support
      multiRoom.initRoom(code, playerName, false, handleRoomUpdate, handleReconnectFail);

      setScreen('lobby');
      setError('');
    } catch (e) {
      handleError(e.message || 'Failed to join room');
    }
  }, [playerName, inputRoomCode, handleError, multiRoom, handleRoomUpdate, handleReconnectFail]);

  // World Cup match end handler - must be defined before handleSelectElement
  const handleWCMatchEnd = useCallback(() => {
    const state = singlePlayer.state;
    const playerWon = state.winner === 'player';
    const playerScore = state.battingTeam === 'player' ? state.firstInningsScore || state.score : state.score;
    const opponentScore = state.battingTeam === 'player' ? state.score : state.firstInningsScore || state.score;

    // Store scores for result screen
    setWcPlayerScore(state.battingTeam === 'player'
      ? (state.currentInnings === 1 ? state.score : state.firstInningsScore)
      : (state.currentInnings === 2 ? state.score : state.target - 1));
    setWcOpponentScore(state.battingTeam !== 'player'
      ? (state.currentInnings === 1 ? state.score : state.firstInningsScore)
      : (state.currentInnings === 2 ? state.score : state.target - 1));

    // Record result in tournament
    worldCup.recordMatchResult(
      playerWon,
      playerWon ? Math.max(playerScore, opponentScore) : Math.min(playerScore, opponentScore),
      playerWon ? Math.min(playerScore, opponentScore) : Math.max(playerScore, opponentScore)
    );

    setScreen('wc_result');
  }, [singlePlayer, worldCup]);

  const handleSelectElement = useCallback(async (elementName) => {
    if (selectedElement || showResult) return;

    if (gameMode === 'single' || gameMode === 'worldcup') {
      // Record all powerups activated this ball + passive banker indicator if active
      const activatedThisBall = lastPowerupRef.current;
      const hasActivatedBanker = activatedThisBall.some(p => p.rewardType === 'banker');
      const passiveBanker = !hasActivatedBanker && shop.getBankerBalls() > 0;
      const historyEntry = activatedThisBall.length
        ? (passiveBanker ? [...activatedThisBall, { id: 'banker_passive', name: 'Banker', icon: '🏦' }] : activatedThisBall.slice())
        : (passiveBanker ? [{ id: 'banker_passive', name: 'Banker', icon: '🏦' }] : null);
      setPowerupHistory(prev => [...prev, historyEntry]);
      lastPowerupRef.current = [];
      setPowerupUsedThisBall(false);

      const difficulty = gameMode === 'worldcup' ? worldCup.getAIDifficulty() : aiDifficulty;
      singlePlayer.playBall(
        elementName,
        difficulty,
        () => {
          setScreen('innings_break');
        },
        () => {
          if (gameMode === 'worldcup') {
            handleWCMatchEnd();
          } else {
            setScreen('result');
          }
        },
        ({ sixSenseTriggered, wicketSenseTriggered, aiEffect, aiPowerupUsed } = {}) => {
          // Earn spark for this ball
          shop.earnSpark();
          // Bonus sparks from sense powerups
          if (sixSenseTriggered) shop.gainSparks(3);
          if (wicketSenseTriggered) shop.gainSparks(3);
          // AI opponent effects targeting player's shop
          if (aiEffect?.type === 'steal_sparks') shop.stealSparks(aiEffect.value);
          if (aiEffect?.type === 'exhaust') shop.applyExhaust(aiEffect.value);
          if (aiEffect?.type === 'lockout') shop.applyLockout(aiEffect.value);
          // Record AI powerup used this ball
          setAiPowerupHistory(prev => [...prev, aiPowerupUsed || null]);
        }
      );
    } else {
      setSelectedElement(elementName);
      await selectElement(roomCode, isHost ? 'host' : 'guest', elementName);
    }
  }, [selectedElement, showResult, gameMode, singlePlayer, shop, aiDifficulty, roomCode, isHost, worldCup, handleWCMatchEnd]);

  // Activate a powerup from inventory slot
  const handleActivatePowerup = useCallback((slotIndex) => {
    const powerup = shop.activate(slotIndex, shop.inventory);
    if (!powerup) return;
    lastPowerupRef.current = [...lastPowerupRef.current, powerup];
    setPowerupUsedThisBall(true);

    // Multiplayer: write activation to Firebase; buff is applied in handleBothReady
    if (gameMode === 'multi') {
      const myRole = isHostRef.current ? 'host' : 'guest';
      setPlayerPowerup(roomCodeRef.current, myRole, powerup);
      // Banker is local-only (spark multiplier for this player)
      if (powerup.rewardType === 'banker') shop.applyBanker(powerup.rewardValue);
      return;
    }

    // Banker — applies to the shop itself
    if (powerup.rewardType === 'banker') {
      shop.applyBanker(powerup.rewardValue);
      return;
    }
    // Lockout / Exhaust — block AI from buying/earning sparks
    if (powerup.rewardType === 'lockout') {
      singlePlayer.applyAIEffect('lockout', powerup.rewardValue);
      return;
    }
    if (powerup.rewardType === 'exhaust') {
      singlePlayer.applyAIEffect('exhaust', powerup.rewardValue);
      return;
    }
    // Spark Tax — in single player, give sparks to self
    if (powerup.rewardType === 'spark_tax') {
      shop.gainSparks(powerup.rewardValue);
      return;
    }
    singlePlayer.applyReward({ type: powerup.rewardType, value: powerup.rewardValue });
  }, [shop, singlePlayer, gameMode]);

  const handleStartGame = useCallback(async () => {
    if (!room?.guest) return;
    await updateGameState(roomCode, { gameState: 'toss' });
  }, [room, roomCode]);

  // Multiplayer toss: host flips coin
  const handleMultiTossFlip = useCallback(async () => {
    if (!isHost || !toss.tossChoice) return;

    await updateGameState(roomCode, {
      'toss/hostChoice': toss.tossChoice,
      'toss/isFlipping': true,
    });

    toss.flipCoin(toss.tossChoice, async (result, winner) => {
      const tossWinner = winner === 'player' ? 'host' : 'guest';
      await updateGameState(roomCode, {
        'toss/result': result,
        'toss/winner': tossWinner,
        'toss/isFlipping': false,
        gameState: 'toss_result',
      });
    });
  }, [isHost, toss, roomCode]);

  // Multiplayer toss: winner chooses bat/bowl
  const handleMultiTossBattingChoice = useCallback(async (choice) => {
    const tossWinner = room?.toss?.winner;
    const battingTeam = choice === 'bat' ? tossWinner : (tossWinner === 'host' ? 'guest' : 'host');

    await updateGameState(roomCode, {
      'toss/battingChoice': choice,
      battingTeam,
      gameState: 'playing',
    });
  }, [room?.toss?.winner, roomCode]);

  const handleContinue = useCallback(async () => {
    if (gameMode === 'single' || gameMode === 'worldcup') {
      singlePlayer.continueGame();
      shop.reset();
      setPowerupHistory([]);
      setAiPowerupHistory([]);
      lastPowerupRef.current = [];
      setPowerupUsedThisBall(false);
      setScreen('playing');
    } else {
      shop.reset();
      setMultiBlindSpots([]);
      lastCrossEffectIdRef.current = null;
      setPowerupUsedThisBall(false);
      await updateGameState(roomCode, { gameState: 'playing' });
    }
  }, [gameMode, singlePlayer, roomCode, shop]);

  const handlePlayAgain = useCallback(async () => {
    setMatchRecorded(false); // Reset for next match
    if (gameMode === 'single') {
      setScreen('toss');
      toss.reset();
      setBattingChoice(null);
      setAiTossChoice(null);
      singlePlayer.resetGame();
    } else {
      // Both host and guest reset local shop state
      shop.reset();
      setMultiBlindSpots([]);
      lastCrossEffectIdRef.current = null;
      setPowerupUsedThisBall(false);
      if (isHost) {
        toss.reset();
        multiHistoryRef.current = { myPicks: [], oppPicks: [], outcomes: [] };
        await updateGameState(roomCode, {
          gameState: 'lobby',
          currentInnings: 1,
          battingTeam: null,
          score: 0,
          wickets: 0,
          balls: 0,
          target: null,
          firstInningsScore: null,
          winner: null,
          'host/element': null,
          'host/ready': false,
          'host/pendingPowerup': null,
          'guest/element': null,
          'guest/ready': false,
          'guest/pendingPowerup': null,
          pendingCrossEffects: null,
          toss: {
            hostChoice: null,
            result: null,
            winner: null,
            battingChoice: null,
            isFlipping: false,
          },
        });
      }
    }
  }, [gameMode, isHost, roomCode, toss, singlePlayer, shop]);

  const handleLeave = useCallback(async () => {
    // Stop voice chat first
    if (gameMode === 'multi') {
      voiceChat.stopVoiceChat();
      // Leave room (handles cleanup and deletion for host)
      await multiRoom.leaveRoom();
    }

    // Leave matchmaking queue if in it
    if (matchmaking.queueStatus === 'searching') {
      matchmaking.leaveQueue();
    }

    // Reset all state
    setGameMode(null);
    setSelectedOvers(5);
    setAiTossChoice(null);
    setMatchRecorded(false);
    setIsRankedMode(false);
    setMmrChangeData(null);
    singlePlayer.resetGame();
    toss.reset();
    setBattingChoice(null);
    setSelectedElement(null);
    setShowResult(false);
    setScreen('menu');
  }, [gameMode, singlePlayer, toss, voiceChat, multiRoom, matchmaking]);

  // World Cup handlers
  const handleWorldCupStart = useCallback(() => {
    setScreen('wc_menu');
  }, []);

  const handleWCNewTournament = useCallback(() => {
    setScreen('wc_team_select');
  }, []);

  const handleWCSelectTeam = useCallback((teamName) => {
    worldCup.initTournament(teamName);
    setScreen('wc_bracket');
  }, [worldCup]);

  const handleWCPlayMatch = useCallback(() => {
    setScreen('wc_prematch');
  }, []);

  const handleWCStartMatch = useCallback(() => {
    const currentMatch = worldCup.getCurrentMatch();
    if (!currentMatch) return;

    // Initialize single player game with World Cup settings
    const playerBatsFirst = Math.random() < 0.5; // Random toss result
    singlePlayer.initGame(
      currentMatch.playerTeam,
      currentMatch.difficulty,
      playerBatsFirst,
      WORLD_CUP_CONFIG.balls,
      WORLD_CUP_CONFIG.wickets
    );
    setGameMode('worldcup');
    setScreen('playing');
  }, [worldCup, singlePlayer]);

  const handleWCResultContinue = useCallback(() => {
    singlePlayer.resetGame();
    setGameMode(null);

    if (worldCup.tournament?.status === 'completed') {
      // Tournament won!
      worldCup.clearTournament();
      setScreen('menu');
    } else if (worldCup.tournament?.status === 'eliminated') {
      // Player eliminated
      worldCup.clearTournament();
      setScreen('menu');
    } else {
      // Continue to bracket
      setScreen('wc_bracket');
    }
  }, [singlePlayer, worldCup]);

  const handleWCAbandon = useCallback(() => {
    worldCup.abandonTournament();
    singlePlayer.resetGame();
    setGameMode(null);
    setScreen('menu');
  }, [worldCup, singlePlayer]);

  // Compute derived state for playing screen
  const getPlayingState = useCallback(() => {
    const isSingleOrWorldCup = gameMode === 'single' || gameMode === 'worldcup';
    const state = isSingleOrWorldCup ? singlePlayer.state : room;
    if (!state) return null;

    const isBatting = isSingleOrWorldCup
      ? state.battingTeam === 'player'
      : (state.battingTeam === 'host' && isHost) || (state.battingTeam === 'guest' && !isHost);

    const myElement = isSingleOrWorldCup
      ? singlePlayer.selectedElement
      : (isHost ? state.host?.element : state.guest?.element);

    const oppElement = isSingleOrWorldCup
      ? singlePlayer.aiElement
      : (isHost ? state.guest?.element : state.host?.element);

    const oppReady = isSingleOrWorldCup
      ? !!singlePlayer.aiElement
      : (isHost ? state.guest?.ready : state.host?.ready);

    const oppName = isSingleOrWorldCup
      ? state.aiName
      : (isHost ? state.guest?.name : state.host?.name);

    return { state, isBatting, myElement, oppElement, oppReady, oppName };
  }, [gameMode, singlePlayer, room, isHost]);

  // Render screens
  return (
    <>
      {/* Lazy-loaded modals */}
      <Suspense fallback={<ModalLoader />}>
        {showTutorial && <TutorialModal onClose={() => setShowTutorial(false)} />}
        {showMatrix && <MatrixModal onClose={() => setShowMatrix(false)} />}
        {showAuthModal && (
          <AuthModal
            onClose={() => setShowAuthModal(false)}
            onLogin={auth.login}
            loading={auth.loading}
            error={auth.error}
          />
        )}
        {showProfileModal && auth.user && (
          <UserProfile
            user={auth.user}
            profile={auth.profile}
            onClose={() => setShowProfileModal(false)}
            onLogout={auth.logout}
            onUpdateName={auth.updateDisplayName}
          />
        )}
        {showLeaderboard && (
          <Leaderboard
            onClose={() => setShowLeaderboard(false)}
            currentUserId={auth.user?.uid}
          />
        )}
      </Suspense>

      {/* Opponent Left Modal */}
      {showOpponentLeftModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-red-900 to-rose-900 rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
            <div className="text-6xl mb-4"><Emoji>👋</Emoji></div>
            <h2 className="text-2xl font-bold mb-2 text-red-300">Opponent Left</h2>
            <p className="text-white/70 mb-6">Your opponent has left the game.</p>
            <button
              onClick={() => {
                setShowOpponentLeftModal(false);
                handleLeave();
              }}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 font-bold text-lg hover:scale-105 transition-all"
            >
              Back to Menu
            </button>
          </div>
        </div>
      )}

      {screen === 'menu' && (
        <MenuScreen
          playerName={playerName}
          setPlayerName={setPlayerName}
          error={error}
          onSinglePlayer={handleSinglePlayerStart}
          onMultiplayer={handleMultiplayerStart}
          onWorldCup={handleWorldCupStart}
          onTutorial={() => setShowTutorial(true)}
          onMatrix={() => setShowMatrix(true)}
          onSettings={() => setScreen('app_settings')}
          showComingSoonBadges={appSettings.comingSoonBadges}
          user={auth.user}
          profile={auth.profile}
          onLogin={() => setShowAuthModal(true)}
          onLogout={auth.logout}
          onProfile={() => setShowProfileModal(true)}
          onLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {/* App Settings Screen */}
      {screen === 'app_settings' && (
        <SettingsScreen
          settings={appSettings}
          onToggle={toggleSetting}
          onBack={() => setScreen('menu')}
        />
      )}

      {/* World Cup Screens */}
      {screen === 'wc_menu' && (
        <WorldCupMenuScreen
          hasSavedTournament={worldCup.hasSavedTournament()}
          onNewTournament={handleWCNewTournament}
          onResumeTournament={() => setScreen('wc_bracket')}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'wc_team_select' && (
        <TeamSelectionScreen
          onSelectTeam={handleWCSelectTeam}
          onBack={() => setScreen('wc_menu')}
        />
      )}

      {screen === 'wc_bracket' && worldCup.tournament && (
        <TournamentBracketScreen
          tournament={worldCup.tournament}
          currentMatch={worldCup.getCurrentMatch()}
          onPlayMatch={handleWCPlayMatch}
          onAbandon={handleWCAbandon}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'wc_prematch' && worldCup.tournament && (() => {
        const currentMatch = worldCup.getCurrentMatch();
        const playerTeamData = getTeamByName(worldCup.tournament.playerTeam);
        return currentMatch ? (
          <PreMatchScreen
            currentMatch={currentMatch}
            playerTeamData={playerTeamData}
            onStart={handleWCStartMatch}
            onBack={() => setScreen('wc_bracket')}
          />
        ) : null;
      })()}

      {screen === 'wc_result' && worldCup.tournament && (() => {
        const currentMatch = worldCup.getCurrentMatch();
        const prevMatch = worldCup.tournament.bracket[worldCup.tournament.currentRound];
        const playerTeam = worldCup.tournament.playerTeam;

        // Find the match that was just played
        let playedMatch;
        if (worldCup.tournament.currentRound === 'final') {
          playedMatch = worldCup.tournament.bracket.final;
        } else if (worldCup.tournament.status === 'eliminated') {
          // Find the match where player lost
          const rounds = ['quarterFinals', 'semiFinals', 'final'];
          for (const round of rounds) {
            const matches = round === 'final'
              ? [worldCup.tournament.bracket.final]
              : worldCup.tournament.bracket[round];
            const found = matches.find(m =>
              m.winner && (m.team1 === playerTeam || m.team2 === playerTeam) && m.winner !== playerTeam
            );
            if (found) {
              playedMatch = found;
              break;
            }
          }
        } else {
          // Player won, find latest completed match
          const prevRoundIndex = ['quarterFinals', 'semiFinals', 'final'].indexOf(worldCup.tournament.currentRound) - 1;
          if (prevRoundIndex >= 0) {
            const prevRoundName = ['quarterFinals', 'semiFinals', 'final'][prevRoundIndex];
            const matches = prevRoundName === 'final'
              ? [worldCup.tournament.bracket.final]
              : worldCup.tournament.bracket[prevRoundName];
            playedMatch = matches.find(m => m.team1 === playerTeam || m.team2 === playerTeam);
          }
        }

        const playerWon = playedMatch?.winner === playerTeam;
        const opponent = playedMatch?.team1 === playerTeam ? playedMatch?.team2 : playedMatch?.team1;

        return (
          <WorldCupResultScreen
            playerWon={playerWon}
            playerTeam={playerTeam}
            opponent={opponent}
            playerScore={wcPlayerScore || playedMatch?.score1 || 0}
            opponentScore={wcOpponentScore || playedMatch?.score2 || 0}
            roundName={ROUND_NAMES[worldCup.tournament.currentRound] || 'Match'}
            isEliminated={worldCup.tournament.status === 'eliminated'}
            isTournamentWon={worldCup.tournament.status === 'completed'}
            onContinue={handleWCResultContinue}
          />
        );
      })()}

      {screen === 'settings' && (
        <GameSettingsScreen
          aiDifficulty={aiDifficulty}
          setAiDifficulty={setAiDifficulty}
          selectedOvers={selectedOvers}
          setSelectedOvers={setSelectedOvers}
          onContinue={() => {
            if (gameMode === 'multi') {
              handleCreateRoom();
            } else {
              setScreen('toss');
            }
          }}
          onBack={() => setScreen(gameMode === 'single' ? 'menu' : 'casual_select')}
          showDifficulty={gameMode === 'single'}
          continueLabel={gameMode === 'multi' ? 'Create Room 🎮' : undefined}

        />
      )}

      {screen === 'mode_select' && (
        <RankedModeSelect
          onRanked={handleRankedSelect}
          onCasual={handleCasualSelect}
          onBack={() => setScreen('menu')}
          isAuthenticated={auth.isAuthenticated}
          userMMR={auth.profile?.ranked?.mmr}
          userTier={auth.profile?.ranked?.tier}
          rankedGames={auth.profile?.ranked?.rankedMatchesPlayed || 0}
        />
      )}

      {screen === 'casual_select' && (
        <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
          <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
            <div className="text-5xl mb-4"><Emoji>🎮</Emoji></div>
            <h2 className="text-2xl font-bold mb-6 text-cyan-400">Play with Friends</h2>
            <button
              onClick={() => setScreen('settings')}
              className="w-full p-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 font-bold text-lg mb-4 hover:scale-105 hover:shadow-xl transition-all border border-white/30"
            >
              <Emoji>🎮</Emoji> Create Room
            </button>
            <button
              onClick={() => setScreen('join')}
              className="w-full p-5 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 font-bold text-lg mb-6 hover:scale-105 hover:shadow-xl transition-all border border-white/30"
            >
              <Emoji>🚪</Emoji> Join Room
            </button>
            <button onClick={() => setScreen('mode_select')} className="text-white/60 hover:text-white">← Back</button>
          </div>
        </div>
      )}

      {screen === 'queue' && (
        <QueueScreen
          queueTime={matchmaking.queueTime}
          currentSearchRange={matchmaking.currentSearchRange}
          userMMR={auth.profile?.ranked?.mmr || 1000}
          userTier={auth.profile?.ranked?.tier || 'bronze'}
          maxRange={MATCHMAKING_CONFIG.MAX_SEARCH_RANGE}
          onCancel={handleCancelQueue}
        />
      )}

      {screen === 'match_found' && (
        <MatchFoundScreen />
      )}

      {screen === 'toss' && (
        <TossScreen
          tossChoice={toss.tossChoice}
          setTossChoice={toss.setTossChoice}
          isFlipping={toss.isFlipping}
          onFlip={handleTossFlip}
          onBack={() => setScreen('settings')}

        />
      )}

      {screen === 'toss_result' && (
        <TossResultScreen
          tossResult={toss.tossResult}
          tossWinner={toss.tossWinner}
          aiChoice={aiTossChoice}
          gameMode={gameMode}
          onBatFirst={() => handleBattingChoice('bat')}
          onBowlFirst={() => handleBattingChoice('bowl')}
          onStartGame={handleStartAfterAIChoice}
          onContinue={() => handleBattingChoice('bowl')}

        />
      )}

      {screen === 'multi_toss' && (
        <MultiTossScreen
          isHost={isHost}
          tossChoice={toss.tossChoice}
          setTossChoice={toss.setTossChoice}
          isFlipping={room?.toss?.isFlipping || toss.isFlipping}
          onFlip={handleMultiTossFlip}
          hostName={room?.host?.name || playerName}
          guestName={room?.guest?.name || 'Opponent'}

        />
      )}

      {screen === 'multi_toss_result' && (
        <MultiTossResultScreen
          isHost={isHost}
          tossResult={room?.toss?.result}
          tossWinner={room?.toss?.winner}
          hostName={room?.host?.name || playerName}
          guestName={room?.guest?.name || 'Opponent'}
          onBatFirst={() => handleMultiTossBattingChoice('bat')}
          onBowlFirst={() => handleMultiTossBattingChoice('bowl')}

        />
      )}

      {screen === 'join' && (
        <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
          <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
            <div className="text-5xl mb-4"><Emoji>🚪</Emoji></div>
            <h2 className="text-2xl font-bold mb-6 text-cyan-400">Join Room</h2>
            <input
              type="text"
              placeholder="Enter Room Code"
              value={inputRoomCode}
              onChange={(e) => setInputRoomCode(e.target.value.toUpperCase())}
              className="w-full p-4 rounded-2xl bg-white/10 text-white mb-6 outline-none text-center text-3xl tracking-[0.3em] font-bold border border-white/30 uppercase"
              maxLength={4}
            />
            {error && (
              <div className="text-red-400 text-sm mb-4 bg-red-500/20 p-3 rounded-xl border border-red-500/40">
                <Emoji>⚠️</Emoji> {error}
              </div>
            )}
            <button
              onClick={handleJoinRoom}
              className="w-full p-5 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 font-bold mb-4 hover:scale-105 transition-all"
            >
              Join Room
            </button>
            <button onClick={() => setScreen('mode_select')} className="text-white/60 hover:text-white">← Back</button>
          </div>
        </div>
      )}

      {screen === 'lobby' && (
        <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-green-800 to-teal-900 p-4 text-white flex flex-col items-center justify-center">
          <div className="bg-black/50 backdrop-blur-xl rounded-3xl p-8 max-w-sm w-full text-center border border-white/20 shadow-2xl">
            <div className="text-5xl mb-4"><Emoji>🎮</Emoji></div>
            <h2 className="text-2xl font-bold mb-4 text-green-400">{isHost ? 'Room Created!' : 'Joined Room!'}</h2>
            <p className="text-white/60 mb-2">{isHost ? 'Share this code:' : 'Room Code:'}</p>
            <div className="text-5xl font-black tracking-[0.2em] mb-4 text-yellow-400 bg-black/30 p-4 rounded-2xl border border-yellow-500/30 animate-pulse">
              {roomCode}
            </div>
            <div className="bg-yellow-500/20 rounded-xl px-4 py-2 mb-4 border border-yellow-500/30">
              <span className="text-yellow-400 font-bold">{room?.maxBalls ? Math.ceil(room.maxBalls / 6) : selectedOvers} {(room?.maxBalls ? Math.ceil(room.maxBalls / 6) : selectedOvers) === 1 ? 'Over' : 'Overs'} Match</span>
            </div>
            <div className="bg-white/10 rounded-2xl p-4 mb-4 border border-white/20">
              <p className="text-sm text-white/60 mb-3">Players:</p>
              <p className="font-bold text-lg"><Emoji>👤</Emoji> {room?.host?.name || playerName} <span className="text-green-400">(Host)</span></p>
              {room?.guest ? (
                <p className="font-bold text-lg text-green-400"><Emoji>👤</Emoji> {room.guest.name} ✓</p>
              ) : (
                <p className="text-white/50"><Emoji>⏳</Emoji> Waiting for opponent...</p>
              )}
            </div>

            {/* Connection Status */}
            {!multiRoom.isConnected && (
              <div className="flex items-center justify-between bg-red-500/20 rounded-xl px-4 py-3 mb-4 border border-red-500/30 animate-pulse">
                <div className="flex items-center gap-2">
                  <span className="text-red-300 text-sm"><Emoji>📡</Emoji></span>
                  <span className="text-red-400 text-sm">
                    {multiRoom.connectionError || 'Connection lost...'}
                  </span>
                </div>
                {!multiRoom.isReconnecting && (
                  <button
                    onClick={multiRoom.reconnect}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold bg-red-500/30 text-red-300 hover:bg-red-500/50 transition-all"
                  >
                    Reconnect
                  </button>
                )}
              </div>
            )}

            {/* Voice Chat Status */}
            {room?.guest && (
              <div className="flex items-center justify-between bg-blue-500/20 rounded-xl px-4 py-3 mb-4 border border-blue-500/30">
                <div className="flex items-center gap-2">
                  <span className="text-blue-300 text-sm"><Emoji>📞</Emoji> Voice:</span>
                  {voiceChat.isConnecting && (
                    <span className="text-yellow-400 text-sm animate-pulse">Connecting...</span>
                  )}
                  {voiceChat.isReconnecting && (
                    <span className="text-yellow-400 text-sm animate-pulse">Reconnecting...</span>
                  )}
                  {voiceChat.isConnected && !voiceChat.isReconnecting && (
                    <span className="text-green-400 text-sm flex items-center gap-1">
                      Connected <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                    </span>
                  )}
                  {voiceChat.error && !voiceChat.isConnecting && !voiceChat.isReconnecting && (
                    <span className="text-red-400 text-xs">{voiceChat.error}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {voiceChat.error && !voiceChat.isReconnecting && (
                    <button
                      onClick={voiceChat.reconnect}
                      className="px-2 py-1 rounded-lg text-xs font-bold bg-yellow-500/30 text-yellow-300 hover:bg-yellow-500/50 transition-all"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    onClick={voiceChat.toggleMute}
                    disabled={!voiceChat.isConnected}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                      voiceChat.isConnected
                        ? voiceChat.isMuted
                          ? 'bg-red-500/30 text-red-300 hover:bg-red-500/50'
                          : 'bg-green-500/30 text-green-300 hover:bg-green-500/50'
                        : 'bg-gray-500/30 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {voiceChat.isMuted ? <><Emoji>🔇</Emoji> Unmute</> : <><Emoji>🎤</Emoji> Mute</>}
                  </button>
                </div>
              </div>
            )}

            {room?.guest && isHost && (
              <button
                onClick={handleStartGame}
                className="w-full p-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 font-bold text-lg mb-4 hover:scale-105 transition-all animate-pulse"
              >
                Start Toss <Emoji>🪙</Emoji>
              </button>
            )}
            {room?.guest && !isHost && (
              <p className="text-white/60 animate-pulse mb-4"><Emoji>⏳</Emoji> Waiting for host to start the toss...</p>
            )}
            <button onClick={handleLeave} className="text-red-400 hover:text-red-300">{isHost ? 'Cancel Room' : 'Leave Room'}</button>
          </div>
        </div>
      )}

      {screen === 'playing' && (() => {
        const playingData = getPlayingState();
        if (!playingData) return null;

        // For result display, use the stored last elements
        const isSingleOrWC = gameMode === 'single' || gameMode === 'worldcup';
        const playerElementForResult = isSingleOrWC ? singlePlayer.lastPlayerElement : selectedElement;
        const aiElementForResult = isSingleOrWC ? singlePlayer.lastAiElement : playingData.oppElement;

        return (
          <PlayingScreen
            state={playingData.state}
            gameMode={gameMode}
            roomCode={roomCode}
            isHost={isHost}
            isBatting={playingData.isBatting}
            selectedElement={playerElementForResult}
            oppElement={aiElementForResult}
            oppReady={playingData.oppReady}
            oppName={playingData.oppName}
            lastOutcome={isSingleOrWC ? singlePlayer.lastOutcome : lastOutcome}
            showResult={isSingleOrWC ? singlePlayer.showResult : showResult}
            showBallAnimation={isSingleOrWC ? singlePlayer.isProcessing && !singlePlayer.aiElement : false}
            scoreAnimation={isSingleOrWC ? singlePlayer.showResult : scoreAnimation}
            canSelect={isSingleOrWC ? singlePlayer.canSelect : !selectedElement}
            onSelectElement={handleSelectElement}
            onShowMatrix={() => setShowMatrix(true)}
            onLeave={handleLeave}
            playerHistory={isSingleOrWC ? singlePlayer.playerHistory : multiHistoryRef.current.myPicks}
            aiHistory={isSingleOrWC ? singlePlayer.aiHistory : multiHistoryRef.current.oppPicks}
            outcomeHistory={appSettings.historyBar ? (isSingleOrWC ? singlePlayer.outcomeHistory : multiHistoryRef.current.outcomes) : []}
            rewardToast={isSingleOrWC ? singlePlayer.rewardToast : null}
            activeBuffs={isSingleOrWC ? singlePlayer.activeBuffs : null}
            // Voice chat props
            voiceChat={gameMode === 'multi' ? {
              isMuted: voiceChat.isMuted,
              isConnected: voiceChat.isConnected,
              isReconnecting: voiceChat.isReconnecting,
              opponentSpeaking: voiceChat.opponentSpeaking,
              toggleMute: voiceChat.toggleMute,
              reconnect: voiceChat.reconnect,
              error: voiceChat.error,
            } : null}
            // Multiplayer connection status
            connectionStatus={gameMode === 'multi' ? {
              isConnected: multiRoom.isConnected,
              isReconnecting: multiRoom.isReconnecting,
              error: multiRoom.connectionError,
              reconnect: multiRoom.reconnect,
            } : null}
            showClash={appSettings.cricketAnimation && (isSingleOrWC ? singlePlayer.showCricketAnim : showClash)}
            clashData={isSingleOrWC ? { outcome: singlePlayer.lastOutcome, rawOutcome: singlePlayer.rawOutcome } : clashData}
            popupSeparate={appSettings.popupSeparate}
            tutorialStep={null}
            tutorialForcedElement={null}
            onTutorialNext={() => {}}
            onTutorialDismiss={() => {}}
            sparks={shop.sparks}
            inventory={shop.inventory}
            onBuy={(p) => shop.buy(p, shop.sparks, shop.inventory)}
            onActivate={handleActivatePowerup}
            showShop={showShop}
            onOpenShop={() => setShowShop(true)}
            onCloseShop={() => setShowShop(false)}
            lockoutBalls={shop.lockoutBalls}
            bankerBalls={shop.bankerBalls}
            disabledElements={isSingleOrWC ? singlePlayer.blindSpots : multiBlindSpots}
            powerupHistory={isSingleOrWC ? powerupHistory : []}
            aiPowerupHistory={isSingleOrWC ? aiPowerupHistory : []}
            playerIsBatting={isSingleOrWC
              ? singlePlayer.state?.battingTeam === 'player'
              : isHost ? room?.battingTeam === 'host' : room?.battingTeam === 'guest'}
            aiSparks={isSingleOrWC ? singlePlayer.aiSparks : 0}
            aiInventory={isSingleOrWC ? singlePlayer.aiInventory : null}
            powerupUsedThisBall={powerupUsedThisBall}
          />
        );
      })()}

      {screen === 'innings_break' && (() => {
        const isSingleOrWC = gameMode === 'single' || gameMode === 'worldcup';
        const state = isSingleOrWC ? singlePlayer.state : room;
        const isBatting = isSingleOrWC
          ? state?.battingTeam === 'player'
          : (state?.battingTeam === 'host' && isHost) || (state?.battingTeam === 'guest' && !isHost);
        
        const innOutcomes = isSingleOrWC ? singlePlayer.outcomeHistory : multiHistoryRef.current.outcomes;
        const innPlayerH = isSingleOrWC ? singlePlayer.playerHistory : multiHistoryRef.current.myPicks;

        return (
          <InningsBreakScreen
            state={state}
            isBatting={isBatting}
            gameMode={gameMode}
            isHost={isHost}
            onContinue={handleContinue}
            outcomeHistory={innOutcomes}
            playerHistory={innPlayerH}
          />
        );
      })()}

      {screen === 'result' && (() => {
        const isSingleOrWC = gameMode === 'single' || gameMode === 'worldcup';
        const state = isSingleOrWC ? singlePlayer.state : room;
        const isTied = state?.winner === 'tied';
        const isWinner = !isTied && (isSingleOrWC
          ? state?.winner === 'player'
          : (state?.winner === 'host' && isHost) || (state?.winner === 'guest' && !isHost));
        const winnerName = isTied
          ? null
          : isSingleOrWC
            ? (state?.winner === 'player' ? state?.playerName : state?.aiName)
            : (state?.winner === 'host' ? state?.host?.name : state?.guest?.name);

        // Get player's MMR change data
        const playerMMRData = mmrChangeData
          ? (isWinner ? mmrChangeData.winner : mmrChangeData.loser)
          : null;

        const resOutcomes = isSingleOrWC ? singlePlayer.outcomeHistory : multiHistoryRef.current.outcomes;
        const resPlayerH = isSingleOrWC ? singlePlayer.playerHistory : multiHistoryRef.current.myPicks;

        return (
          <ResultScreen
            state={state}
            isWinner={isWinner}
            isTied={isTied}
            winnerName={winnerName}
            gameMode={gameMode}
            isHost={isHost}
            onPlayAgain={handlePlayAgain}
            onLeave={handleLeave}
            isRanked={isRankedMode && room?.isRanked}
            mmrChange={playerMMRData}
            outcomeHistory={resOutcomes}
            playerHistory={resPlayerH}
          />
        );
      })()}
    </>
  );
}
