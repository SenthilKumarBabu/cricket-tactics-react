// Game constants - frozen to prevent accidental mutation
export const ELEMENTS = Object.freeze([
  { name: 'Blitz', emoji: '💥', color: 'from-red-500 to-red-600' },
  { name: 'Guard', emoji: '🛡️', color: 'from-green-500 to-green-600' },
  { name: 'Pace', emoji: '⚡', color: 'from-yellow-400 to-yellow-500' },
  { name: 'Force', emoji: '💪', color: 'from-cyan-500 to-cyan-600' },
  { name: 'Aim', emoji: '🎯', color: 'from-blue-500 to-blue-600' },
  { name: 'Trick', emoji: '🌀', color: 'from-amber-600 to-amber-700' },
]);

// Pre-computed lookup map for O(1) element access
export const ELEMENT_MAP = Object.freeze(
  ELEMENTS.reduce((acc, el) => ({ ...acc, [el.name]: el }), {})
);

// Outcome matrix - Batsman (row) vs Bowler (column)
// SAME ELEMENT = WICKET! Clockwise distance scoring (clockwise = good for batsman)
// Cycle: Blitz → Guard → Pace → Force → Aim → Trick → Blitz (clockwise)
// Blitz beats Guard (aggression punishes defense), Guard beats Pace (technique handles speed),
// Pace beats Force (quick reflexes counter power), Force beats Aim (power overwhelms precision),
// Aim beats Trick (accuracy sees through deception), Trick beats Blitz (cleverness fools aggression)
// Distance 0 (same) = W, 1 = 6, 2 = 4, 3 = 2, 4 = 1, 5 = 0
export const OUTCOMES = Object.freeze({
  Blitz: Object.freeze({ Blitz: 'W', Guard: '6', Pace: '4', Force: '2', Aim: '1', Trick: '0' }),
  Guard: Object.freeze({ Blitz: '0', Guard: 'W', Pace: '6', Force: '4', Aim: '2', Trick: '1' }),
  Pace:  Object.freeze({ Blitz: '1', Guard: '0', Pace: 'W', Force: '6', Aim: '4', Trick: '2' }),
  Force: Object.freeze({ Blitz: '2', Guard: '1', Pace: '0', Force: 'W', Aim: '6', Trick: '4' }),
  Aim:   Object.freeze({ Blitz: '4', Guard: '2', Pace: '1', Force: '0', Aim: 'W', Trick: '6' }),
  Trick: Object.freeze({ Blitz: '6', Guard: '4', Pace: '2', Force: '1', Aim: '0', Trick: 'W' }),
});

export const OUTCOME_STYLES = Object.freeze({
  '6': { bg: 'bg-yellow-500', text: 'text-black', label: 'SIX! 🎆', gradient: 'from-yellow-500 to-orange-500' },
  '4': { bg: 'bg-green-500', text: 'text-white', label: 'FOUR! 🔥', gradient: 'from-green-500 to-emerald-500' },
  '2': { bg: 'bg-blue-500', text: 'text-white', label: '2 Runs', gradient: 'from-blue-500 to-cyan-500' },
  '1': { bg: 'bg-gray-500', text: 'text-white', label: '1 Run', gradient: 'from-gray-500 to-gray-600' },
  '0': { bg: 'bg-orange-500', text: 'text-white', label: 'Dot Ball 🛡️', gradient: 'from-gray-600 to-gray-700' },
  'W': { bg: 'bg-red-600', text: 'text-white', label: 'WICKET! 💀', gradient: 'from-red-600 to-rose-600' },
});

export { AI_STRATEGIES } from './aiStrategies';

// Legacy alias kept so existing imports still resolve
export const AI_DIFFICULTIES = Object.freeze({
  analyst: { name: 'Easy', emoji: '🟢', description: 'Tracks your patterns' },
  tactician: { name: 'Medium', emoji: '🟡', description: 'Reads the situation' },
  predator: { name: 'Hard', emoji: '🔴', description: 'Predicts your next move' },
});

// Overs options - wickets = overs
export const OVERS_OPTIONS = Object.freeze([
  { overs: 1, balls: 6, wickets: 1, emoji: '⚡', label: '1 Over', description: 'Quick match' },
  { overs: 3, balls: 18, wickets: 3, emoji: '🏏', label: '3 Overs', description: 'Standard match' },
  { overs: 5, balls: 30, wickets: 5, emoji: '🏆', label: '5 Overs', description: 'Full match' },
]);

// Game configuration
export const GAME_CONFIG = Object.freeze({
  maxWickets: 5,
  maxBalls: 30,
  totalInnings: 2,
});

// Pure functions for game logic
export const getOutcome = (batsmanElement, bowlerElement) => 
  OUTCOMES[batsmanElement]?.[bowlerElement] ?? '0';

export const calculateResult = (outcome) => 
  outcome === 'W' 
    ? { runs: 0, isWicket: true } 
    : { runs: parseInt(outcome, 10), isWicket: false };

// AI move generator — delegates to smart strategy engine
export { getSmartAIMove } from './aiStrategies';

// Check if innings is over
export const isInningsOver = (wickets, balls, maxWickets = GAME_CONFIG.maxWickets, maxBalls = GAME_CONFIG.maxBalls) =>
  wickets >= maxWickets || balls >= maxBalls;

// Check if target is chased
export const isTargetChased = (score, target, currentInnings) =>
  currentInnings === 2 && target !== null && score >= target;
