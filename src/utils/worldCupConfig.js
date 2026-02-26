// World Cup Teams - 8 real cricket nations
export const WORLD_CUP_TEAMS = Object.freeze([
  { name: 'India', code: 'IND', flag: '🇮🇳', color: 'from-blue-600 to-orange-500' },
  { name: 'Australia', code: 'AUS', flag: '🇦🇺', color: 'from-yellow-400 to-green-600' },
  { name: 'England', code: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', color: 'from-blue-800 to-red-600' },
  { name: 'Pakistan', code: 'PAK', flag: '🇵🇰', color: 'from-green-600 to-green-800' },
  { name: 'South Africa', code: 'SA', flag: '🇿🇦', color: 'from-green-500 to-yellow-500' },
  { name: 'New Zealand', code: 'NZ', flag: '🇳🇿', color: 'from-black to-gray-600' },
  { name: 'West Indies', code: 'WI', flag: '🏝️', color: 'from-red-600 to-yellow-500' },
  { name: 'Sri Lanka', code: 'SL', flag: '🇱🇰', color: 'from-yellow-500 to-blue-800' },
]);

// Tournament configuration
export const WORLD_CUP_CONFIG = Object.freeze({
  overs: 3,
  balls: 18,
  wickets: 3,
  rounds: ['quarterFinals', 'semiFinals', 'final'],
  difficultyProgression: Object.freeze({
    quarterFinals: 'analyst',
    semiFinals: 'tactician',
    final: 'predator',
  }),
});

// Round display names
export const ROUND_NAMES = Object.freeze({
  quarterFinals: 'Quarter-Final',
  semiFinals: 'Semi-Final',
  final: 'Final',
});

// Get team by name
export const getTeamByName = (name) =>
  WORLD_CUP_TEAMS.find(t => t.name === name);

// Get team by code
export const getTeamByCode = (code) =>
  WORLD_CUP_TEAMS.find(t => t.code === code);

// Shuffle array (Fisher-Yates)
const shuffleArray = (array) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// Generate initial bracket with player's team in QF1
export const generateBracket = (playerTeam) => {
  // Get other teams (exclude player's team)
  const otherTeams = WORLD_CUP_TEAMS.filter(t => t.name !== playerTeam);
  const shuffled = shuffleArray(otherTeams);

  // Player is always in QF1, opponent is first shuffled team
  return {
    quarterFinals: [
      { id: 'QF1', team1: playerTeam, team2: shuffled[0].name, winner: null, score1: null, score2: null, isPlayerMatch: true },
      { id: 'QF2', team1: shuffled[1].name, team2: shuffled[2].name, winner: null, score1: null, score2: null, isPlayerMatch: false },
      { id: 'QF3', team1: shuffled[3].name, team2: shuffled[4].name, winner: null, score1: null, score2: null, isPlayerMatch: false },
      { id: 'QF4', team1: shuffled[5].name, team2: shuffled[6].name, winner: null, score1: null, score2: null, isPlayerMatch: false },
    ],
    semiFinals: [
      { id: 'SF1', team1: null, team2: null, winner: null, score1: null, score2: null, isPlayerMatch: false },
      { id: 'SF2', team1: null, team2: null, winner: null, score1: null, score2: null, isPlayerMatch: false },
    ],
    final: { id: 'F', team1: null, team2: null, winner: null, score1: null, score2: null, isPlayerMatch: false },
  };
};

// Simulate AI vs AI match result
export const simulateMatch = (team1, team2) => {
  // Random winner (50/50)
  const winner = Math.random() < 0.5 ? team1 : team2;
  const loser = winner === team1 ? team2 : team1;

  // Generate realistic scores
  const winnerScore = Math.floor(Math.random() * 30) + 25; // 25-55 runs
  const loserScore = Math.floor(Math.random() * (winnerScore - 5)) + 10; // 10 to winner-5

  return {
    winner,
    score1: winner === team1 ? winnerScore : loserScore,
    score2: winner === team2 ? winnerScore : loserScore,
  };
};
