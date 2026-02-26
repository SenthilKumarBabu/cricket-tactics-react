import { memo } from 'react';
import { WORLD_CUP_TEAMS, ROUND_NAMES, getTeamByName } from '../utils/worldCupConfig';
import { AI_STRATEGIES } from '../utils/aiStrategies';

// Emoji style for consistent rendering
const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

// World Cup Menu Screen - Entry point
export const WorldCupMenuScreen = memo(function WorldCupMenuScreen({
  hasSavedTournament,
  onNewTournament,
  onResumeTournament,
  onBack,
}) {
  return (
    <div className="min-h-screen wc-bg flex items-center justify-center p-4">
      <div className="game-card rounded-3xl p-8 max-w-md w-full shadow-2xl" style={{ borderColor: 'rgba(234,179,8,0.3)' }}>
        <div className="text-center mb-8">
          <div className="text-6xl mb-4"><Emoji>🏆</Emoji></div>
          <h1 className="font-display text-3xl text-yellow-400 mb-2">WORLD CUP</h1>
          <p className="text-yellow-200/70 text-sm">8 Nations. 3 Matches. 1 Champion.</p>
        </div>

        <div className="space-y-4">
          {hasSavedTournament && (
            <button
              onClick={onResumeTournament}
              className="w-full py-4 px-6 rounded-2xl font-display text-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg"
            >
              <Emoji>▶️</Emoji> Resume Tournament
            </button>
          )}

          <button
            onClick={onNewTournament}
            className="w-full py-4 px-6 rounded-2xl font-display text-lg bg-gradient-to-r from-yellow-500 to-orange-500 text-black border-b-4 border-orange-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg"
          >
            <Emoji>🆕</Emoji> New Tournament
          </button>

          <button
            onClick={onBack}
            className="w-full py-3 px-6 rounded-2xl font-display text-white/70 hover:text-white hover:bg-white/10 transition-all"
          >
            ← Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
});

// Team Selection Screen
export const TeamSelectionScreen = memo(function TeamSelectionScreen({
  onSelectTeam,
  onBack,
}) {
  return (
    <div className="min-h-screen wc-bg flex items-center justify-center p-4">
      <div className="game-card rounded-3xl p-6 max-w-lg w-full shadow-2xl" style={{ borderColor: 'rgba(234,179,8,0.3)' }}>
        <div className="text-center mb-6">
          <div className="text-4xl mb-2"><Emoji>🏆</Emoji></div>
          <h1 className="font-display text-2xl text-yellow-400 mb-1">SELECT YOUR NATION</h1>
          <p className="text-yellow-200/60 text-sm">Choose wisely, champion!</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          {WORLD_CUP_TEAMS.map(team => (
            <button
              key={team.code}
              onClick={() => onSelectTeam(team.name)}
              className={`p-4 rounded-2xl bg-gradient-to-r ${team.color} hover:scale-105 transition-all transform shadow-lg border-2 border-white/20 hover:border-white/50 border-b-4 border-b-black/30 active:translate-y-0.5 active:border-b-0`}
            >
              <div className="font-display text-2xl mb-1 drop-shadow-lg">{team.code}</div>
              <div className="text-white font-bold text-sm drop-shadow-lg">{team.name}</div>
            </button>
          ))}
        </div>

        <button
          onClick={onBack}
          className="w-full py-3 px-6 rounded-2xl font-display text-white/70 hover:text-white hover:bg-white/10 transition-all"
        >
          ← Back
        </button>
      </div>
    </div>
  );
});

// Match Card for Bracket Display
const MatchCard = ({ match, playerTeam, isHighlighted }) => {
  const team1Data = getTeamByName(match.team1);
  const team2Data = getTeamByName(match.team2);
  const isPlayerMatch = match.team1 === playerTeam || match.team2 === playerTeam;

  return (
    <div className={`rounded-xl p-2 text-sm ${
      isHighlighted ? 'bg-yellow-500/30 border-2 border-yellow-400' :
      match.winner ? 'game-card-inner' : 'game-card-inner opacity-70'
    }`}>
      {/* Team 1 */}
      <div className={`flex items-center gap-1 p-1 rounded ${
        match.winner === match.team1 ? 'bg-green-500/30' :
        match.winner && match.winner !== match.team1 ? 'opacity-50' : ''
      }`}>
        <span className={`font-bold text-sm ${match.team1 === playerTeam ? 'text-yellow-400' : 'text-white'}`}>
          {team1Data?.code || '???'}
        </span>
        <span className="flex-1" />
        {match.score1 !== null && <span className="text-white/70">{match.score1}</span>}
        {match.winner === match.team1 && <span className="text-green-400">✓</span>}
      </div>
      {/* Team 2 */}
      <div className={`flex items-center gap-1 p-1 rounded ${
        match.winner === match.team2 ? 'bg-green-500/30' :
        match.winner && match.winner !== match.team2 ? 'opacity-50' : ''
      }`}>
        <span className={`font-bold text-sm ${match.team2 === playerTeam ? 'text-yellow-400' : 'text-white'}`}>
          {team2Data?.code || '???'}
        </span>
        <span className="flex-1" />
        {match.score2 !== null && <span className="text-white/70">{match.score2}</span>}
        {match.winner === match.team2 && <span className="text-green-400">✓</span>}
      </div>
    </div>
  );
};

// Tournament Bracket Screen
export const TournamentBracketScreen = memo(function TournamentBracketScreen({
  tournament,
  currentMatch,
  onPlayMatch,
  onAbandon,
  onBack,
}) {
  const { bracket, playerTeam, currentRound } = tournament;
  const playerTeamData = getTeamByName(playerTeam);

  return (
    <div className="min-h-screen wc-bg p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-4">
          <div className="text-4xl mb-1"><Emoji>🏆</Emoji></div>
          <h1 className="font-display text-2xl text-yellow-400">WORLD CUP</h1>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className="text-yellow-200 font-display">{playerTeamData?.code} - {playerTeam}</span>
          </div>
        </div>

        {/* Bracket */}
        <div className="game-card rounded-2xl p-4 mb-4" style={{ borderColor: 'rgba(234,179,8,0.2)' }}>
          <div className="grid grid-cols-7 gap-2 items-center">
            {/* QF Column */}
            <div className="col-span-2 space-y-2">
              <div className="text-center text-sm text-yellow-400/70 font-bold mb-2">QUARTER-FINALS</div>
              {bracket.quarterFinals.map((match, i) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  playerTeam={playerTeam}
                  isHighlighted={currentRound === 'quarterFinals' && !match.winner && (match.team1 === playerTeam || match.team2 === playerTeam)}
                />
              ))}
            </div>

            {/* SF Column */}
            <div className="col-span-2 space-y-8 py-8">
              <div className="text-center text-sm text-yellow-400/70 font-bold mb-2">SEMI-FINALS</div>
              {bracket.semiFinals.map((match, i) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  playerTeam={playerTeam}
                  isHighlighted={currentRound === 'semiFinals' && !match.winner && (match.team1 === playerTeam || match.team2 === playerTeam)}
                />
              ))}
            </div>

            {/* Connector lines would go here in a more complex implementation */}

            {/* Final Column */}
            <div className="col-span-2 py-16">
              <div className="text-center text-sm text-yellow-400/70 font-bold mb-2">FINAL</div>
              <MatchCard
                match={bracket.final}
                playerTeam={playerTeam}
                isHighlighted={currentRound === 'final' && !bracket.final.winner && (bracket.final.team1 === playerTeam || bracket.final.team2 === playerTeam)}
              />
            </div>

            {/* Trophy */}
            <div className="col-span-1 flex items-center justify-center">
              <div className="text-5xl"><Emoji>🏆</Emoji></div>
            </div>
          </div>
        </div>

        {/* Current Match Info */}
        {currentMatch && (
          <div className="game-card-inner rounded-2xl p-4 mb-4" style={{ borderColor: 'rgba(234,179,8,0.3)' }}>
            <div className="text-center">
              <div className="text-yellow-400 font-display text-sm mb-2">YOUR NEXT MATCH</div>
              <div className="font-display text-xl text-white mb-1">
                {currentMatch.roundName}
              </div>
              <div className="flex items-center justify-center gap-4 font-display text-2xl">
                <span>{playerTeamData?.code}</span>
                <span className="text-yellow-400">VS</span>
                <span>{currentMatch.opponentTeam?.code}</span>
              </div>
              <div className="text-white/60 text-sm mt-2">
                AI: <span className="capitalize">{AI_STRATEGIES[currentMatch.difficulty]?.name || currentMatch.difficulty}</span>
                {' '}{AI_STRATEGIES[currentMatch.difficulty]?.emoji || ''}
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3">
          {currentMatch ? (
            <button
              onClick={onPlayMatch}
              className="flex-1 py-4 rounded-2xl font-display text-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg"
            >
              <Emoji>🏏</Emoji> Play Match
            </button>
          ) : (
            <button
              onClick={onBack}
              className="flex-1 py-4 rounded-2xl font-display text-lg bg-gradient-to-r from-blue-500 to-blue-600 text-white border-b-4 border-blue-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg"
            >
              Continue
            </button>
          )}
          <button
            onClick={onAbandon}
            className="py-4 px-6 rounded-2xl font-display text-red-400 hover:bg-red-500/20 transition-all"
          >
            Abandon
          </button>
        </div>
        <button
          onClick={onBack}
          className="w-full mt-3 py-3 rounded-2xl font-display text-white/60 hover:text-white hover:bg-white/10 transition-all"
        >
          ← Back to Menu
        </button>
      </div>
    </div>
  );
});

// Pre-Match Screen
export const PreMatchScreen = memo(function PreMatchScreen({
  currentMatch,
  playerTeamData,
  onStart,
  onBack,
}) {
  return (
    <div className="min-h-screen wc-bg flex items-center justify-center p-4">
      <div className="game-card rounded-3xl p-8 max-w-md w-full shadow-2xl text-center" style={{ borderColor: 'rgba(234,179,8,0.3)' }}>
        <div className="text-yellow-400 font-display text-sm mb-2">
          <Emoji>🏆</Emoji> WORLD CUP {currentMatch.roundName.toUpperCase()}
        </div>

        <div className="flex items-center justify-center gap-6 my-8">
          <div>
            <div className="font-display text-4xl mb-2">{playerTeamData?.code}</div>
            <div className="text-white font-bold">{currentMatch.playerTeam}</div>
          </div>
          <div className="font-display text-3xl text-yellow-400">VS</div>
          <div>
            <div className="font-display text-4xl mb-2">{currentMatch.opponentTeam?.code}</div>
            <div className="text-white font-bold">{currentMatch.opponent}</div>
          </div>
        </div>

        <div className="game-card-inner rounded-xl p-4 mb-6">
          <div className="text-white/60 text-sm">AI Opponent</div>
          <div className="font-display text-xl text-white capitalize">
            {AI_STRATEGIES[currentMatch.difficulty]?.name || currentMatch.difficulty}
            {' '}{AI_STRATEGIES[currentMatch.difficulty]?.emoji || ''}
          </div>
          <div className="text-white/50 text-sm mt-1">3 Overs • 3 Wickets</div>
        </div>

        <button
          onClick={onStart}
          className="w-full py-4 px-6 rounded-2xl font-display text-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg mb-3"
        >
          <Emoji>🏏</Emoji> Start Match
        </button>

        <button
          onClick={onBack}
          className="w-full py-3 px-6 rounded-2xl font-display text-white/70 hover:text-white hover:bg-white/10 transition-all"
        >
          ← Back to Bracket
        </button>
      </div>
    </div>
  );
});

// World Cup Result Screen (after match)
export const WorldCupResultScreen = memo(function WorldCupResultScreen({
  playerWon,
  playerTeam,
  opponent,
  playerScore,
  opponentScore,
  roundName,
  isEliminated,
  isTournamentWon,
  onContinue,
}) {
  const playerTeamData = getTeamByName(playerTeam);
  const opponentTeamData = getTeamByName(opponent);

  if (isTournamentWon) {
    return (
      <div className="min-h-screen wc-bg flex items-center justify-center p-4">
        <div className="game-card rounded-3xl p-8 max-w-md w-full shadow-[0_0_60px_rgba(234,179,8,0.2)] text-center" style={{ borderColor: 'rgba(234,179,8,0.5)' }}>
          <div className="text-7xl mb-4 animate-bounce"><Emoji>🏆</Emoji></div>
          <h1 className="font-display text-4xl text-yellow-400 text-stroke mb-2">CHAMPION!</h1>
          <p className="text-yellow-100 text-lg mb-6">
            {playerTeam} wins the World Cup!
          </p>
          <div className="game-card-inner rounded-xl p-4 mb-6">
            <div className="text-white/80 text-sm">Final Score</div>
            <div className="font-display text-2xl text-white">
              {playerScore}/{opponentScore}
            </div>
            <div className="text-white/60 text-sm">vs {opponent}</div>
          </div>
          <button
            onClick={onContinue}
            className="w-full py-4 px-6 rounded-2xl font-display text-lg bg-gradient-to-r from-yellow-500 to-orange-500 text-black border-b-4 border-orange-800 active:translate-y-0.5 active:border-b-0 transition-all shadow-lg"
          >
            <Emoji>🎉</Emoji> Celebrate!
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen game-bg flex items-center justify-center p-4">
      <div className={`game-card rounded-3xl p-8 max-w-md w-full shadow-2xl text-center`} style={{ borderColor: playerWon ? 'rgba(74,222,128,0.3)' : 'rgba(239,68,68,0.3)' }}>
        <div className="text-6xl mb-4">
          {playerWon ? <Emoji>🎉</Emoji> : <Emoji>😢</Emoji>}
        </div>
        <h1 className={`font-display text-3xl text-stroke mb-2 ${playerWon ? 'text-green-400' : 'text-red-400'}`}>
          {playerWon ? 'VICTORY!' : 'DEFEATED'}
        </h1>
        <p className="text-white/70 text-sm mb-4">{roundName}</p>

        <div className="flex items-center justify-center gap-6 my-6">
          <div className={playerWon ? 'opacity-100' : 'opacity-50'}>
            <div className="font-display text-2xl">{playerTeamData?.code}</div>
            <div className="text-white font-bold text-sm">{playerScore}</div>
          </div>
          <div className="text-white/50 font-display">vs</div>
          <div className={!playerWon ? 'opacity-100' : 'opacity-50'}>
            <div className="font-display text-2xl">{opponentTeamData?.code}</div>
            <div className="text-white font-bold text-sm">{opponentScore}</div>
          </div>
        </div>

        {isEliminated ? (
          <div className="game-card-inner rounded-xl p-4 mb-6" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
            <div className="text-red-300 font-display">Tournament Over</div>
            <div className="text-white/60 text-sm">Better luck next time!</div>
          </div>
        ) : (
          <div className="game-card-inner rounded-xl p-4 mb-6" style={{ borderColor: 'rgba(74,222,128,0.3)' }}>
            <div className="text-green-300 font-display">Advancing!</div>
            <div className="text-white/60 text-sm">On to the next round...</div>
          </div>
        )}

        <button
          onClick={onContinue}
          className={`w-full py-4 px-6 rounded-2xl font-display text-lg transition-all shadow-lg ${
            playerWon
              ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white border-b-4 border-green-800 active:translate-y-0.5 active:border-b-0'
              : 'bg-gradient-to-r from-gray-500 to-gray-600 text-white border-b-4 border-gray-800 active:translate-y-0.5 active:border-b-0'
          }`}
        >
          {isEliminated ? 'Back to Menu' : 'Continue'}
        </button>
      </div>
    </div>
  );
});
