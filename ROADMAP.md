# Cricket Tactics - Development Roadmap

## Current Version: 2.0.0
Features implemented:
- Single player vs AI (Easy/Medium/Hard)
- Multiplayer with room codes (Casual)
- Ranked multiplayer with MMR system
- Voice chat
- Leaderboard (by Wins and by MMR)
- User profiles with stats
- Tutorial
- Ads integration

---

## Priority 1: High Impact

### Match History
- Store last 20-50 matches per user in Firestore
- Display opponent name, scores, MMR change
- Link to view match details

### Sound Effects & Music
- Ball hit sounds, wicket fall, victory/defeat jingles
- Background music with volume controls
- Use Web Audio API or Howler.js
- Mute toggle in settings

### Friends System
- Add/accept friend requests
- See friends online status
- Invite friends to casual matches
- Friends list in profile

### Ranked Seasons
- Monthly/quarterly seasons with MMR soft reset
- End-of-season rewards based on peak rank
- Placement matches at season start (5-10 games)
- Season history display

---

## Priority 2: Medium Impact

### PWA / Offline Support
- Add service worker for offline capability
- "Install app" prompt for mobile
- Cache game assets
- Offline single player mode

### Quick Reactions/Emotes
- 4-6 emotes during matches
- Examples: "Good shot!", "Nice!", "GG", "Oops!"
- Cooldown to prevent spam
- Toggle to mute opponent emotes

### Disconnect Handling (Ranked)
- 60 second timeout for disconnection
- Auto-forfeit on timeout
- Reconnect window within timeout period
- Abandon penalty (temp queue ban)

### Match Replay
- Store element selections per ball
- Allow watching past matches
- Learn from mistakes
- Share replay links

---

## Priority 3: Code Quality

### Error Boundaries
- Add React error boundaries to prevent full app crashes
- Graceful error display with retry option
- Error reporting/logging

### Loading States
- Skeleton loaders instead of spinners
- Progressive loading for large data
- Better feedback during network operations

### TypeScript Migration
- Convert to TypeScript for better maintainability
- Add type definitions for Firebase data
- Improve IDE autocomplete

---

## Quick Wins (Low Effort, Good Impact)

| Feature | Description |
|---------|-------------|
| Sound effects | Add basic audio feedback |
| Skeleton loaders | Replace spinners with skeletons |
| Share match result | Share button on result screen |
| Rematch button | Quick rematch for casual games |
| Daily login streak | Track consecutive days played |

---

## Future Ideas (Backlog)

- Tournament mode
- Spectator mode
- Custom avatars/cosmetics
- Battle pass system
- Chat during matches (text)
- Practice mode against specific elements
- Dark/light theme toggle
- Accessibility improvements
- Anti-smurf measures for ranked
- Rank decay for inactivity

---

## Technical Debt

- [ ] Remove any remaining console.log statements
- [ ] Optimize bundle size
- [ ] Add comprehensive error handling
- [ ] Implement retry logic for Firebase operations
- [ ] Add unit tests for game logic
- [ ] Add E2E tests for critical flows

---

*Last updated: January 2026*
