import { useState, useCallback, useRef, useEffect } from 'react';
import { GAME_CONFIG, getOutcome, calculateResult, isInningsOver, isTargetChased } from '../utils/gameLogic';
import { getSmartAIMove, AI_STRATEGIES } from '../utils/aiStrategies';
import { ELEMENT_NAMES, getPowerupsForRole } from '../utils/powerups';

// Run outcome ladder for tier up/down: W < 0 < 1 < 2 < 4 < 6
const RUN_LADDER = ['W', '0', '1', '2', '4', '6'];

// AI shop helper — returns a powerup to buy or null
// difficulty is the aiStrategy string key: 'analyst' | 'tactician' | 'predator'
const getAIPowerup = (difficulty, aiIsBatting, aiSparks, state, playerHistory) => {
  const role = aiIsBatting ? 'batting' : 'bowling';
  const pool = getPowerupsForRole(role);
  const affordable = pool.filter(p => p.cost <= aiSparks);
  if (affordable.length === 0) return null;

  const ballsLeft = state.maxBalls - state.balls;
  const lastTwo = playerHistory.slice(-2);
  const playerRepeating = lastTwo.length === 2 && lastTwo[0] === lastTwo[1];

  // Easy (analyst): 20% chance per ball, random common/rare pick
  if (difficulty === 'analyst') {
    if (Math.random() > 0.20) return null;
    const simpleOnes = affordable.filter(p => p.rarity === 'common' || p.rarity === 'rare');
    const picks = simpleOnes.length > 0 ? simpleOnes : affordable;
    return picks[Math.floor(Math.random() * picks.length)];
  }

  // Medium (tactician): 50% base chance, situational priorities with random fallback
  if (difficulty === 'tactician') {
    if (Math.random() > 0.50) return null;
    if (aiIsBatting) {
      // Protect last wicket
      if (state.wickets >= state.maxWickets - 1) {
        const guard = affordable.find(p => p.id === 'bat_wicketGuard');
        if (guard) return guard;
      }
      // Chase situation — need more runs
      if (state.target && (state.target - state.score) > ballsLeft * 2) {
        const boost = affordable.find(p => p.id === 'bat_doubleUp') ||
                      affordable.find(p => p.id === 'bat_tierUp');
        if (boost) return boost;
      }
      // General: prefer attacking buffs, then random
      const pref = affordable.find(p => p.id === 'bat_doubleUp') ||
                   affordable.find(p => p.id === 'bat_banker') ||
                   affordable.find(p => p.id === 'bat_boundaryOnly');
      return pref || affordable[Math.floor(Math.random() * affordable.length)];
    } else {
      // Trap player repeating picks
      if (playerRepeating) {
        const trap = affordable.find(p => p.id === 'bowl_trapBall');
        if (trap) return trap;
      }
      // Cap runs when batsman scoring well
      if (state.score > 8) {
        const debuff = affordable.find(p => p.id === 'bowl_halfRuns') ||
                       affordable.find(p => p.id === 'bowl_ropeGuard');
        if (debuff) return debuff;
      }
      // End-over pressure
      if (ballsLeft <= 4) {
        const pressure = affordable.find(p => p.id === 'bowl_tierDown') ||
                         affordable.find(p => p.id === 'bowl_trapBall');
        if (pressure) return pressure;
      }
      // General: prefer debuffs, then random
      const pref = affordable.find(p => p.id === 'bowl_halfRuns') ||
                   affordable.find(p => p.id === 'bowl_banker') ||
                   affordable.find(p => p.id === 'bowl_trapBall');
      return pref || affordable[Math.floor(Math.random() * affordable.length)];
    }
  }

  // Hard (predator): 65% base chance, strategic and aggressive
  if (difficulty === 'predator') {
    if (Math.random() > 0.65) return null;
    if (aiIsBatting) {
      const runsNeeded = state.target ? state.target - state.score : null;
      // Desperate last-over chase
      if (runsNeeded && runsNeeded > 0 && ballsLeft <= 3) {
        const pick = affordable.find(p => p.id === 'bat_tripleThreat') ||
                     affordable.find(p => p.id === 'bat_doubleUp') ||
                     affordable.find(p => p.id === 'bat_tierUp');
        if (pick) return pick;
      }
      // Last wicket — grab protection first
      if (state.wickets >= state.maxWickets - 1) {
        const guard = affordable.find(p => p.id === 'bat_extraLife') ||
                      affordable.find(p => p.id === 'bat_wicketGuard');
        if (guard) return guard;
      }
      // Deny player economy with lockout/exhaust, then attack
      const pref = affordable.find(p => p.id === 'bat_lockout') ||
                   affordable.find(p => p.id === 'bat_exhaust') ||
                   affordable.find(p => p.id === 'bat_tripleThreat') ||
                   affordable.find(p => p.id === 'bat_doubleUp') ||
                   affordable.find(p => p.id === 'bat_tierUp') ||
                   affordable.find(p => p.id === 'bat_banker');
      return pref || affordable[Math.floor(Math.random() * affordable.length)];
    } else {
      // Trap first if player is repeating
      if (playerRepeating) {
        const trap = affordable.find(p => p.id === 'bowl_trapBall');
        if (trap) return trap;
      }
      // Endgame shutdown — deny everything
      if (ballsLeft <= 3) {
        const shutdown = affordable.find(p => p.id === 'bowl_blindSpots') ||
                         affordable.find(p => p.id === 'bowl_burnBall') ||
                         affordable.find(p => p.id === 'bowl_tierDown');
        if (shutdown) return shutdown;
      }
      // Drain player economy
      if (state.score > 6) {
        const drain = affordable.find(p => p.id === 'bowl_exhaust') ||
                      affordable.find(p => p.id === 'bowl_lockout') ||
                      affordable.find(p => p.id === 'bowl_sparkTax');
        if (drain) return drain;
      }
      const pref = affordable.find(p => p.id === 'bowl_blindSpots') ||
                   affordable.find(p => p.id === 'bowl_tierDown') ||
                   affordable.find(p => p.id === 'bowl_halfRuns') ||
                   affordable.find(p => p.id === 'bowl_trapBall');
      return pref || affordable[Math.floor(Math.random() * affordable.length)];
    }
  }

  return null;
};

// Initial game state factory
const createInitialState = (playerName, aiName, battingTeam, maxBalls = GAME_CONFIG.maxBalls, maxWickets = GAME_CONFIG.maxWickets) => ({
  playerName,
  aiName,
  gameState: 'playing',
  currentInnings: 1,
  battingTeam,
  score: 0,
  wickets: 0,
  balls: 0,
  target: null,
  maxWickets,
  maxBalls,
  origMaxBalls: maxBalls,
  origMaxWickets: maxWickets,
  firstInningsScore: null,
  winner: null,
});

export const useSinglePlayerGame = () => {
  const [state, setState] = useState(null);
  const [selectedElement, setSelectedElement] = useState(null);
  const [aiElement, setAiElement] = useState(null);
  const [lastOutcome, setLastOutcome] = useState(null);
  const [rawOutcome, setRawOutcome] = useState(null); // pre-buff outcome for animation trajectory
  const [lastPlayerElement, setLastPlayerElement] = useState(null); // Track for result display
  const [lastAiElement, setLastAiElement] = useState(null); // Track for result display
  const [showResult, setShowResult] = useState(false);
  const [showCricketAnim, setShowCricketAnim] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [canSelect, setCanSelect] = useState(true); // New: controls when player can select
  const playerHistoryRef = useRef([]);
  const aiHistoryRef = useRef([]);
  const [playerHistory, setPlayerHistory] = useState([]);
  const [aiHistory, setAiHistory] = useState([]);
  const outcomeHistoryRef = useRef([]);
  const [outcomeHistory, setOutcomeHistory] = useState([]);
  const defaultBuffs = {
    freeHitBalls: 0, doubleRuns: false, tripleRuns: false, dotShield: false,
    trap: 0, halfRuns: 0, runCap: 0, doubleWicket: false,
    // New shop buffs
    boundaryOnly: 0, tierUp: 0, tierDown: 0,
    blindSpots: [], sixSense: 0, wicketSense: 0,
  };
  const activeBuffsRef = useRef(defaultBuffs);
  const [activeBuffs, setActiveBuffs] = useState(defaultBuffs);
  // AI shop state (single player only)
  const aiSparksRef = useRef(0);
  const aiBankerBallsRef = useRef(0);
  const aiExhaustBallsRef = useRef(0); // player's exhaust applied to AI
  const aiLockoutBallsRef = useRef(0); // player's lockout applied to AI
  const [aiSparks, setAiSparks] = useState(0); // display state for AI sparks
  const aiInventoryRef = useRef(null); // powerup AI bought last ball (visible to player)
  const [aiInventory, setAiInventory] = useState(null);
  const [rewardToast, setRewardToast] = useState(null);
  
  // Use ref to track mounted state for cleanup
  const mountedRef = useRef(true);
  const timeoutRefs = useRef([]);
  
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Clear all pending timeouts on unmount
      timeoutRefs.current.forEach(clearTimeout);
    };
  }, []);
  
  // Safe setState that checks if component is mounted
  const safeSetState = useCallback((updater) => {
    if (mountedRef.current) setState(updater);
  }, []);
  
  // Safe timeout that tracks refs
  const safeTimeout = useCallback((fn, delay) => {
    const id = setTimeout(() => {
      if (mountedRef.current) fn();
    }, delay);
    timeoutRefs.current.push(id);
    return id;
  }, []);

  // Apply a combo challenge reward
  const applyReward = useCallback((reward) => {
    if (!reward) return;
    console.log('🎁 [Game] Applying reward:', reward);
    switch (reward.type) {
      case 'bonus_runs':
        safeSetState(prev => prev ? { ...prev, score: prev.score + reward.value } : null);
        break;
      case 'free_hit':
        activeBuffsRef.current = { ...activeBuffsRef.current, freeHitBalls: activeBuffsRef.current.freeHitBalls + reward.value };
        break;
      case 'dot_shield':
        activeBuffsRef.current = { ...activeBuffsRef.current, dotShield: true };
        break;
      case 'double_runs':
        activeBuffsRef.current = { ...activeBuffsRef.current, doubleRuns: true };
        break;
      case 'triple_runs':
        activeBuffsRef.current = { ...activeBuffsRef.current, tripleRuns: true };
        break;
      case 'extra_life':
        safeSetState(prev => prev ? { ...prev, maxWickets: prev.maxWickets + reward.value } : null);
        break;
      case 'super_over':
        safeSetState(prev => prev ? { ...prev, maxBalls: prev.maxBalls + reward.value } : null);
        break;
      // Bowling rewards — debuffs applied to the batsman
      case 'steal_runs':
        safeSetState(prev => prev ? { ...prev, score: Math.max(0, prev.score - reward.value) } : null);
        break;
      case 'trap':
        activeBuffsRef.current = { ...activeBuffsRef.current, trap: activeBuffsRef.current.trap + reward.value };
        break;
      case 'cancel_buff':
        // Wipe all active batting buffs instantly
        activeBuffsRef.current = { ...activeBuffsRef.current, freeHitBalls: 0, doubleRuns: false, tripleRuns: false, dotShield: false };
        break;
      case 'half_runs':
        activeBuffsRef.current = { ...activeBuffsRef.current, halfRuns: activeBuffsRef.current.halfRuns + reward.value };
        break;
      case 'reduce_balls':
        safeSetState(prev => prev ? { ...prev, maxBalls: Math.max(prev.balls + 1, prev.maxBalls - reward.value) } : null);
        break;
      case 'run_cap':
        activeBuffsRef.current = { ...activeBuffsRef.current, runCap: activeBuffsRef.current.runCap + reward.value };
        break;
      case 'double_wicket':
        activeBuffsRef.current = { ...activeBuffsRef.current, doubleWicket: true };
        break;
      // New shop reward types
      case 'boundary_only':
        activeBuffsRef.current = { ...activeBuffsRef.current, boundaryOnly: activeBuffsRef.current.boundaryOnly + reward.value };
        break;
      case 'tier_up':
        activeBuffsRef.current = { ...activeBuffsRef.current, tierUp: activeBuffsRef.current.tierUp + reward.value };
        break;
      case 'tier_down':
        activeBuffsRef.current = { ...activeBuffsRef.current, tierDown: activeBuffsRef.current.tierDown + reward.value };
        break;
      case 'blind_spots': {
        const shuffled = [...ELEMENT_NAMES].sort(() => Math.random() - 0.5);
        activeBuffsRef.current = { ...activeBuffsRef.current, blindSpots: shuffled.slice(0, 3) };
        break;
      }
      case 'six_sense':
        activeBuffsRef.current = { ...activeBuffsRef.current, sixSense: activeBuffsRef.current.sixSense + reward.value };
        break;
      case 'wicket_sense':
        activeBuffsRef.current = { ...activeBuffsRef.current, wicketSense: activeBuffsRef.current.wicketSense + reward.value };
        break;
      case 'bonus_ball':
        safeSetState(prev => prev ? { ...prev, maxBalls: prev.maxBalls + reward.value } : null);
        break;
      case 'burn_ball':
        safeSetState(prev => prev ? { ...prev, maxBalls: Math.max(prev.balls + 1, prev.maxBalls - reward.value) } : null);
        break;
      case 'nullify_bowling':
        // Remove the first active bowling debuff
        activeBuffsRef.current = {
          ...activeBuffsRef.current,
          trap: 0, halfRuns: 0, runCap: 0, tierDown: 0,
          blindSpots: [],
        };
        break;
      case 'nullify_batting':
        // Remove the first active batting buff
        activeBuffsRef.current = {
          ...activeBuffsRef.current,
          freeHitBalls: 0, doubleRuns: false, tripleRuns: false,
          dotShield: false, tierUp: 0, boundaryOnly: 0,
        };
        break;
      default:
        break;
    }
    setActiveBuffs({ ...activeBuffsRef.current });
    setRewardToast(reward);
    setTimeout(() => setRewardToast(null), 1500);
  }, [safeSetState]);

  // Apply player-triggered effects that target the AI (lockout / exhaust)
  const applyAIEffect = useCallback((type, value) => {
    if (type === 'exhaust') aiExhaustBallsRef.current += value;
    if (type === 'lockout') aiLockoutBallsRef.current += value;
  }, []);

  const initGame = useCallback((playerName, aiStrategy, playerBatsFirst, maxBalls = GAME_CONFIG.maxBalls, maxWickets = GAME_CONFIG.maxWickets) => {
    const aiName = `AI (${AI_STRATEGIES[aiStrategy]?.difficulty || 'Easy'})`;
    console.log('🎮 [Game] Initializing game:', { playerName, aiStrategy, playerBatsFirst, maxBalls, maxWickets });
    playerHistoryRef.current = [];
    aiHistoryRef.current = [];
    outcomeHistoryRef.current = [];
    activeBuffsRef.current = defaultBuffs;
    setActiveBuffs(defaultBuffs);
    setPlayerHistory([]);
    setAiHistory([]);
    setOutcomeHistory([]);
    setRewardToast(null);
    aiSparksRef.current = 0;
    aiBankerBallsRef.current = 0;
    aiExhaustBallsRef.current = 0;
    aiLockoutBallsRef.current = 0;
    setAiSparks(0);
    setState(createInitialState(
      playerName || 'You',
      aiName,
      playerBatsFirst ? 'player' : 'ai',
      maxBalls,
      maxWickets
    ));
    setSelectedElement(null);
    setAiElement(null);
    setLastOutcome(null);
    setLastPlayerElement(null);
    setLastAiElement(null);
    setShowResult(false);
    setIsProcessing(false);
    setCanSelect(true);
  }, []);

  const playBall = useCallback((elementName, aiStrategy, onInningsBreak, onGameEnd, onBallResult) => {
    if (!state || !canSelect || isProcessing) {
      console.log('🚫 [Game] Cannot play ball:', { hasState: !!state, canSelect, isProcessing });
      return;
    }

    console.log('🏏 [Game] Playing ball with:', elementName);

    setIsProcessing(true);
    setCanSelect(false);
    setSelectedElement(elementName);
    setAiElement(null); // Clear previous AI element to show ball animation
    setShowResult(false); // Hide previous result while processing
    // AI inventory clears when ball starts — stored powerup is now in effect
    const activatingAiPowerup = aiInventoryRef.current;
    aiInventoryRef.current = null;
    setAiInventory(null);
    if (activatingAiPowerup) {
      setRewardToast({ ...activatingAiPowerup, label: `AI used ${activatingAiPowerup.name}!` });
      safeTimeout(() => setRewardToast(null), 1500);
    }

    const playerIsBatting = state.battingTeam === 'player';

    // AI "thinking" delay
    safeTimeout(() => {
      const aiMove = getSmartAIMove(aiStrategy, !playerIsBatting, state, playerHistoryRef.current, aiHistoryRef.current);
      playerHistoryRef.current = [...playerHistoryRef.current, elementName];
      aiHistoryRef.current = [...aiHistoryRef.current, aiMove];
      setPlayerHistory(prev => [...prev, elementName]);
      setAiHistory(prev => [...prev, aiMove]);
      console.log('🤖 [Game] AI chose:', aiMove);
      setAiElement(aiMove);
      
      // Calculate outcome
      const outcome = getOutcome(
        playerIsBatting ? elementName : aiMove,
        playerIsBatting ? aiMove : elementName
      );
      let { runs, isWicket } = calculateResult(outcome);

      // Apply active buffs
      const buffs = activeBuffsRef.current;
      if (buffs.freeHitBalls > 0 && isWicket) {
        isWicket = false;
        runs = 0; // Free hit: wicket becomes dot ball
      }
      // trap (bowler debuff) — if batsman repeats their last pick, instant wicket
      if (buffs.trap > 0 && !isWicket && playerHistoryRef.current.length >= 2 &&
          playerHistoryRef.current.at(-1) === playerHistoryRef.current.at(-2)) {
        isWicket = true;
        runs = 0;
      }
      if (!isWicket) {
        // Tier Up / Tier Down — shift run outcome up or down the ladder
        const currentOutcomeStr = String(runs);
        let ladderIdx = RUN_LADDER.indexOf(currentOutcomeStr);
        if (ladderIdx === -1) ladderIdx = 0;
        if (buffs.tierUp > 0) {
          ladderIdx = Math.min(ladderIdx + 1, RUN_LADDER.length - 1);
          const newVal = RUN_LADDER[ladderIdx];
          runs = newVal === 'W' ? 0 : parseInt(newVal);
        }
        if (buffs.tierDown > 0) {
          ladderIdx = Math.max(ladderIdx - 1, 1); // min index 1 = '0', can't become W
          const newVal = RUN_LADDER[ladderIdx];
          runs = newVal === 'W' ? 0 : parseInt(newVal);
        }
        // Boundary Only — dot & 1 become 2
        if (buffs.boundaryOnly > 0 && runs < 2) {
          runs = 2;
        }
        if (buffs.dotShield && runs === 0) {
          runs = 2; // Dot shield: dot ball becomes 2 runs
        }
        if (buffs.tripleRuns) {
          runs = runs * 3; // Triple runs buff
        } else if (buffs.doubleRuns) {
          runs = runs * 2; // Double runs buff
        }
        // halfRuns (bowler debuff) — halves final run total
        if (buffs.halfRuns > 0) {
          runs = Math.floor(runs / 2);
        }
        // runCap (bowler debuff) — no boundaries, max 2 runs per ball
        if (buffs.runCap > 0) {
          runs = Math.min(runs, 2);
        }
      }
      // doubleWicket (bowler debuff) — next wicket counts as 2
      const wicketMult = (isWicket && buffs.doubleWicket) ? 2 : 1;

      // Sense triggers — checked before clearing buffs
      const finalOutcomeStr = isWicket ? 'W' : String(runs);
      const sixSenseTriggered = buffs.sixSense > 0 && finalOutcomeStr === '6';
      const wicketSenseTriggered = buffs.wicketSense > 0 && finalOutcomeStr === 'W';

      // Decrement/clear buffs after use
      const nextBuffs = {
        freeHitBalls: Math.max(0, buffs.freeHitBalls - 1),
        trap: Math.max(0, buffs.trap - 1),
        halfRuns: Math.max(0, buffs.halfRuns - 1),
        runCap: Math.max(0, buffs.runCap - 1),
        doubleRuns: false,
        tripleRuns: false,
        dotShield: false,
        doubleWicket: false,
        boundaryOnly: Math.max(0, buffs.boundaryOnly - 1),
        tierUp: Math.max(0, buffs.tierUp - 1),
        tierDown: Math.max(0, buffs.tierDown - 1),
        blindSpots: buffs.blindSpots,  // Cleared after one ball in ElementGrid
        sixSense: Math.max(0, buffs.sixSense - 1),
        wicketSense: Math.max(0, buffs.wicketSense - 1),
      };
      activeBuffsRef.current = nextBuffs;
      setActiveBuffs(nextBuffs);

      // AI auto-buy (single player) — runs after each ball
      // AI earns spark (0 if player's exhaust active, ×2 if banker active)
      let aiEffect = null;
      if (aiExhaustBallsRef.current > 0) {
        aiExhaustBallsRef.current--;
      } else if (aiBankerBallsRef.current > 0) {
        aiSparksRef.current += 2;
        aiBankerBallsRef.current--;
      } else {
        aiSparksRef.current += 1;
      }
      setAiSparks(aiSparksRef.current);
      // AI decides to buy (blocked if player's lockout active)
      let aiPowerup = null;
      if (aiLockoutBallsRef.current > 0) {
        aiLockoutBallsRef.current--;
      } else {
        const aiIsBatting = state.battingTeam !== 'player';
        aiPowerup = getAIPowerup(aiStrategy, aiIsBatting, aiSparksRef.current, state, playerHistoryRef.current);
        if (aiPowerup) {
          aiSparksRef.current -= aiPowerup.cost;
          setAiSparks(aiSparksRef.current);
          if (aiPowerup.rewardType === 'banker') {
            aiBankerBallsRef.current += aiPowerup.rewardValue;
            setRewardToast({ ...aiPowerup, label: `AI bought ${aiPowerup.name}!` });
            setTimeout(() => setRewardToast(null), 1500);
          } else if (aiPowerup.rewardType === 'spark_tax') {
            // Steal sparks from player — returned via onBallResult
            aiEffect = { type: 'steal_sparks', value: aiPowerup.rewardValue };
            setRewardToast({ ...aiPowerup, label: `AI bought ${aiPowerup.name}!` });
            setTimeout(() => setRewardToast(null), 1500);
          } else if (aiPowerup.rewardType === 'exhaust') {
            // Block player spark earning — returned via onBallResult
            aiEffect = { type: 'exhaust', value: aiPowerup.rewardValue };
            setRewardToast({ ...aiPowerup, label: `AI bought ${aiPowerup.name}!` });
            setTimeout(() => setRewardToast(null), 1500);
          } else if (aiPowerup.rewardType === 'lockout') {
            // Block player from using powerups — returned via onBallResult
            aiEffect = { type: 'lockout', value: aiPowerup.rewardValue };
            setRewardToast({ ...aiPowerup, label: `AI bought ${aiPowerup.name}!` });
            setTimeout(() => setRewardToast(null), 1500);
          } else {
            // Apply AI powerup directly to game buffs
            switch (aiPowerup.rewardType) {
              case 'free_hit':    activeBuffsRef.current = { ...activeBuffsRef.current, freeHitBalls: activeBuffsRef.current.freeHitBalls + aiPowerup.rewardValue }; break;
              case 'double_runs': activeBuffsRef.current = { ...activeBuffsRef.current, doubleRuns: true }; break;
              case 'triple_runs': activeBuffsRef.current = { ...activeBuffsRef.current, tripleRuns: true }; break;
              case 'trap':        activeBuffsRef.current = { ...activeBuffsRef.current, trap: activeBuffsRef.current.trap + aiPowerup.rewardValue }; break;
              case 'half_runs':   activeBuffsRef.current = { ...activeBuffsRef.current, halfRuns: activeBuffsRef.current.halfRuns + aiPowerup.rewardValue }; break;
              case 'run_cap':     activeBuffsRef.current = { ...activeBuffsRef.current, runCap: activeBuffsRef.current.runCap + aiPowerup.rewardValue }; break;
              case 'tier_up':     activeBuffsRef.current = { ...activeBuffsRef.current, tierUp: activeBuffsRef.current.tierUp + aiPowerup.rewardValue }; break;
              case 'tier_down':   activeBuffsRef.current = { ...activeBuffsRef.current, tierDown: activeBuffsRef.current.tierDown + aiPowerup.rewardValue }; break;
              case 'boundary_only': activeBuffsRef.current = { ...activeBuffsRef.current, boundaryOnly: activeBuffsRef.current.boundaryOnly + aiPowerup.rewardValue }; break;
              case 'blind_spots': {
                const shuffled = [...ELEMENT_NAMES].sort(() => Math.random() - 0.5);
                activeBuffsRef.current = { ...activeBuffsRef.current, blindSpots: shuffled.slice(0, 3) };
                break;
              }
              case 'wicket_sense': activeBuffsRef.current = { ...activeBuffsRef.current, wicketSense: activeBuffsRef.current.wicketSense + aiPowerup.rewardValue }; break;
              case 'six_sense':    activeBuffsRef.current = { ...activeBuffsRef.current, sixSense: activeBuffsRef.current.sixSense + aiPowerup.rewardValue }; break;
              case 'bonus_ball':
                safeSetState(prev => prev ? { ...prev, maxBalls: prev.maxBalls + aiPowerup.rewardValue } : null);
                break;
              case 'burn_ball':
                safeSetState(prev => prev ? { ...prev, maxBalls: Math.max(prev.balls + 1, prev.maxBalls - aiPowerup.rewardValue) } : null);
                break;
              case 'extra_life':
                safeSetState(prev => prev ? { ...prev, maxWickets: prev.maxWickets + aiPowerup.rewardValue } : null);
                break;
              default: break;
            }
            setActiveBuffs({ ...activeBuffsRef.current });
            setRewardToast({ ...aiPowerup, label: `AI bought ${aiPowerup.name}!` });
            setTimeout(() => setRewardToast(null), 1500);
          }
        }
      }
      // Store AI's bought powerup in visible inventory for player to see
      if (aiPowerup) {
        aiInventoryRef.current = aiPowerup;
        setAiInventory(aiPowerup);
      }

      // Track outcome history
      const outcomeStr = isWicket ? 'W' : String(runs);
      outcomeHistoryRef.current = [...outcomeHistoryRef.current, outcomeStr];
      setOutcomeHistory(prev => [...prev, outcomeStr]);

      console.log('📊 [Game] Outcome:', { outcome, runs, isWicket });
      
      const effectiveOutcome = isWicket ? 'W' : String(runs);
      setLastOutcome(effectiveOutcome);
      setRawOutcome(outcome); // raw pre-buff outcome for animation trajectory
      setLastPlayerElement(elementName); // Store for result display
      setLastAiElement(aiMove); // Store for result display
      setIsProcessing(false);
      // Show cricket animation for 1500ms, then show result popup
      setShowCricketAnim(true);
      safeTimeout(() => {
        setShowCricketAnim(false);
        setShowResult(true);
      }, 1500);
      
      // Update score after a short delay to let user see the result
      // Use prev.score inside updaters so bonus_runs from challenges aren't overwritten
      const wicketDelta = isWicket ? wicketMult : 0;
      safeTimeout(() => {
        // Notify App of sense triggers so player shop can award bonus sparks
        onBallResult?.({ sixSenseTriggered, wicketSenseTriggered, aiEffect, aiPowerupUsed: aiPowerup || null });
        // Pre-check conditions using closure values for callback routing
        const estimatedScore = state.score + runs;
        const estimatedWickets = state.wickets + wicketDelta;
        const estimatedBalls = state.balls + 1;
        const targetChased = isTargetChased(estimatedScore, state.target, state.currentInnings);
        const inningsOver = isInningsOver(estimatedWickets, estimatedBalls, state.maxWickets, state.maxBalls);

        if (targetChased) {
          safeSetState(prev => {
            if (!prev) return null;
            const s = prev.score + runs;
            console.log('🏆 [Game] Target chased! Score:', s, 'Winner:', prev.battingTeam);
            return { ...prev, score: s, wickets: prev.wickets + wicketDelta, balls: prev.balls + 1, gameState: 'finished', winner: prev.battingTeam };
          });
          onGameEnd?.();
        } else if (inningsOver) {
          if (state.currentInnings === 1) {
            safeSetState(prev => {
              if (!prev) return null;
              const s = prev.score + runs;
              console.log('🔄 [Game] Innings break, target:', s + 1);
              return { ...prev, firstInningsScore: s, target: s + 1, score: 0, wickets: 0, balls: 0, maxBalls: prev.origMaxBalls, maxWickets: prev.origMaxWickets, currentInnings: 2, battingTeam: prev.battingTeam === 'player' ? 'ai' : 'player', gameState: 'innings_break' };
            });
            onInningsBreak?.();
          } else {
            safeSetState(prev => {
              if (!prev) return null;
              const s = prev.score + runs;
              const winner = s >= prev.target
                ? prev.battingTeam
                : s === prev.firstInningsScore
                  ? 'tied'
                  : (prev.battingTeam === 'player' ? 'ai' : 'player');
              console.log('🏁 [Game] Game over! Winner:', winner, 'Score:', s, 'Target:', prev.target);
              return { ...prev, score: s, wickets: prev.wickets + wicketDelta, balls: prev.balls + 1, gameState: 'finished', winner };
            });
            onGameEnd?.();
          }
        } else {
          safeSetState(prev => {
            if (!prev) return null;
            return { ...prev, score: prev.score + runs, wickets: prev.wickets + wicketDelta, balls: prev.balls + 1 };
          });
          setCanSelect(true);
          setSelectedElement(null);
        }
      }, 1000); // Update score after 1 second
    }, 800); // AI thinking delay
  }, [state, canSelect, isProcessing, safeSetState, safeTimeout]);

  const continueGame = useCallback(() => {
    console.log('▶️ [Game] Continuing game');
    safeSetState(prev => prev ? { ...prev, gameState: 'playing' } : null);
    setShowResult(false);
    setShowCricketAnim(false);
    setLastOutcome(null);
    setRawOutcome(null);
    setLastPlayerElement(null);
    setLastAiElement(null);
    setSelectedElement(null);
    setAiElement(null);
    setCanSelect(true);
    // Reset histories for new innings
    playerHistoryRef.current = [];
    aiHistoryRef.current = [];
    outcomeHistoryRef.current = [];
    activeBuffsRef.current = defaultBuffs;
    setActiveBuffs(defaultBuffs);
    setPlayerHistory([]);
    setAiHistory([]);
    setOutcomeHistory([]);
    setRewardToast(null);
    aiSparksRef.current = 0;
    aiBankerBallsRef.current = 0;
    aiExhaustBallsRef.current = 0;
    aiLockoutBallsRef.current = 0;
    setAiSparks(0);
    aiInventoryRef.current = null;
    setAiInventory(null);
  }, [safeSetState]);

  const resetGame = useCallback(() => {
    console.log('🔄 [Game] Resetting game');
    setState(null);
    setSelectedElement(null);
    setAiElement(null);
    setLastOutcome(null);
    setRawOutcome(null);
    setLastPlayerElement(null);
    setLastAiElement(null);
    setShowResult(false);
    setShowCricketAnim(false);
    setIsProcessing(false);
    setCanSelect(true);
    setPlayerHistory([]);
    setAiHistory([]);
    setOutcomeHistory([]);
    setRewardToast(null);
    playerHistoryRef.current = [];
    aiHistoryRef.current = [];
    outcomeHistoryRef.current = [];
    activeBuffsRef.current = defaultBuffs;
    setActiveBuffs(defaultBuffs);
    aiInventoryRef.current = null;
    setAiInventory(null);
  }, []);

  return {
    state,
    selectedElement,
    aiElement,
    lastOutcome,
    rawOutcome,
    lastPlayerElement,
    lastAiElement,
    showResult,
    showCricketAnim,
    isProcessing,
    canSelect,
    playerHistory,
    aiHistory,
    outcomeHistory,
    rewardToast,
    activeBuffs,
    initGame,
    playBall,
    continueGame,
    resetGame,
    applyReward,
    applyAIEffect,
    aiSparks,
    aiInventory,
    blindSpots: activeBuffs.blindSpots ?? [],
  };
};

// Hook for managing toss flow
export const useToss = () => {
  const [tossChoice, setTossChoice] = useState(null);
  const [tossResult, setTossResult] = useState(null);
  const [tossWinner, setTossWinner] = useState(null);
  const [isFlipping, setIsFlipping] = useState(false);

  const flipCoin = useCallback((choice, onComplete) => {
    if (!choice || isFlipping) return;
    
    console.log('🪙 [Toss] Flipping coin, choice:', choice);
    setIsFlipping(true);
    
    setTimeout(() => {
      const result = Math.random() < 0.5 ? 'heads' : 'tails';
      const winner = result === choice ? 'player' : 'opponent';
      
      console.log('🪙 [Toss] Result:', { result, winner });
      setTossResult(result);
      setTossWinner(winner);
      setIsFlipping(false);
      onComplete?.(result, winner);
    }, 2000);
  }, [isFlipping]);

  const reset = useCallback(() => {
    setTossChoice(null);
    setTossResult(null);
    setTossWinner(null);
    setIsFlipping(false);
  }, []);

  return {
    tossChoice,
    setTossChoice,
    tossResult,
    tossWinner,
    isFlipping,
    flipCoin,
    reset,
  };
};
