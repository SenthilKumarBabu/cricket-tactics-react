import { memo, useState, useCallback } from 'react';

const EMOJI_STYLE = { textShadow: '0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.9)' };
const Emoji = ({ children }) => <span style={EMOJI_STYLE}>{children}</span>;

const TUTORIAL_STEPS = [
  {
    title: "How It Works",
    items: [
      { icon: "🎯", text: "Pick 1 of 6 elements each ball" },
      { icon: "⚔️", text: "Your pick vs opponent's pick = outcome" },
      { icon: "🔄", text: "Same pick = WICKET!" },
      { icon: "🏏", text: "2 innings, chase the target to win" },
    ],
  },
  {
    title: "Scoring Cycle",
    items: [
      { icon: "💀", text: "Same element = Wicket" },
      { icon: "6️⃣", text: "1 step clockwise = SIX" },
      { icon: "4️⃣", text: "2 steps = FOUR" },
      { icon: "2️⃣", text: "3 steps = TWO" },
      { icon: "1️⃣", text: "4 steps = ONE" },
      { icon: "0️⃣", text: "5 steps = DOT" },
    ],
    footer: "Blitz → Guard → Pace → Force → Aim → Trick → Blitz",
  },
  {
    title: "Challenges & Powerups",
    items: [
      { icon: "🎯", text: "Complete tasks to earn bonus runs & powerups" },
      { icon: "🛡️", text: "Free Hit — wickets don't count" },
      { icon: "⚡", text: "2x / 3x Runs — multiply your next score" },
      { icon: "❤️", text: "Extra Life — survive one more wicket" },
      { icon: "🏏", text: "+2 Balls — extra deliveries" },
    ],
  },
  {
    title: "Quick Tips",
    items: [
      { icon: "👀", text: "Watch opponent's patterns" },
      { icon: "🔀", text: "Mix up your picks — don't repeat" },
      { icon: "📊", text: "Use the matrix button to see matchups" },
      { icon: "🧠", text: "Under pressure, opponents often repeat" },
    ],
  },
];

const TutorialModal = memo(function TutorialModal({ onClose }) {
  const [step, setStep] = useState(0);
  const current = TUTORIAL_STEPS[step];
  const isLast = step === TUTORIAL_STEPS.length - 1;

  const handleBackdrop = useCallback((e) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdrop}
    >
      <div
        className="game-card rounded-3xl p-5 max-w-sm w-full shadow-[0_0_40px_rgba(234,179,8,0.15)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl text-yellow-400 tracking-wide">{current.title}</h3>
          <span className="text-sm text-white/40 font-bold">{step + 1}/{TUTORIAL_STEPS.length}</span>
        </div>

        {/* Items */}
        <div className="space-y-2.5 mb-4">
          {current.items.map((item, i) => (
            <div key={i} className="flex items-start gap-3 game-card-inner rounded-xl px-3 py-2.5">
              <span className="text-lg flex-shrink-0"><Emoji>{item.icon}</Emoji></span>
              <span className="text-sm text-white/90 leading-snug">{item.text}</span>
            </div>
          ))}
        </div>

        {/* Footer text if any */}
        {current.footer && (
          <div className="text-center text-sm text-yellow-400/70 font-bold mb-4 bg-yellow-500/10 rounded-xl py-2 px-3 border border-yellow-500/20">
            {current.footer}
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep(s => Math.max(0, s - 1))}
            disabled={step === 0}
            className={`px-4 py-2 rounded-xl font-display text-sm ${
              step === 0 ? 'text-white/20 cursor-not-allowed' : 'game-card-inner hover:bg-white/10'
            }`}
          >
            Back
          </button>

          <div className="flex gap-1.5">
            {TUTORIAL_STEPS.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full ${i === step ? 'bg-yellow-400' : 'bg-white/20'}`} />
            ))}
          </div>

          <button
            onClick={isLast ? onClose : () => setStep(s => s + 1)}
            className={`px-4 py-2 rounded-xl font-display text-sm border-b-3 ${
              isLast
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 border-b-orange-800'
                : 'bg-gradient-to-r from-violet-500 to-indigo-500 border-b-indigo-800'
            }`}
          >
            {isLast ? 'Got it!' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
});

export default TutorialModal;
