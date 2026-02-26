import { OUTCOMES } from './gameLogic';

// Element names defined directly to avoid circular dependency
// (gameLogic re-exports from this file, so ELEMENTS isn't initialized yet at import time)
const ELEMENT_NAMES = ['Blitz', 'Guard', 'Pace', 'Force', 'Aim', 'Trick'];
const N = ELEMENT_NAMES.length;
const indexOf = (name) => ELEMENT_NAMES.indexOf(name);
const randomElement = () => ELEMENT_NAMES[Math.floor(Math.random() * N)];

// Given a predicted opponent element, pick the best batting response (scores 6)
// Batsman wants clockwise distance of 1 from bowler → b = (bowlerIdx + 5) % N
const bestBattingResponse = (predictedBowlerElement) => {
  const idx = indexOf(predictedBowlerElement);
  return ELEMENT_NAMES[(idx + 5) % N];
};

// Given a predicted batsman element, match it for a wicket
const wicketResponse = (predictedBatsmanElement) => predictedBatsmanElement;

// Given a predicted batsman element, pick for a dot ball (distance 5 → 0 runs)
const dotBallResponse = (predictedBatsmanElement) => {
  const idx = indexOf(predictedBatsmanElement);
  return ELEMENT_NAMES[(idx + 5) % N];
};

// Pick bowling response: weighted between wicket attempt and dot ball
const bowlingResponse = (predicted, wicketWeight = 0.6) =>
  Math.random() < wicketWeight ? wicketResponse(predicted) : dotBallResponse(predicted);

// Get the outcome of the last ball from history
const getLastOutcome = (playerHistory, aiHistory, aiIsBatting) => {
  if (!playerHistory.length || !aiHistory.length) return null;
  const lastPlayer = playerHistory[playerHistory.length - 1];
  const lastAi = aiHistory[aiHistory.length - 1];
  const batsman = aiIsBatting ? lastAi : lastPlayer;
  const bowler = aiIsBatting ? lastPlayer : lastAi;
  return OUTCOMES[batsman]?.[bowler] ?? null;
};

// --- Shared helpers ---

// Frequency map of player picks
const getFrequency = (history) => {
  const freq = {};
  ELEMENT_NAMES.forEach(e => { freq[e] = 0; });
  history.forEach(e => { freq[e]++; });
  return freq;
};

// Shift away from AI's own last move to stay unpredictable
const shiftFromLast = (aiHistory) => {
  if (aiHistory.length === 0) return randomElement();
  const lastIdx = indexOf(aiHistory[aiHistory.length - 1]);
  const shift = Math.random() < 0.5 ? 2 : 3;
  return ELEMENT_NAMES[(lastIdx + shift) % N];
};

// Game phase from progress
const getPhase = (balls, maxBalls) => {
  const progress = balls / maxBalls;
  return progress < 0.33 ? 'early' : progress < 0.7 ? 'middle' : 'death';
};

// ============================================================
// EASY — Casual & Forgiving
// Mostly random with slight tendencies. Occasionally reads the
// most obvious patterns (heavy repeats) but misses everything
// else. Gives new players a fair chance.
// ============================================================
const easyMove = (isBatting, gameState, playerHistory, aiHistory) => {
  // First 3 balls: pure random
  if (playerHistory.length < 3) return randomElement();

  // 40% of the time: completely random (keeps it easy)
  if (Math.random() < 0.4) return randomElement();

  const last = playerHistory[playerHistory.length - 1];

  // Only detect the most obvious pattern: player picked same 3x in a row
  const isHeavyRepeat = playerHistory.length >= 3 &&
    playerHistory.at(-1) === playerHistory.at(-2) &&
    playerHistory.at(-2) === playerHistory.at(-3);

  if (isHeavyRepeat) {
    // 60% chance to exploit the repeat, 40% still random
    if (Math.random() < 0.6) {
      return isBatting ? bestBattingResponse(last) : bowlingResponse(last, 0.4);
    }
    return randomElement();
  }

  // Slight tendency to react to last move (but weak)
  if (Math.random() < 0.3 && last) {
    return isBatting ? bestBattingResponse(last) : bowlingResponse(last, 0.35);
  }

  return randomElement();
};

// ============================================================
// MEDIUM — Pattern Reader + Situation Aware
// Tracks frequencies, detects repeats and simple cycles.
// Adjusts aggression based on game phase and match situation.
// Strikes a balance between reading patterns and being readable.
// ============================================================
const mediumMove = (isBatting, gameState, playerHistory, aiHistory) => {
  const { score, wickets, balls, maxBalls, maxWickets, target, currentInnings } = gameState;
  const ballsLeft = maxBalls - balls;
  const phase = getPhase(balls, maxBalls);
  const lastPlayerMove = playerHistory.length > 0 ? playerHistory.at(-1) : null;

  // First 2 balls: random
  if (playerHistory.length < 2) return randomElement();

  // 15% wild card to stay beatable
  if (Math.random() < 0.15) return randomElement();

  // --- Frequency analysis ---
  const freq = getFrequency(playerHistory);
  const sorted = ELEMENT_NAMES.slice().sort((a, b) => freq[b] - freq[a]);
  const topElement = sorted[0];

  // --- Repeat detection ---
  const last = playerHistory.at(-1);
  const recentWindow = playerHistory.slice(-4);
  const repeatCount = recentWindow.filter(e => e === last).length;
  const isRepeater = repeatCount >= 3;

  // --- Cycle detection (constant step in last 3) ---
  let predictedFromCycle = null;
  if (playerHistory.length >= 3) {
    const tail = playerHistory.slice(-3);
    const steps = [
      ((indexOf(tail[1]) - indexOf(tail[0])) + N) % N,
      ((indexOf(tail[2]) - indexOf(tail[1])) + N) % N,
    ];
    if (steps[0] === steps[1] && steps[0] !== 0) {
      predictedFromCycle = ELEMENT_NAMES[(indexOf(tail[2]) + steps[0]) % N];
    }
  }

  // --- Build prediction ---
  let predicted;
  if (predictedFromCycle) {
    predicted = predictedFromCycle;
  } else if (isRepeater) {
    predicted = last;
  } else {
    predicted = Math.random() < 0.6 ? topElement : (lastPlayerMove || randomElement());
  }

  // --- Situation-aware adjustments ---
  if (isBatting) {
    if (currentInnings === 2 && target) {
      const runsNeeded = target - score;
      const reqRate = runsNeeded / Math.max(ballsLeft, 1);
      if (reqRate > 3 || (ballsLeft <= 3 && runsNeeded > 4)) {
        // Desperate chase: go for 6 off predicted bowling
        return bestBattingResponse(predicted);
      }
      if (reqRate <= 1) {
        // Comfortable: rotate to stay unreadable
        return shiftFromLast(aiHistory);
      }
    }
    if (phase === 'early') return shiftFromLast(aiHistory);
    return bestBattingResponse(predicted);
  }

  // --- Bowling ---
  let wicketWeight = 0.5;
  if (phase === 'death') wicketWeight = 0.65;
  if (currentInnings === 2 && target) {
    const wicketsLeft = maxWickets - wickets;
    if (wicketsLeft <= 2) wicketWeight = 0.7; // fragile opponent
    const oppNeeds = target - score;
    if (oppNeeds / Math.max(ballsLeft, 1) > 3) wicketWeight = 0.3; // they're struggling, restrict
  }

  return bowlingResponse(predicted, wicketWeight);
};

// ============================================================
// HARD — Full Arsenal
// Combines Markov transition model, pair pattern detection,
// psychological heuristics (loss-aversion, confidence bias),
// AND situation awareness. Adapts bowling aggression to phase,
// adjusts batting for run chases, and has low randomness.
// ============================================================
const hardMove = (isBatting, gameState, playerHistory, aiHistory) => {
  const { score, wickets, balls, maxBalls, maxWickets, target, currentInnings } = gameState;
  const ballsLeft = maxBalls - balls;
  const phase = getPhase(balls, maxBalls);

  if (playerHistory.length < 1) return randomElement();

  // 10% wild card so the AI itself isn't fully exploitable
  if (Math.random() < 0.1) return randomElement();

  const last = playerHistory.at(-1);
  const lastIdx = indexOf(last);

  // --- Layer 1: Markov transition matrix P(next | last) ---
  const transitions = {};
  ELEMENT_NAMES.forEach(from => {
    transitions[from] = {};
    ELEMENT_NAMES.forEach(to => { transitions[from][to] = 0; });
  });
  for (let i = 0; i < playerHistory.length - 1; i++) {
    transitions[playerHistory[i]][playerHistory[i + 1]]++;
  }

  let predicted = null;
  let maxCount = 0;
  const row = transitions[last];
  ELEMENT_NAMES.forEach(e => {
    if (row[e] > maxCount) {
      maxCount = row[e];
      predicted = e;
    }
  });

  // --- Layer 2: Pair pattern detection (trigram: last 2 picks → predict 3rd) ---
  if (playerHistory.length >= 4) {
    const pair = playerHistory.slice(-2).join(',');
    let pairPredicted = null;
    let pairMax = 0;
    const pairCounts = {};
    ELEMENT_NAMES.forEach(e => { pairCounts[e] = 0; });
    for (let i = 0; i < playerHistory.length - 2; i++) {
      if (playerHistory[i] + ',' + playerHistory[i + 1] === pair) {
        pairCounts[playerHistory[i + 2]]++;
      }
    }
    ELEMENT_NAMES.forEach(e => {
      if (pairCounts[e] > pairMax) {
        pairMax = pairCounts[e];
        pairPredicted = e;
      }
    });
    if (pairMax >= 2) predicted = pairPredicted;
  }

  // --- Layer 3: Psychological heuristics (fallback when data is sparse) ---
  if (maxCount < 2 && !predicted) {
    const lastOutcome = getLastOutcome(playerHistory, aiHistory, isBatting);

    if (lastOutcome === 'W') {
      // After wicket: players panic-switch 1-2 steps
      predicted = ELEMENT_NAMES[(lastIdx + (Math.random() < 0.5 ? 1 : 2)) % N];
    } else if (lastOutcome === '6') {
      // After hitting 6: confidence → repeat or +1
      predicted = Math.random() < 0.6 ? last : ELEMENT_NAMES[(lastIdx + 1) % N];
    } else if (lastOutcome === '0') {
      // After dot: impatience → switch 2-4 steps
      const shift = Math.random() < 0.5 ? 2 : (Math.random() < 0.7 ? 3 : 4);
      predicted = ELEMENT_NAMES[(lastIdx + shift) % N];
    } else {
      // Default: shift 1-3 positions
      const shift = Math.random() < 0.4 ? 1 : Math.random() < 0.7 ? 2 : 3;
      predicted = ELEMENT_NAMES[(lastIdx + shift) % N];
    }
  }

  // --- Layer 4: Frequency overlay (if predicted is rarely used, cross-check) ---
  if (predicted && playerHistory.length >= 6) {
    const freq = getFrequency(playerHistory);
    const total = playerHistory.length;
    // If predicted element has <5% usage, it's unlikely — blend with top element
    if (freq[predicted] / total < 0.05) {
      const sorted = ELEMENT_NAMES.slice().sort((a, b) => freq[b] - freq[a]);
      predicted = Math.random() < 0.5 ? sorted[0] : predicted;
    }
  }

  if (!predicted) predicted = last;

  // --- Situation-aware response ---
  if (isBatting) {
    if (currentInnings === 2 && target) {
      const runsNeeded = target - score;
      const reqRate = runsNeeded / Math.max(ballsLeft, 1);
      if (reqRate > 3 || (ballsLeft <= 2 && runsNeeded > 2)) {
        // Desperate: must score 6
        return bestBattingResponse(predicted);
      }
      if (reqRate <= 0.5) {
        // Cruising: be unpredictable to avoid giving wickets
        return shiftFromLast(aiHistory);
      }
    }
    // 1st innings or moderate chase
    if (phase === 'early' && currentInnings === 1) {
      // Build carefully: alternate between predicted response and rotation
      return Math.random() < 0.4 ? shiftFromLast(aiHistory) : bestBattingResponse(predicted);
    }
    return bestBattingResponse(predicted);
  }

  // --- Smart bowling ---
  let wicketWeight = 0.55;

  // Phase adjustments
  if (phase === 'early') wicketWeight = 0.45; // probe, restrict
  if (phase === 'death') wicketWeight = 0.7;  // go for kill

  // Situation adjustments
  if (currentInnings === 2 && target) {
    const wicketsLeft = maxWickets - wickets;
    const oppNeeds = target - score;
    const oppRate = oppNeeds / Math.max(ballsLeft, 1);

    if (wicketsLeft <= 2) {
      // Opponent fragile: heavy wicket seeking
      wicketWeight = 0.8;
    } else if (oppRate > 4) {
      // Opponent struggling: restrict runs, don't need wickets
      wicketWeight = 0.25;
    } else if (oppRate < 1 && ballsLeft > 3) {
      // Opponent cruising: must take wickets
      wicketWeight = 0.75;
    }
  }

  return bowlingResponse(predicted, wicketWeight);
};

// ============================================================
// EXPORTS
// ============================================================
export const AI_STRATEGIES = Object.freeze({
  analyst: {
    name: 'Easy',
    difficulty: 'Easy',
    emoji: '🟢',
    description: 'Mostly random, forgiving',
    getMove: easyMove,
  },
  tactician: {
    name: 'Medium',
    difficulty: 'Medium',
    emoji: '🟡',
    description: 'Reads patterns & situations',
    getMove: mediumMove,
  },
  predator: {
    name: 'Hard',
    difficulty: 'Hard',
    emoji: '🔴',
    description: 'Predicts your every move',
    getMove: hardMove,
  },
});

export const getSmartAIMove = (strategyKey, isBatting, gameState, playerHistory = [], aiHistory = []) => {
  const strategy = AI_STRATEGIES[strategyKey];
  if (!strategy) return randomElement();
  return strategy.getMove(isBatting, gameState, playerHistory, aiHistory);
};
