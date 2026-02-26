import { useState, useCallback, useEffect } from 'react';
import {
  WORLD_CUP_CONFIG,
  ROUND_NAMES,
  generateBracket,
  simulateMatch,
  getTeamByName,
} from '../utils/worldCupConfig';

const STORAGE_KEY = 'cricket_tactics_world_cup';

// Create initial tournament state
const createTournament = (playerTeam) => ({
  id: `wc-${Date.now()}`,
  playerTeam,
  status: 'in_progress', // in_progress | completed | eliminated
  currentRound: 'quarterFinals',
  bracket: generateBracket(playerTeam),
  createdAt: Date.now(),
});

export function useWorldCup() {
  const [tournament, setTournament] = useState(null);

  // Load tournament from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.status === 'in_progress') {
          setTournament(parsed);
        }
      } catch (e) {
        console.error('Failed to load tournament:', e);
      }
    }
  }, []);

  // Save tournament to localStorage whenever it changes
  useEffect(() => {
    if (tournament) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tournament));
    }
  }, [tournament]);

  // Initialize a new tournament
  const initTournament = useCallback((playerTeam) => {
    const newTournament = createTournament(playerTeam);
    setTournament(newTournament);
    return newTournament;
  }, []);

  // Check if there's a saved tournament
  const hasSavedTournament = useCallback(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.status === 'in_progress';
      } catch (e) {
        return false;
      }
    }
    return false;
  }, []);

  // Get current match details for the player
  const getCurrentMatch = useCallback(() => {
    if (!tournament) return null;

    const { currentRound, bracket, playerTeam } = tournament;

    if (currentRound === 'final') {
      const final = bracket.final;
      if (final.team1 && final.team2 && !final.winner) {
        const isPlayerMatch = final.team1 === playerTeam || final.team2 === playerTeam;
        if (isPlayerMatch) {
          const opponent = final.team1 === playerTeam ? final.team2 : final.team1;
          return {
            matchId: final.id,
            round: currentRound,
            roundName: ROUND_NAMES[currentRound],
            playerTeam,
            opponent,
            opponentTeam: getTeamByName(opponent),
            difficulty: WORLD_CUP_CONFIG.difficultyProgression[currentRound],
          };
        }
      }
      return null;
    }

    // For QF and SF
    const roundMatches = bracket[currentRound];
    const playerMatch = roundMatches.find(
      m => !m.winner && (m.team1 === playerTeam || m.team2 === playerTeam)
    );

    if (playerMatch) {
      const opponent = playerMatch.team1 === playerTeam ? playerMatch.team2 : playerMatch.team1;
      return {
        matchId: playerMatch.id,
        round: currentRound,
        roundName: ROUND_NAMES[currentRound],
        playerTeam,
        opponent,
        opponentTeam: getTeamByName(opponent),
        difficulty: WORLD_CUP_CONFIG.difficultyProgression[currentRound],
      };
    }

    return null;
  }, [tournament]);

  // Record match result and advance bracket
  const recordMatchResult = useCallback((playerWon, playerScore, opponentScore) => {
    if (!tournament) return;

    setTournament(prev => {
      const { currentRound, bracket, playerTeam } = prev;
      const newBracket = JSON.parse(JSON.stringify(bracket)); // Deep copy

      // Update the player's match result
      if (currentRound === 'final') {
        newBracket.final.winner = playerWon ? playerTeam :
          (newBracket.final.team1 === playerTeam ? newBracket.final.team2 : newBracket.final.team1);
        newBracket.final.score1 = newBracket.final.team1 === playerTeam ? playerScore : opponentScore;
        newBracket.final.score2 = newBracket.final.team2 === playerTeam ? playerScore : opponentScore;

        return {
          ...prev,
          bracket: newBracket,
          status: playerWon ? 'completed' : 'eliminated',
        };
      }

      // QF or SF
      const roundMatches = newBracket[currentRound];
      const playerMatchIndex = roundMatches.findIndex(
        m => m.team1 === playerTeam || m.team2 === playerTeam
      );

      if (playerMatchIndex !== -1) {
        const match = roundMatches[playerMatchIndex];
        match.winner = playerWon ? playerTeam :
          (match.team1 === playerTeam ? match.team2 : match.team1);
        match.score1 = match.team1 === playerTeam ? playerScore : opponentScore;
        match.score2 = match.team2 === playerTeam ? playerScore : opponentScore;
      }

      // If player lost, tournament is over
      if (!playerWon) {
        return {
          ...prev,
          bracket: newBracket,
          status: 'eliminated',
        };
      }

      // Player won - simulate other matches and advance
      // Simulate remaining matches in current round
      roundMatches.forEach(match => {
        if (!match.winner && match.team1 && match.team2) {
          const result = simulateMatch(match.team1, match.team2);
          match.winner = result.winner;
          match.score1 = result.score1;
          match.score2 = result.score2;
        }
      });

      // Advance winners to next round
      if (currentRound === 'quarterFinals') {
        // QF winners go to SF
        newBracket.semiFinals[0].team1 = roundMatches[0].winner;
        newBracket.semiFinals[0].team2 = roundMatches[1].winner;
        newBracket.semiFinals[1].team1 = roundMatches[2].winner;
        newBracket.semiFinals[1].team2 = roundMatches[3].winner;

        // Mark player's SF match
        newBracket.semiFinals.forEach(sf => {
          sf.isPlayerMatch = sf.team1 === playerTeam || sf.team2 === playerTeam;
        });

        return {
          ...prev,
          bracket: newBracket,
          currentRound: 'semiFinals',
        };
      }

      if (currentRound === 'semiFinals') {
        // SF winners go to Final
        newBracket.final.team1 = roundMatches[0].winner;
        newBracket.final.team2 = roundMatches[1].winner;
        newBracket.final.isPlayerMatch =
          newBracket.final.team1 === playerTeam || newBracket.final.team2 === playerTeam;

        return {
          ...prev,
          bracket: newBracket,
          currentRound: 'final',
        };
      }

      return prev;
    });
  }, [tournament]);

  // Get AI difficulty for current round
  const getAIDifficulty = useCallback(() => {
    if (!tournament) return 'medium';
    return WORLD_CUP_CONFIG.difficultyProgression[tournament.currentRound];
  }, [tournament]);

  // Abandon tournament
  const abandonTournament = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setTournament(null);
  }, []);

  // Clear completed/eliminated tournament
  const clearTournament = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setTournament(null);
  }, []);

  return {
    tournament,
    initTournament,
    hasSavedTournament,
    getCurrentMatch,
    recordMatchResult,
    getAIDifficulty,
    abandonTournament,
    clearTournament,
  };
}

export default useWorldCup;
