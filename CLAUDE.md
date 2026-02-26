# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (default port 3000, may shift to 3001/3002 on conflict)
npm run build      # Production build with code splitting
npm run preview    # Preview built output
npm run analyze    # Build in analyze mode
```

No test suite exists in this project.

## Architecture

**Cricket Tactics** is a turn-based cricket game where players pick from 6 elements (Blitz, Guard, Pace, Force, Aim, Trick) in a circular rock-paper-scissors mechanic. Same element = Wicket; clockwise distance 1/2/3/4/5 = 6/4/2/1/0 runs.

**Stack:** React 18 + Vite 5, TailwindCSS, Framer Motion, Firebase (Auth + Realtime DB + Firestore)

### File Map

| File | Role |
|------|------|
| `src/App.jsx` | Top-level routing, auth state, game mode switching, lazy modal imports |
| `src/firebase.js` | Auth, Firestore user profiles/leaderboard, Realtime DB multiplayer rooms, WebRTC signaling |
| `src/firebase-ranked.js` | Ranked matchmaking sessions |
| `src/utils/gameLogic.js` | Pure functions: `ELEMENTS`, outcome matrix, `getOutcome()`, `calculateResult()`, `OVERS_OPTIONS` |
| `src/utils/aiStrategies.js` | 3 AI strategies (`analyst`/`tactician`/`predator`), exported as `AI_STRATEGIES` + `getSmartAIMove()` |
| `src/utils/powerups.js` | 28 powerups across batting/bowling roles + 4 rarities, `getPowerupsForRole()` |
| `src/utils/mmrCalculation.js` | ELO-style MMR system |
| `src/utils/worldCupConfig.js` | 16-team tournament structure |
| `src/hooks/useGameState.js` | `useSinglePlayerGame()` — all single-player state, buff system, AI interaction; `useToss()` |
| `src/hooks/useMultiplayerRoom.js` | Casual multiplayer room state via Firebase `onValue` listeners |
| `src/hooks/useMatchmaking.js` | Ranked queue + opponent finding |
| `src/hooks/useWorldCup.js` | Tournament bracket state |
| `src/hooks/useShop.js` | Powerup shop + sparks economy |
| `src/components/Screens.jsx` | All screen components: Menu, GameSettings, Toss, Playing, InningsBreak, Result (+ Multi variants) |
| `src/components/GameComponents.jsx` | ElementGrid, Scoreboard, ResultPopup, HistoryBar, SparkBar, ShopModal, ChallengeBox |
| `src/components/Icons.jsx` | `ElementIcon(name)`, outcome icons, Material Symbol wrappers |
| `src/components/Motion.jsx` | Framer Motion exports, animation presets |
| `src/components/WorldCupScreens.jsx` | Tournament bracket and team selection screens |
| `src/components/RankedComponents.jsx` | Queue status, MMR display |
| `src/index.css` | Custom CSS: `.brawl-gradient`, `.glossy-card`, `.game-bg`, `.sphere-*`, `.text-stroke` |

### Game Modes

- **Single Player** — vs AI (Easy/Medium/Hard), managed entirely in `useSinglePlayerGame`
- **Casual Multiplayer** — room code join, synced via Realtime DB `rooms/{roomCode}`
- **Ranked** — matchmaking queue, MMR tracking, Firestore sessions
- **World Cup** — 16-team bracket tournament

### State & Data Flow

`App.jsx` holds top-level auth/mode state. Each mode uses its own hook (`useSinglePlayerGame`, `useMultiplayerRoom`, `useMatchmaking`, `useWorldCup`). Game results flow back to `App.jsx` via callbacks that call Firebase to update Firestore stats.

**Multiplayer Room DB shape:**
```
rooms/{roomCode}/
  host: { name, element, ready, pendingPowerup }
  guest: { name, element, ready, pendingPowerup }
  gameState: 'waiting' | 'lobby' | 'playing' | 'finished'
  currentInnings, battingTeam, score, wickets, balls, target, maxBalls, maxWickets
  toss: { hostChoice, result, winner, battingChoice, isFlipping }
  voice: { offer, answer, hostCandidates, guestCandidates }
```

### Buff System (`activeBuffsRef` in `useGameState.js`)

All powerup effects are tracked in `activeBuffsRef`. Apply priority per ball: `freeHit → dotShield → tripleRuns → doubleRuns`. Counters decrement after use; boolean flags clear after each ball.

```js
{
  freeHitBalls: 0, doubleRuns: false, tripleRuns: false, dotShield: false,
  trap: 0, halfRuns: 0, runCap: 0, doubleWicket: false,
  boundaryOnly: 0, tierUp: 0, tierDown: 0, blindSpots: [], sixSense: 0, wicketSense: 0
}
```

### Combo Challenge System

Files: `comboChallenges.js` (logic), `useComboChallenges.js` (hook), `ChallengeBox` in `GameComponents.jsx`. Displays 6 active tasks (2 per tier: easy/med/hard); completed tasks animate out and are replaced. `outcomeHistory` tracks `'W'/'0'/'1'/'2'/'4'/'6'` per ball. Works in all modes; multiplayer challenges are independent per player with rewards stored as `bonus_runs` in Firebase.

## Key Gotchas

- **Windows flag emojis** don't render — use `team.code` (e.g., `"IND"`) instead of `team.flag`
- **react-icons/gi is case-sensitive**: `GiCoinflip` not `GiCoinFlip`; several medal icons don't exist (GiBronzeMedal, GiSilverMedal, GiGoldMedal, GiGem) — use GiMedal, GiRibbonMedal, GiStarMedal, GiFireGem
- **Refs + state**: Refs (e.g., `playerHistoryRef`, `activeBuffsRef`) don't trigger re-renders. Keep a parallel state variable when the UI needs the data
- **Mounted guard**: Firebase listeners fire after unmount. Use a `mountedRef` + safe setState wrapper in async hooks
- **`isLeavingRef`**: Set before intentional disconnect to distinguish from crash in `onDisconnect` handlers
- **Vite config strips `console`/`debugger`** in production builds (`esbuild.drop`)
- **Fonts**: Luckiest Guy (`font-display`) for headings, Inter (`font-body`) for body text, Material Symbols Outlined for icons

## Build Config Notes

- Code splitting: `react-vendor` and `firebase-vendor` manual chunks in `vite.config.js`
- `chunkSizeWarningLimit: 500`, minified with esbuild
- Mobile: `overscroll-behavior: none` in `index.css` prevents iOS pull-to-refresh
- Firebase region: `asia-southeast1`
