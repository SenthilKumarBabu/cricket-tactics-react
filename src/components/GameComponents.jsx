import { memo, Fragment, useState, useRef, useCallback } from 'react';
import { ELEMENTS, ELEMENT_MAP, OUTCOME_STYLES } from '../utils/gameLogic';
import { ElementIcon, OUTCOME_ICONS, GiCricketBat } from './Icons';
import { motion, AnimatePresence, resultReveal, staggerContainer, staggerItem, useConfettiParticles } from './Motion';
import { getPowerupsForRole, RARITY_STYLES, RARITY_ORDER } from '../utils/powerups';

// Circular Element Button
const CircleButton = memo(function CircleButton({
  element,
  onClick,
  disabled,
  selected,
  focused,
  dimmed,
  style
}) {
  const isDisabled = disabled || dimmed;
  return (
    <motion.button
      onClick={() => onClick(element.name)}
      disabled={isDisabled}
      style={style}
      className={`
        absolute w-14 h-14 rounded-full bg-gradient-to-br ${element.color}
        ${isDisabled && !focused ? 'opacity-30 cursor-not-allowed' : ''}
        ${selected ? 'ring-4 ring-white z-20' : ''}
        ${focused ? 'ring-4 ring-yellow-300 z-20' : ''}
        transition-all duration-200 flex flex-col items-center justify-center shadow-lg border-2 border-white/40
      `}
      whileHover={isDisabled ? {} : { scale: 1.1, boxShadow: '0 0 15px rgba(255,255,255,0.3)' }}
      whileTap={isDisabled ? {} : { scale: 0.95 }}
      animate={
        focused
          ? { scale: [1, 1.12, 1], boxShadow: ['0 0 0px rgba(250,204,21,0)', '0 0 22px rgba(250,204,21,0.8)', '0 0 0px rgba(250,204,21,0)'] }
          : selected
            ? { scale: 1.1, boxShadow: '0 0 20px rgba(255,255,255,0.4)' }
            : { scale: 1, boxShadow: '0 0 0px rgba(255,255,255,0)' }
      }
      transition={focused ? { duration: 1, repeat: Infinity } : { type: 'spring', stiffness: 400, damping: 17 }}
    >
      <ElementIcon name={element.name} size={22} className="text-white drop-shadow-lg" />
      <span className="text-[10px] font-bold drop-shadow mt-0.5">{element.name}</span>
    </motion.button>
  );
});

// Element Cycle Selection - circular formation
export const ElementGrid = memo(function ElementGrid({
  onSelect,
  disabled,
  selectedElement,
  focusElement,
  disabledElements = [],
}) {
  const radius = 95;
  const centerX = 130;
  const centerY = 110;
  const buttonSize = 24;

  const getPosition = (index) => {
    const angle = (-90 + index * 60) * (Math.PI / 180);
    return {
      left: centerX + radius * Math.cos(angle) - buttonSize,
      top: centerY + radius * Math.sin(angle) - buttonSize,
    };
  };

  return (
    <div className="space-y-2">
      <div className="relative mx-auto" style={{ width: 260, height: 230 }}>
        {/* Center text */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-yellow-400 text-sm font-bold">6</div>
            <div className="text-white/40 text-sm">clockwise</div>
          </div>
        </div>

        {/* Curved arrows between elements */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 260 230">
          <defs>
            <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
              <polygon points="0 0, 6 3, 0 6" fill="#facc15" />
            </marker>
          </defs>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const startAngle = (-90 + i * 60 + 25) * (Math.PI / 180);
            const endAngle = (-90 + (i + 1) * 60 - 25) * (Math.PI / 180);
            const arcRadius = 70;
            const x1 = centerX + arcRadius * Math.cos(startAngle);
            const y1 = centerY + arcRadius * Math.sin(startAngle);
            const x2 = centerX + arcRadius * Math.cos(endAngle);
            const y2 = centerY + arcRadius * Math.sin(endAngle);

            return (
              <path
                key={i}
                d={`M ${x1} ${y1} A ${arcRadius} ${arcRadius} 0 0 1 ${x2} ${y2}`}
                fill="none"
                stroke="#facc15"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
                opacity="0.6"
              />
            );
          })}
        </svg>

        {/* Element buttons with staggered entrance */}
        <motion.div variants={staggerContainer} initial="initial" animate="animate">
          {ELEMENTS.map((el, idx) => (
            <motion.div key={el.name} variants={staggerItem}>
              <CircleButton
                element={el}
                onClick={onSelect}
                disabled={disabled || disabledElements.includes(el.name)}
                selected={selectedElement === el.name}
                focused={focusElement === el.name}
                dimmed={(!!focusElement && focusElement !== el.name) || disabledElements.includes(el.name)}
                style={getPosition(idx)}
              />
            </motion.div>
          ))}
        </motion.div>
      </div>

      <div className="text-center text-sm text-white/50">
        Tap to select &bull; Arrow shows SIX direction
      </div>
    </div>
  );
});

// Keep ElementButton export for backwards compatibility
export const ElementButton = CircleButton;

// History Bar — outcome bubbles strip + expandable match log
const OUTCOME_COLORS = { W: 'text-red-400', '0': 'text-white/40', '1': 'text-white', '2': 'text-green-400', '4': 'text-yellow-400', '6': 'text-yellow-300' };
const OUTCOME_BUBBLE = {
  W:   'bg-red-500 text-white shadow-red-500/40',
  '0': 'bg-white/10 text-white/30',
  '1': 'bg-slate-600 text-white/80',
  '2': 'bg-blue-500 text-white shadow-blue-500/40',
  '4': 'bg-green-500 text-white shadow-green-500/40',
  '6': 'bg-yellow-400 text-slate-900 shadow-yellow-400/50',
};

export const HistoryBar = memo(function HistoryBar({ playerHistory, aiHistory, outcomeHistory = [], powerupHistory = [], aiPowerupHistory = [], playerIsBatting = true }) {
  const [open, setOpen] = useState(false);
  const scrollRef = useRef(null);
  if (playerHistory.length === 0) return null;

  return (
    <>
      {/* Compact strip — scrollable outcome bubbles */}
      <div className="mb-2 relative">
        <div
          ref={scrollRef}
          className="flex items-end gap-2 overflow-x-auto px-1 pt-3 pb-1"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          onClick={() => setOpen(true)}
        >
          {playerHistory.map((el, i) => {
            const outcome = outcomeHistory[i] || '0';
            const playerPowerups = Array.isArray(powerupHistory[i]) ? powerupHistory[i] : (powerupHistory[i] ? [powerupHistory[i]] : []);
            const aiPowerup = aiPowerupHistory[i];
            const aiEl = aiHistory[i];
            const isLast = i === playerHistory.length - 1;
            // Batsman always on left dot, bowler on right dot
            const batDotColor = playerIsBatting ? ELEMENT_MAP[el]?.color : ELEMENT_MAP[aiEl]?.color;
            const bowlDotColor = playerIsBatting ? ELEMENT_MAP[aiEl]?.color : ELEMENT_MAP[el]?.color;

            return (
              <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1.5 cursor-pointer">
                {/* Outcome bubble with optional powerup badges */}
                <div className="relative">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-base font-black shadow-lg ${OUTCOME_BUBBLE[outcome] || 'bg-white/10 text-white/30'} ${isLast ? 'ring-2 ring-white/50 ring-offset-1 ring-offset-transparent' : ''}`}>
                    {outcome === '0' ? '·' : outcome}
                  </div>
                  {/* Player powerup badges — top-left, stacked */}
                  {playerPowerups.length > 0 && (
                    <div className="absolute -top-2 -left-2 flex flex-col items-start gap-px">
                      {playerPowerups.slice(0, 2).map((p, pi) => (
                        <span key={pi} className="text-xs leading-none drop-shadow">{p.icon}</span>
                      ))}
                    </div>
                  )}
                  {/* AI powerup badge — top-right */}
                  {aiPowerup && (
                    <span className="absolute -top-2 -right-2 text-xs leading-none drop-shadow opacity-75">{aiPowerup.icon}</span>
                  )}
                </div>
                {/* Dots: batsman left (cyan), bowler right (orange) */}
                <div className="flex gap-1">
                  <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${batDotColor || 'from-white/20 to-white/10'} border border-cyan-300/50`} />
                  <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${bowlDotColor || 'from-white/20 to-white/10'} border border-orange-300/50`} />
                </div>
              </div>
            );
          })}

          {/* Expand button at end */}
          <div className="flex-shrink-0 w-9 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center cursor-pointer">
            <span className="material-symbols-outlined text-white/30" style={{ fontSize: 16 }}>more_horiz</span>
          </div>
        </div>
      </div>

      {/* Full match log modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.88, opacity: 0, y: 20 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="game-card rounded-3xl p-4 max-w-sm w-full shadow-2xl max-h-[82vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-display text-white tracking-wide">Match Log</h3>
                  <p className="text-xs text-white/40 mt-0.5">{playerHistory.length} ball{playerHistory.length !== 1 ? 's' : ''} · {powerupHistory.reduce((s, p) => s + (Array.isArray(p) ? p.length : p ? 1 : 0), 0) + aiPowerupHistory.filter(Boolean).length} powerup{powerupHistory.reduce((s, p) => s + (Array.isArray(p) ? p.length : p ? 1 : 0), 0) + aiPowerupHistory.filter(Boolean).length !== 1 ? 's' : ''}</p>
                </div>
                <button onClick={() => setOpen(false)} className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white/50 active:bg-white/20">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>close</span>
                </button>
              </div>

              {/* Ball rows */}
              <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0">
                {playerHistory.map((el, i) => {
                  const outcome = outcomeHistory[i] || '';
                  const playerPowerups = Array.isArray(powerupHistory[i]) ? powerupHistory[i] : (powerupHistory[i] ? [powerupHistory[i]] : []);
                  const aiPowerup = aiPowerupHistory[i];
                  const aiEl = aiHistory[i];
                  const isLast = i === playerHistory.length - 1;
                  // Batsman on left, bowler on right
                  const batEl = playerIsBatting ? el : aiEl;
                  const bowlEl = playerIsBatting ? aiEl : el;

                  return (
                    <Fragment key={i}>
                      {/* Over divider every 6 balls */}
                      {i > 0 && i % 6 === 0 && (
                        <div className="flex items-center gap-2 py-1">
                          <div className="flex-1 h-px bg-white/10" />
                          <span className="text-[10px] text-white/25 font-medium">OVER {Math.floor(i / 6)}</span>
                          <div className="flex-1 h-px bg-white/10" />
                        </div>
                      )}

                      <div className={`rounded-2xl px-3 py-2 ${isLast ? 'bg-white/10 ring-1 ring-white/20' : 'bg-white/[0.03]'}`}>
                        {/* Main row: batsman → outcome ← bowler */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-white/25 w-4 shrink-0">{i + 1}</span>

                          {/* Batsman (left) */}
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <div className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center bg-gradient-to-br ${ELEMENT_MAP[batEl]?.color || ''} border border-cyan-400/40`}>
                              <ElementIcon name={batEl} size={13} className="text-white" />
                            </div>
                            <span className="text-xs text-cyan-300/70 font-medium truncate">{batEl}</span>
                          </div>

                          {/* Outcome bubble */}
                          <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sm font-black shadow-lg ${OUTCOME_BUBBLE[outcome] || 'bg-white/10 text-white/30'}`}>
                            {outcome === '0' ? '·' : outcome}
                          </div>

                          {/* Bowler (right) */}
                          <div className="flex items-center gap-1.5 flex-1 min-w-0 justify-end">
                            <span className="text-xs text-orange-300/70 font-medium truncate">{bowlEl}</span>
                            <div className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center bg-gradient-to-br ${ELEMENT_MAP[bowlEl]?.color || ''} border border-orange-400/40`}>
                              {bowlEl && <ElementIcon name={bowlEl} size={13} className="text-white" />}
                            </div>
                          </div>
                        </div>

                        {/* Powerup sub-rows */}
                        {(playerPowerups.length > 0 || aiPowerup) && (
                          <div className="mt-1.5 pl-6 border-t border-white/5 pt-1.5 space-y-1.5">
                            {playerPowerups.map((p, pi) => (
                              <div key={pi} className="flex items-start gap-1.5">
                                <span className="text-sm leading-none mt-0.5 shrink-0">{p.icon}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1">
                                    <span className="text-xs text-cyan-300/70 font-medium">{p.name}</span>
                                    <span className="text-[10px] text-white/20 uppercase tracking-wide">{p.rarity}</span>
                                  </div>
                                  {p.desc && <p className="text-[10px] text-white/35 leading-tight mt-0.5">{p.desc}</p>}
                                </div>
                              </div>
                            ))}
                            {aiPowerup && (
                              <div className="flex items-start gap-1.5">
                                <span className="text-sm leading-none mt-0.5 shrink-0">{aiPowerup.icon}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1">
                                    <span className="text-xs text-orange-300/70 font-medium">AI: {aiPowerup.name}</span>
                                    <span className="text-[10px] text-white/20 uppercase tracking-wide">{aiPowerup.rarity}</span>
                                  </div>
                                  {aiPowerup.desc && <p className="text-[10px] text-white/35 leading-tight mt-0.5">{aiPowerup.desc}</p>}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});


// Cricket Animation — shown when both players have picked, before result popup
// Side-view pitch: batsman on left, bowler on right, ball animated by outcome
export const CricketAnimation = memo(function CricketAnimation({ outcome, rawOutcome, hideLabel = false, positionBottom = false }) {
  // outcome = buffed result (for label/score display)
  // rawOutcome = pre-buff shot (for ball trajectory animation)
  const trajectoryOutcome = rawOutcome || outcome;
  const isWicket = outcome === 'W';
  const runs = isWicket ? null : parseInt(outcome, 10);

  const outcomeText = isWicket ? 'WICKET!'
    : runs === 6 ? 'SIX!'
    : runs === 4 ? 'FOUR!'
    : runs === 2 ? '2 RUNS'
    : runs === 1 ? '1 RUN'
    : 'DOT BALL';

  const outcomeColor = isWicket ? '#ef4444'
    : runs >= 6 ? '#facc15'
    : runs >= 4 ? '#22c55e'
    : runs >= 1 ? '#60a5fa'
    : '#94a3b8';

  const D = 1.5; // total animation duration (seconds)

  // Ball trajectory: bowler release (x=255,y=77) → batsman (x=87,y=77) → outcome path
  // After impact the ball goes in different directions per outcome
  const ballKF = {
    'W': { cx: [255, 87, 62, 38],    cy: [77, 77, 77, 77],    t: [0, 0.38, 0.65, 0.90] }, // through bat, hits stumps
    '6': { cx: [255, 87, 295, 420],  cy: [77, 77, 30, -10],   t: [0, 0.38, 0.65, 0.90] }, // high arc back over bowler
    '4': { cx: [255, 87, 295, 430],  cy: [77, 77, 75, 76],    t: [0, 0.38, 0.65, 0.90] }, // races back past bowler along ground
    '2': { cx: [255, 87, 160, 185],  cy: [77, 77, 100, 108],  t: [0, 0.38, 0.65, 0.90] }, // deflects into outfield
    '1': { cx: [255, 87, 135, 150],  cy: [77, 77, 96, 102],   t: [0, 0.38, 0.65, 0.90] }, // drops nearby, quick single
    '0': { cx: [255, 87, 88, 90],    cy: [77, 77, 92, 98],    t: [0, 0.38, 0.62, 0.90] }, // blocked, drops at feet
  }[trajectoryOutcome] ?? { cx: [255, 87], cy: [77, 77], t: [0, 0.38] };

  // Bat arm: shoulder at (68, 62). At rest arm goes to (82, 72).
  // On swing: arm raises to (60, 50) then follows through to (72, 50)
  // Bat blade extends ~16px beyond arm in same direction.
  const armKF = isWicket
    ? { x2: [82, 82, 84],       y2: [72, 72, 73],        t: [0, 0.50, 0.90] }          // no swing
    : { x2: [82, 82, 56, 68],   y2: [72, 72, 48, 50],    t: [0, 0.28, 0.42, 0.60] };   // backswing → hit → follow-through

  const batKF = isWicket
    ? { x2: [95, 95, 97],       y2: [80, 80, 81],        t: [0, 0.50, 0.90] }
    : { x2: [95, 95, 48, 64],   y2: [80, 80, 40, 43],    t: [0, 0.28, 0.42, 0.60] };

  // Bowler arm: starts raised (272, 38), swings down to release at (262, 70)
  const bowlerArmKF = {
    x2: [272, 264, 260],
    y2: [38,  60,  72],
    t:  [0,   0.25, 0.38],
  };

  return (
    <motion.div
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: D, times: [0, 0.7, 1], ease: 'easeInOut' }}
      className={`fixed inset-0 z-50 flex ${positionBottom ? 'items-end pb-[36vh]' : 'items-center'} justify-center pointer-events-none`}
    >
      {/* Dark backdrop — separates animation from game UI behind it */}
      <div className="absolute inset-0 bg-black/55" />

      <div className="flex flex-col items-center gap-4 relative">
        {/* Outcome label — hidden in simultaneous mode (popup shows it instead) */}
        {!hideLabel && (
          <motion.div
            className="font-display text-5xl leading-none"
            style={{ color: outcomeColor, textShadow: `0 0 32px ${outcomeColor}88` }}
            animate={{ opacity: [0, 0, 1, 1, 0.7], scale: [0.7, 0.7, 1.15, 1.05, 1.0] }}
            transition={{ duration: D, times: [0, 0.34, 0.48, 0.70, 0.95] }}
          >
            {outcomeText}
          </motion.div>
        )}

        {/* SVG Cricket Scene — larger display */}
        <div
          className="rounded-2xl overflow-hidden border border-white/20 shadow-2xl"
          style={{ background: 'rgba(5, 5, 20, 0.90)' }}
        >
          <svg width="480" height="165" viewBox="0 0 340 118">
            {/* Sky */}
            <rect x="0" y="0" width="340" height="82" fill="#0d0d2b" />
            {/* Ground */}
            <rect x="0" y="82" width="340" height="36" fill="#1a3a10" />
            {/* Outfield lighter strip */}
            <rect x="0" y="82" width="340" height="6" fill="#2a5218" />

            {/* Pitch strip */}
            <rect x="38" y="70" width="264" height="14" fill="#c4a24a" rx="2" />
            {/* Pitch shadow */}
            <rect x="38" y="82" width="264" height="3" fill="#8a6e2a" opacity="0.4" />

            {/* Crease lines */}
            <line x1="82"  y1="66" x2="82"  y2="88" stroke="white" strokeWidth="1.5" opacity="0.55" />
            <line x1="258" y1="66" x2="258" y2="88" stroke="white" strokeWidth="1.5" opacity="0.55" />

            {/* Left stumps (batsman end) */}
            <rect x="74"  y="60" width="2.5" height="20" fill="#f0dca0" />
            <rect x="78.5" y="60" width="2.5" height="20" fill="#f0dca0" />
            <rect x="83"  y="60" width="2.5" height="20" fill="#f0dca0" />
            {/* Bails */}
            <rect x="73"  y="58" width="14" height="2.5" fill="#f0dca0" rx="1.2" />

            {/* Right stumps (bowling end) */}
            <rect x="253"  y="60" width="2.5" height="20" fill="#f0dca0" />
            <rect x="257.5" y="60" width="2.5" height="20" fill="#f0dca0" />
            <rect x="262"  y="60" width="2.5" height="20" fill="#f0dca0" />
            {/* Bails */}
            <rect x="252"  y="58" width="14" height="2.5" fill="#f0dca0" rx="1.2" />

            {/* ── BATSMAN (left side) ── */}
            {/* Shadow */}
            <ellipse cx="68" cy="85" rx="10" ry="3" fill="black" opacity="0.3" />
            {/* Helmet */}
            <path d="M61 46 Q68 37 75 46 Z" fill="#1e3a8a" />
            <path d="M61 46 Q68 38 75 46" fill="none" stroke="#3b5fd4" strokeWidth="1.5" />
            {/* Head */}
            <circle cx="68" cy="47" r="6.5" fill="#e8a87c" />
            {/* Body (blue kit) */}
            <line x1="68" y1="53" x2="68" y2="70" stroke="#1e3a8a" strokeWidth="5" strokeLinecap="round" />
            {/* Legs (whites) */}
            <line x1="68" y1="70" x2="62" y2="83" stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="68" y1="70" x2="74" y2="83" stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />
            {/* Off arm — animated bat swing */}
            <motion.line
              x1="68" y1="62"
              animate={{ x2: armKF.x2, y2: armKF.y2 }}
              initial={{ x2: armKF.x2[0], y2: armKF.y2[0] }}
              transition={{ duration: D, times: armKF.t, ease: 'easeInOut' }}
              stroke="#e8a87c" strokeWidth="3" strokeLinecap="round"
            />
            {/* Bat blade */}
            <motion.line
              animate={{ x1: armKF.x2, y1: armKF.y2, x2: batKF.x2, y2: batKF.y2 }}
              initial={{ x1: armKF.x2[0], y1: armKF.y2[0], x2: batKF.x2[0], y2: batKF.y2[0] }}
              transition={{ duration: D, times: armKF.t, ease: 'easeInOut' }}
              stroke="#c8965a" strokeWidth="6" strokeLinecap="round"
            />

            {/* ── BOWLER (right side) ── */}
            {/* Shadow */}
            <ellipse cx="272" cy="85" rx="10" ry="3" fill="black" opacity="0.3" />
            {/* Head */}
            <circle cx="272" cy="47" r="6.5" fill="#e8a87c" />
            {/* Body (red kit) */}
            <line x1="272" y1="53" x2="272" y2="70" stroke="#991b1b" strokeWidth="5" strokeLinecap="round" />
            {/* Legs */}
            <line x1="272" y1="70" x2="266" y2="83" stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="272" y1="70" x2="278" y2="83" stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />
            {/* Bowling arm — swings down from raised to release */}
            <motion.line
              x1="272" y1="60"
              animate={{ x2: bowlerArmKF.x2, y2: bowlerArmKF.y2 }}
              initial={{ x2: bowlerArmKF.x2[0], y2: bowlerArmKF.y2[0] }}
              transition={{ duration: D * 0.44, ease: 'easeIn' }}
              stroke="#e8a87c" strokeWidth="3" strokeLinecap="round"
            />

            {/* ── BALL ── */}
            <motion.circle
              r="5.5"
              fill="#cc2200"
              stroke="#881500"
              strokeWidth="1"
              animate={{ cx: ballKF.cx, cy: ballKF.cy }}
              initial={{ cx: ballKF.cx[0], cy: ballKF.cy[0] }}
              transition={{ duration: D * 0.88, times: ballKF.t, ease: 'linear' }}
            />
            {/* Seam line on ball (decorative) */}
            <motion.path
              animate={{
                d: ballKF.cx.map((x, i) => `M${x - 2} ${ballKF.cy[i] - 3} Q${x + 3} ${ballKF.cy[i]} ${x - 2} ${ballKF.cy[i] + 3}`)
              }}
              initial={{ d: `M${ballKF.cx[0] - 2} ${ballKF.cy[0] - 3} Q${ballKF.cx[0] + 3} ${ballKF.cy[0]} ${ballKF.cx[0] - 2} ${ballKF.cy[0] + 3}` }}
              transition={{ duration: D * 0.88, times: ballKF.t, ease: 'linear' }}
              stroke="#ffaaaa" strokeWidth="1" fill="none" opacity="0.6"
            />

            {/* Impact shockwave at batsman position */}
            <motion.circle
              cx="87" cy="77"
              fill="none"
              stroke={outcomeColor}
              strokeWidth="2.5"
              initial={{ r: 4, opacity: 0 }}
              animate={{ r: [4, 4, 36], opacity: [0, 0.9, 0] }}
              transition={{ duration: D, times: [0, 0.41, 0.78] }}
            />

            {/* Wicket flash — stumps glow red when bowled */}
            {isWicket && (
              <motion.rect
                x="71" y="56" width="18" height="26"
                fill="#ef4444"
                rx="2"
                animate={{ opacity: [0, 0, 0.85, 0] }}
                transition={{ duration: D, times: [0, 0.68, 0.76, 0.92] }}
              />
            )}

            {/* Six — ball glow trail */}
            {outcome === '6' && (
              <motion.circle
                r="10"
                fill={outcomeColor}
                initial={{ cx: ballKF.cx[0], cy: ballKF.cy[0], opacity: 0 }}
                animate={{
                  cx: ballKF.cx,
                  cy: ballKF.cy,
                  opacity: [0, 0, 0.4, 0],
                }}
                transition={{ duration: D * 0.88, times: ballKF.t }}
              />
            )}
          </svg>
        </div>
      </div>
    </motion.div>
  );
});

// Outcome popup display duration (seconds) — uniform for consistent feel
const OUTCOME_DURATION = 1.5;

// Result Popup Overlay — auto-fading centered overlay with tiered timing
// Shows outcome + element matchup, and optionally a reward badge if a challenge completed
// topSlide=true: popup slides down from top (simultaneous mode — animation shows at bottom)
export const ResultPopup = memo(function ResultPopup({ outcome, myElement, oppElement, rewardToast, topSlide = false }) {
  // Capture rewardToast at mount so it persists through the full animation
  // even after the parent clears the state
  const rewardRef = useRef(rewardToast);
  if (rewardToast) rewardRef.current = rewardToast;
  const reward = rewardRef.current;

  // Lock position at mount — prevents jumping if showClash flips during lifetime
  const [atTop] = useState(topSlide);

  const style = OUTCOME_STYLES[outcome] ?? {
    gradient: 'from-purple-500 to-fuchsia-500',
    bg: 'bg-purple-500',
    text: 'text-white',
  };
  const outcomeInfo = OUTCOME_ICONS[outcome] ?? { Icon: null, label: `${outcome} Runs! ✨` };
  const OutcomeIcon = outcomeInfo?.Icon;
  const isBig = outcome === '6' || outcome === 'W';
  const isMedium = outcome === '4';
  const duration = OUTCOME_DURATION;

  return (
    <div className={`fixed inset-0 z-50 flex ${atTop ? 'items-start pt-[18vh]' : 'items-center'} justify-center pointer-events-none`}>
      {/* Backdrop flash */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, isBig ? 0.35 : 0.15, 0] }}
        transition={{ duration: duration * 0.6, ease: 'easeOut' }}
        style={{ backgroundColor: outcome === 'W' ? '#dc2626' : outcome === '6' ? '#eab308' : '#000' }}
      />

      {/* Popup card */}
      <motion.div
        initial={atTop ? { opacity: 0, y: -60 } : { scale: 0.3, opacity: 0, y: 30 }}
        animate={atTop
          ? { opacity: [0, 1, 1, 0], y: [-60, 0, 0, -8] }
          : {
              scale: [0.3, isBig ? 1.15 : isMedium ? 1.05 : 1, isBig ? 1.05 : 1, 0.85],
              opacity: [0, 1, 1, 0],
              y: [30, 0, 0, -15],
            }
        }
        transition={{
          duration,
          times: [0, 0.15, 0.7, 1],
          ease: 'easeInOut',
        }}
        className="bg-black/80 backdrop-blur-xl rounded-3xl p-5 text-center border border-white/30 shadow-2xl max-w-xs w-full mx-4"
      >
        {/* Outcome label */}
        <motion.div
          className={`text-3xl font-black py-3 px-4 rounded-xl mb-3 bg-gradient-to-r ${style.gradient} flex items-center justify-center gap-2`}
          animate={isBig ? { scale: [1, 1.1, 1] } : {}}
          transition={isBig ? { repeat: 2, duration: 0.3, delay: 0.2 } : {}}
        >
          {OutcomeIcon && <OutcomeIcon size={28} />}
          <span>{outcomeInfo.label}</span>
          {OutcomeIcon && <OutcomeIcon size={28} />}
        </motion.div>

        {/* Element matchup */}
        <div className="flex justify-center items-center gap-4">
          <div className="text-center flex flex-col items-center">
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.1 }}
              className={`w-14 h-14 rounded-full bg-gradient-to-br ${ELEMENT_MAP[myElement]?.color || ''} flex items-center justify-center border-2 border-white/40 shadow-lg mb-1`}
            >
              <ElementIcon name={myElement} size={28} className="text-white drop-shadow-lg" />
            </motion.div>
            <p className="text-sm text-white/60">{myElement}</p>
          </div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.05, type: 'spring', stiffness: 400 }}
            className="text-xl text-white/40"
          >
            vs
          </motion.div>
          <div className="text-center flex flex-col items-center">
            <motion.div
              initial={{ scale: 0, rotate: 20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.15 }}
              className={`w-14 h-14 rounded-full bg-gradient-to-br ${ELEMENT_MAP[oppElement]?.color || ''} flex items-center justify-center border-2 border-white/40 shadow-lg mb-1`}
            >
              <ElementIcon name={oppElement} size={28} className="text-white drop-shadow-lg" />
            </motion.div>
            <p className="text-sm text-white/60">{oppElement}</p>
          </div>
        </div>

        {/* Reward badge — shown when a challenge completed on this ball */}
        {reward && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.25, type: 'spring', stiffness: 300, damping: 18 }}
            className="mt-3 pt-3 border-t border-yellow-500/30"
          >
            <div className="inline-flex items-center gap-2 bg-yellow-500/15 border border-yellow-500/40 rounded-full px-4 py-1.5">
              <span className="text-lg">{reward.emoji}</span>
              <span className="text-sm font-bold text-yellow-400">{reward.label}</span>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
});

// Scoreboard Component
const BUFF_TYPES = ['free_hit', 'dot_shield', 'double_runs', 'triple_runs', 'trap', 'cancel_buff', 'half_runs', 'reduce_balls', 'run_cap', 'double_wicket'];

export const Scoreboard = memo(function Scoreboard({
  score,
  wickets,
  maxWickets,
  balls,
  maxBalls,
  target,
  currentInnings,
  animate: shouldAnimate,
  activeBuffs,
  rewardToast,
}) {
  const ballsLeft = maxBalls - balls;
  const runsNeeded = target ? Math.max(0, target - score) : null;
  const overs = `${Math.floor(balls / 6)}.${balls % 6}`;
  const totalOvers = `${Math.floor(maxBalls / 6)}${maxBalls % 6 ? `.${maxBalls % 6}` : ''}`;

  // Highlight targets — glow when flying reward arrives
  const hlScore = rewardToast?.type === 'bonus_runs';
  const hlWickets = rewardToast?.type === 'extra_life';
  const hlBalls = rewardToast?.type === 'super_over';
  const hlBuffs = BUFF_TYPES.includes(rewardToast?.type);

  const glowClass = 'ring-2 ring-yellow-400/70 bg-yellow-400/10 rounded-xl';

  return (
    <div className="game-card rounded-2xl p-3 mb-2">
      <div className="flex justify-between items-center">
        <div className={`text-center px-2 py-0.5 transition-all duration-500 ${hlScore ? glowClass : ''}`}>
          <p className="text-xs font-display text-yellow-400/70 tracking-wider">Score</p>
          <motion.p
            key={score}
            className="font-display text-3xl"
            initial={{ scale: 1 }}
            animate={shouldAnimate ? { scale: [1, 1.3, 1], color: ['#fff', '#facc15', '#fff'] } : {}}
            transition={{ duration: 0.4 }}
          >
            {score}<span className="text-lg text-red-400">/{wickets}</span>
          </motion.p>
          {maxWickets && (
            <p className={`text-xs transition-all duration-500 ${hlWickets ? 'text-yellow-400 font-black scale-110' : 'text-white/30'}`}>
              max {maxWickets}W
            </p>
          )}
        </div>

        <div className="text-center px-2 py-0.5">
          <p className="text-xs font-display text-yellow-400/70 tracking-wider">Overs</p>
          <p className="font-display text-2xl">{overs}<span className="text-sm text-white/40">/{totalOvers}</span></p>
        </div>

        {currentInnings === 2 && target && (
          <div className="text-center px-2 py-0.5">
            <p className="text-xs font-display text-yellow-400/70 tracking-wider">Target</p>
            <p className="font-display text-2xl text-yellow-400">{target}</p>
          </div>
        )}

        <div className={`text-center px-2 py-0.5 transition-all duration-500 ${hlBalls ? glowClass : ''}`}>
          <p className="text-xs font-display text-yellow-400/70 tracking-wider">Balls Left</p>
          <p className="font-display text-2xl">{ballsLeft}</p>
        </div>
      </div>

      {/* Active Buffs — always rendered to prevent layout shift */}
      <div className={`mt-1 pt-1 border-t border-white/10 min-h-[24px] flex items-center justify-center gap-1.5 flex-wrap transition-all duration-500 ${hlBuffs ? 'ring-2 ring-yellow-400/50 rounded-xl bg-yellow-400/5 py-1' : ''}`}>
        {activeBuffs?.freeHitBalls > 0 && (
          <span className="inline-flex items-center gap-1 bg-green-500/30 px-2 py-0.5 rounded-full border border-green-400/50 text-xs font-bold text-green-300 animate-pulse">
            🛡️ Free Hit{activeBuffs.freeHitBalls > 1 ? ` x${activeBuffs.freeHitBalls}` : ''}
          </span>
        )}
        {activeBuffs?.dotShield && (
          <span className="inline-flex items-center gap-1 bg-cyan-500/30 px-2 py-0.5 rounded-full border border-cyan-400/50 text-xs font-bold text-cyan-300 animate-pulse">
            🔰 Dot Shield
          </span>
        )}
        {activeBuffs?.tripleRuns && (
          <span className="inline-flex items-center gap-1 bg-orange-500/30 px-2 py-0.5 rounded-full border border-orange-400/50 text-xs font-bold text-orange-300 animate-pulse">
            🔥 3x Runs
          </span>
        )}
        {activeBuffs?.doubleRuns && (
          <span className="inline-flex items-center gap-1 bg-purple-500/30 px-2 py-0.5 rounded-full border border-purple-400/50 text-xs font-bold text-purple-300 animate-pulse">
            ⚡ 2x Runs
          </span>
        )}
        {activeBuffs?.trap > 0 && (
          <span className="inline-flex items-center gap-1 bg-red-500/30 px-2 py-0.5 rounded-full border border-red-400/50 text-xs font-bold text-red-300 animate-pulse">
            🪤 Trap Ball{activeBuffs.trap > 1 ? ` x${activeBuffs.trap}` : ''}
          </span>
        )}
        {activeBuffs?.halfRuns > 0 && (
          <span className="inline-flex items-center gap-1 bg-orange-500/30 px-2 py-0.5 rounded-full border border-orange-400/50 text-xs font-bold text-orange-300 animate-pulse">
            ✂️ Half Runs{activeBuffs.halfRuns > 1 ? ` x${activeBuffs.halfRuns}` : ''}
          </span>
        )}
        {activeBuffs?.runCap > 0 && (
          <span className="inline-flex items-center gap-1 bg-pink-500/30 px-2 py-0.5 rounded-full border border-pink-400/50 text-xs font-bold text-pink-300 animate-pulse">
            🚫 No Boundary{activeBuffs.runCap > 1 ? ` x${activeBuffs.runCap}` : ''}
          </span>
        )}
        {activeBuffs?.doubleWicket && (
          <span className="inline-flex items-center gap-1 bg-red-900/40 px-2 py-0.5 rounded-full border border-red-500/60 text-xs font-bold text-red-200 animate-pulse">
            ☠️ Double Wicket
          </span>
        )}
      </div>

      {currentInnings === 2 && runsNeeded !== null && (() => {
        const crr = balls > 0 ? ((score / balls) * 6).toFixed(1) : '0.0';
        const rrr = ballsLeft > 0 ? ((runsNeeded / ballsLeft) * 6).toFixed(1) : '-';
        const rrrNum = ballsLeft > 0 ? runsNeeded / ballsLeft * 6 : 0;
        const crrNum = balls > 0 ? score / balls * 6 : 0;
        const pressure = rrrNum > 0 ? rrrNum / Math.max(crrNum, 1) : 0;
        const rrrColor = pressure > 2 ? 'text-red-400' : pressure > 1.3 ? 'text-yellow-400' : 'text-green-400';

        return (
          <div className="mt-1 pt-1 border-t border-white/10">
            <p className="text-xs text-center text-green-300 mb-1">
              Need <span className="font-bold text-yellow-400">{runsNeeded}</span> from{' '}
              <span className="font-bold">{ballsLeft}</span> balls
            </p>
            <div className="flex justify-center gap-4 text-xs">
              <span className="text-white/50">CRR <span className="font-bold text-white">{crr}</span></span>
              <span className="text-white/50">RRR <span className={`font-bold ${rrrColor}`}>{rrr}</span></span>
            </div>
          </div>
        );
      })()}
    </div>
  );
});

// Animated Background Glow
export const GlowBackground = memo(function GlowBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute top-20 left-10 w-40 h-40 bg-yellow-500/20 rounded-full blur-3xl"
        animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.35, 0.2] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-32 right-10 w-52 h-52 bg-green-400/15 rounded-full blur-3xl"
        animate={{ scale: [1, 1.15, 1], opacity: [0.15, 0.3, 0.15] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      />
      <motion.div
        className="absolute top-1/2 left-1/3 w-60 h-60 bg-cyan-500/10 rounded-full blur-3xl"
        animate={{ scale: [1, 1.1, 1], opacity: [0.1, 0.2, 0.1] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
      />
    </div>
  );
});

// Loading/Waiting State — fixed overlay, no layout shift
export const BallAnimation = memo(function BallAnimation({ message = "AI is thinking..." }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="game-card rounded-3xl p-8 text-center shadow-2xl"
      >
        <motion.div
          animate={{ y: [0, -20, 0], rotate: [0, 360] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          className="flex justify-center text-yellow-400"
        >
          <GiCricketBat size={48} />
        </motion.div>
        <motion.p
          className="text-white/60 mt-2"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          {message}
        </motion.p>
      </motion.div>
    </div>
  );
});

// Element Cycle Reference
export const ElementCycleHint = memo(function ElementCycleHint() {
  return (
    <div className="mt-4 game-card-inner rounded-2xl p-3 text-center">
      <p className="text-sm font-display text-yellow-400/50 mb-1">Element Cycle</p>
      <div className="flex items-center justify-center gap-1 text-sm">
        <span className="text-yellow-400">6 &larr;</span>
        {ELEMENTS.map((el, i) => (
          <Fragment key={el.name}>
            <ElementIcon name={el.name} size={16} className="text-white" />
            {i < ELEMENTS.length - 1 && <span className="text-white/30">&rarr;</span>}
          </Fragment>
        ))}
        <span className="text-red-400">&rarr; W</span>
      </div>
    </div>
  );
});

// Victory Confetti Effect
export const ConfettiEffect = memo(function ConfettiEffect() {
  const particles = useConfettiParticles(15);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className={`absolute rounded-full ${p.color}`}
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size }}
          initial={{ scale: 0, opacity: 1 }}
          animate={{
            scale: [0, 1.5, 0],
            opacity: [0, 1, 0],
            y: [0, p.dy],
            x: [0, p.dx],
          }}
          transition={{ duration: 1.5 + Math.random(), repeat: Infinity, delay: p.delay, repeatDelay: 0.5 }}
        />
      ))}
    </div>
  );
});

// In-game tutorial tip — 5-step guided walkthrough for first-time players
export const TUTORIAL_CYCLE = ['Blitz', 'Guard', 'Pace', 'Force', 'Aim', 'Trick'];
export const getTutorialCounter = (el) => {
  const i = TUTORIAL_CYCLE.indexOf(el);
  return i === -1 ? null : TUTORIAL_CYCLE[(i - 1 + 6) % 6];
};

// Steps that lock the element grid (player must tap the highlighted element)
const LOCKED_STEPS = new Set([1, 3]);

export const TutorialTip = memo(function TutorialTip({ step, state, isBatting, oppElement, forcedElement, onNext, onDismiss }) {
  if (!step || !state) return null;

  const runsNeeded = state.target != null ? state.target - state.score : null;
  const ballsLeft = state.maxBalls - state.balls;

  const oppEmoji    = oppElement   ? (ELEMENT_MAP[oppElement]?.emoji   ?? '') : '';
  const forcedEmoji = forcedElement ? (ELEMENT_MAP[forcedElement]?.emoji ?? '') : '';

  // Step 3: force the counter of the bowler's last pick
  const step3Counter      = oppElement ? getTutorialCounter(oppElement) : null;
  const step3CounterEmoji = step3Counter ? (ELEMENT_MAP[step3Counter]?.emoji ?? '') : '';

  // Which outcome did ball 1 produce?
  const lastOutcomeLabel = state.balls > 0
    ? (state.wickets > 0 ? 'a wicket 💀' : `${state.score} run${state.score !== 1 ? 's' : ''}`)
    : null;

  const TIPS = {
    // STEP 1 — before ball 1: force a specific pick, explain the concept
    1: {
      icon: forcedEmoji || '🏏',
      title: `Tap ${forcedEmoji} ${forcedElement || ''}!`,
      body: `You and the bowler each pick an element at the same time — no peeking! Tap the glowing button to throw your first shot.`,
      nextLabel: null, // no button — player must tap the element
    },
    // STEP 2 — after ball 1: explain what just happened and introduce the cycle
    2: {
      icon: '📖',
      title: 'What do the scores mean?',
      body: oppElement
        ? `Bowler picked ${oppEmoji} ${oppElement}. Cycle: Blitz→Guard→Pace→Force→Aim→Trick→Blitz.\n1 step ahead = 6️⃣ SIX\n2 steps = 4️⃣ FOUR\n3 steps = 2️⃣ TWO\n4 steps = 1️⃣ ONE\n5 steps = 0️⃣ DOT\nSame pick = 💀 WICKET!\nTry to score a SIX next ball!`
        : `Cycle: Blitz→Guard→Pace→Force→Aim→Trick→Blitz.\n1 step ahead = 6️⃣  2 steps = 4️⃣  3 steps = 2️⃣  4 steps = 1️⃣  5 steps = 0️⃣  Same = 💀`,
      nextLabel: 'Try for a SIX →',
    },
    // STEP 3 — before ball 2: force the optimal counter pick
    3: step3Counter ? {
      icon: step3CounterEmoji || '🎯',
      title: `Tap ${step3CounterEmoji} ${step3Counter} for a SIX!`,
      body: `Bowler's last pick was ${oppEmoji} ${oppElement}. ${step3CounterEmoji} ${step3Counter} is 1 step ahead in the cycle — that's a SIX if they repeat! Tap the glowing button.`,
      nextLabel: null, // player must tap
    } : {
      icon: '🎯',
      title: 'Go for a SIX!',
      body: `Pick 1 step clockwise ahead of the bowler. Blitz beats Trick, Guard beats Blitz, Pace beats Guard...`,
      nextLabel: null,
    },
    // STEP 4 — after ball 2: explain free play
    4: {
      icon: '🏏',
      title: "You've got the basics!",
      body: `1 step ahead in the cycle = SIX. Same pick = Wicket. Use the grid icon (top-right) anytime to check all matchups. Now play freely!`,
      nextLabel: "Let's play! →",
    },
    // STEP 5 — at second innings: explain target/chase
    5: isBatting ? {
      icon: '🎯',
      title: 'Chase the target!',
      body: `Roles have swapped — now YOU bat. Need ${runsNeeded} more runs in ${ballsLeft} balls. Same rules: 1 step ahead = SIX. Good luck!`,
      nextLabel: "Let's go! →",
    } : {
      icon: '🎳',
      title: 'Defend your total!',
      body: `Roles have swapped — now YOU bowl. The AI needs ${runsNeeded} runs to win. Pick the same element as the AI = Wicket. Get them all out!`,
      nextLabel: "Let's go! →",
    },
  };

  const tip = TIPS[step];
  if (!tip) return null;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2 }}
        className="mx-1 mb-2 p-3 rounded-2xl bg-indigo-950/90 border border-yellow-400/30 backdrop-blur-sm"
      >
        <div className="flex items-start gap-2">
          <span className="text-xl shrink-0 mt-0.5">{tip.icon}</span>
          <div className="flex-1 min-w-0">
            <p className="font-display text-sm text-yellow-300">{tip.title}</p>
            <p className="text-xs text-white/80 mt-0.5 leading-relaxed whitespace-pre-line">{tip.body}</p>
          </div>
          <button onClick={onDismiss} className="text-white/30 hover:text-white/60 text-lg shrink-0 leading-none px-1">×</button>
        </div>
        <div className="flex justify-between items-center mt-2 pt-2 border-t border-white/10">
          <span className="text-xs text-white/30">{step}/5</span>
          {tip.nextLabel && (
            <button onClick={onNext} className="text-xs font-bold text-yellow-400 hover:text-yellow-300">
              {tip.nextLabel}
            </button>
          )}
          {LOCKED_STEPS.has(step) && (
            <span className="text-xs text-white/40 italic">tap the glowing button ↑</span>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
});

// ── Shop Components ────────────────────────────────────────────────────────

// Single inventory slot button
const InventorySlot = memo(function InventorySlot({ powerup, onActivate, locked, isLockout }) {
  const [burst, setBurst] = useState(null);

  const handleActivate = useCallback(() => {
    if (powerup) setBurst({ id: Date.now(), icon: powerup.icon });
    onActivate();
  }, [powerup, onActivate]);

  const rs = powerup ? RARITY_STYLES[powerup.rarity] : null;

  return (
    <div className="flex-1 relative h-10 overflow-hidden rounded-xl">
      {/* Floating burst icon on activation */}
      <AnimatePresence>
        {burst && (
          <motion.span
            key={burst.id}
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 0, scale: 2.8 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            onAnimationComplete={() => setBurst(null)}
            className="absolute inset-0 flex items-center justify-center pointer-events-none text-2xl z-20"
          >
            {burst.icon}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Slot button — animates in on buy, bursts out on activate */}
      <AnimatePresence>
        {powerup ? (
          <motion.button
            key={powerup.id}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: locked ? 0.4 : 1 }}
            exit={{ scale: 1.5, opacity: 0, y: -16, transition: { duration: 0.18 } }}
            onClick={handleActivate}
            disabled={locked}
            className={`absolute inset-0 rounded-xl border ${rs.border} ${rs.bg} flex items-center gap-1.5 px-2
              ${locked ? 'cursor-not-allowed' : 'hover:brightness-125 active:scale-95'}`}
            title={locked ? (isLockout ? 'Locked out by opponent' : 'Wait for ball to finish') : `Activate ${powerup.name}`}
          >
            <span className="text-base leading-none">{powerup.icon}</span>
            <span className={`text-xs font-bold truncate ${rs.text}`}>{powerup.name}</span>
            {locked && isLockout && <span className="ml-auto text-white/30 text-xs">🔒</span>}
          </motion.button>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center"
          >
            <span className="text-white/20 text-xs">empty</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// Spark count + inventory slots + shop open button (player row only)
export const SparkBar = memo(function SparkBar({ sparks, inventory, onActivate, onOpenShop, lockoutBalls, bankerBalls = 0, canSelect = true, powerupUsedThisBall = false }) {
  const isLockout = lockoutBalls > 0;
  const locked = isLockout || !canSelect || powerupUsedThisBall;
  return (
    <div className="flex items-center gap-2 mx-1 mb-2">
      {/* Player spark count */}
      <div className="flex items-center gap-1 bg-yellow-500/20 border border-yellow-500/30 rounded-xl px-2.5 py-1.5 shrink-0">
        <span className="text-base leading-none">⚡</span>
        <span className="text-sm font-bold text-yellow-300">{sparks}</span>
        {bankerBalls > 0 && (
          <span className="text-xs font-black text-yellow-200 bg-yellow-500/40 rounded-md px-1 leading-none py-0.5">×2</span>
        )}
      </div>

      {/* Inventory slots */}
      <InventorySlot powerup={inventory[0]} onActivate={() => onActivate(0)} locked={locked} isLockout={isLockout} />
      <InventorySlot powerup={inventory[1]} onActivate={() => onActivate(1)} locked={locked} isLockout={isLockout} />

      {/* Shop button */}
      <button
        onClick={onOpenShop}
        className="shrink-0 h-10 px-3 rounded-xl bg-indigo-600/40 border border-indigo-400/40 text-indigo-200 text-xs font-bold hover:bg-indigo-600/60 transition-all active:scale-95"
      >
        Shop
      </button>
    </div>
  );
});

// AI row — sits at the bottom of the screen
export const AiBar = memo(function AiBar({ sparks = 0, inventory = null }) {
  return (
    <div className="flex items-center justify-end gap-2 mt-auto mx-1 mb-1">
      {/* AI stored powerup — read-only, visible to player */}
      <AnimatePresence>
        {inventory && (
          <motion.div
            key={inventory.id}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.2 }}
            className="h-10 w-10 rounded-xl bg-red-500/20 border border-red-400/40 flex items-center justify-center text-xl"
            title={`AI has: ${inventory.name}`}
          >
            {inventory.icon}
          </motion.div>
        )}
      </AnimatePresence>
      {/* AI spark count */}
      <div className="flex items-center gap-1 bg-red-500/15 border border-red-500/25 rounded-xl px-2.5 py-1.5 shrink-0">
        <span className="text-xs text-red-400/70 font-medium">AI</span>
        <span className="text-base leading-none">⚡</span>
        <span className="text-sm font-bold text-red-300">{sparks}</span>
      </div>
    </div>
  );
});

// Full-screen shop modal
export const ShopModal = memo(function ShopModal({ role, sparks, inventory, onBuy, onClose }) {
  const inventoryFull = inventory.every(s => s !== null);

  const displayed = getPowerupsForRole(role).sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);

  const grouped = ['common', 'rare', 'epic', 'legendary'].map(rarity => ({
    rarity,
    items: displayed.filter(p => p.rarity === rarity),
  })).filter(g => g.items.length > 0);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.92, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          className="w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-4 max-h-[80vh] flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg text-white">Shop</span>
              <div className="flex items-center gap-1 bg-yellow-500/20 border border-yellow-500/30 rounded-lg px-2 py-0.5">
                <span className="text-sm">⚡</span>
                <span className="text-sm font-bold text-yellow-300">{sparks}</span>
              </div>
            </div>
            <button onClick={onClose} className="text-white/40 hover:text-white/70 text-2xl leading-none px-1">×</button>
          </div>

          {/* Role badge */}
          <div className="mb-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-sm font-bold border ${role === 'batting' ? 'bg-cyan-600/20 border-cyan-500/30 text-cyan-300' : 'bg-orange-600/20 border-orange-500/30 text-orange-300'}`}>
              {role === 'batting' ? '🏏 Batting Powerups' : '🎯 Bowling Powerups'}
            </span>
          </div>

          {/* Inventory full warning */}
          {inventoryFull && (
            <div className="mb-2 px-3 py-1.5 rounded-xl bg-orange-500/20 border border-orange-400/30 text-orange-300 text-xs text-center">
              Inventory full — activate a powerup first
            </div>
          )}

          {/* Powerup list */}
          <div className="overflow-y-auto flex-1 space-y-3 pr-0.5">
            {grouped.map(({ rarity, items }) => {
              const rs = RARITY_STYLES[rarity];
              return (
                <div key={rarity}>
                  <p className={`text-xs font-bold mb-1.5 uppercase tracking-wider ${rs.text}`}>{rs.label}</p>
                  <div className="space-y-1.5">
                    {items.map(p => {
                      const canAfford = sparks >= p.cost;
                      const canBuy = canAfford && !inventoryFull;
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border ${rs.border} ${rs.bg}`}
                        >
                          <span className="text-2xl leading-none shrink-0">{p.icon}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white">{p.name}</p>
                            <p className="text-xs text-white/50 leading-tight">{p.desc}</p>
                          </div>
                          <button
                            onClick={() => onBuy(p)}
                            disabled={!canBuy}
                            className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all
                              ${canBuy
                                ? 'bg-yellow-500/30 border border-yellow-400/50 text-yellow-200 hover:bg-yellow-500/50 active:scale-95'
                                : 'bg-white/5 border border-white/10 text-white/20 cursor-not-allowed'
                              }`}
                          >
                            <span>⚡</span>
                            <span>{p.cost}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
});
