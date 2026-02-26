import { memo, useCallback } from 'react';
import { ElementIcon } from './Icons';

const ELEMENTS = ['Blitz', 'Guard', 'Pace', 'Force', 'Aim', 'Trick'];

// Distance 0=W, 1=6, 2=4, 3=2, 4=1, 5=0
const OUTCOMES = ['W', '6', '4', '2', '1', '0'];
const getOutcome = (batIdx, bowlIdx) => {
  const dist = (bowlIdx - batIdx + 6) % 6;
  return OUTCOMES[dist];
};

const CELL_STYLES = {
  '6': 'bg-yellow-500 text-black font-black',
  '4': 'bg-green-500 text-white font-bold',
  '2': 'bg-blue-500/80 text-white',
  '1': 'bg-white/15 text-white/70',
  '0': 'bg-white/5 text-white/30',
  'W': 'bg-red-600 text-white font-black',
};

const LEGEND = [
  { key: '6', color: 'bg-yellow-500', label: 'SIX' },
  { key: '4', color: 'bg-green-500', label: 'FOUR' },
  { key: '2', color: 'bg-blue-500/80', label: 'TWO' },
  { key: '1', color: 'bg-white/15', label: 'ONE' },
  { key: '0', color: 'bg-white/5 border border-white/10', label: 'DOT' },
  { key: 'W', color: 'bg-red-600', label: 'OUT' },
];

const MatrixModal = memo(function MatrixModal({ onClose }) {
  const handleBackdrop = useCallback((e) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleBackdrop}
    >
      <div
        className="game-card rounded-3xl p-4 max-w-[360px] w-full shadow-[0_0_40px_rgba(234,179,8,0.15)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="text-center mb-3">
          <h3 className="font-display text-lg text-yellow-400 tracking-wide">Outcome Matrix</h3>
          <p className="text-sm text-white/40 font-bold mt-0.5">YOUR PICK (row) vs OPPONENT (column)</p>
        </div>

        {/* Matrix grid */}
        <div className="flex justify-center">
          <table className="border-collapse">
            <thead>
              <tr>
                <th className="w-10 h-8" />
                {ELEMENTS.map((el) => (
                  <th key={el} className="w-10 h-8 text-center">
                    <ElementIcon name={el} size={18} className="text-white/80 mx-auto" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ELEMENTS.map((rowEl, rowIdx) => (
                <tr key={rowEl}>
                  <td className="w-10 h-10 text-center pr-1">
                    <ElementIcon name={rowEl} size={18} className="text-white/80 mx-auto" />
                  </td>
                  {ELEMENTS.map((_, colIdx) => {
                    const val = getOutcome(rowIdx, colIdx);
                    return (
                      <td key={colIdx} className="p-0.5">
                        <div className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm ${CELL_STYLES[val]}`}>
                          {val}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="mt-3 flex justify-center gap-2 flex-wrap">
          {LEGEND.map(({ key, color, label }) => (
            <div key={key} className="flex items-center gap-1">
              <div className={`w-3 h-3 rounded ${color}`} />
              <span className="text-sm text-white/50 font-bold">{label}</span>
            </div>
          ))}
        </div>

        {/* Cycle reminder */}
        <div className="mt-3 text-center text-sm text-yellow-400/60 font-bold bg-yellow-500/5 rounded-xl py-1.5 border border-yellow-500/10">
          Blitz → Guard → Pace → Force → Aim → Trick → Blitz
        </div>

        {/* Close */}
        <button
          onClick={onClose}
          className="w-full mt-3 py-2.5 rounded-xl font-display text-sm game-card-inner hover:bg-white/10 transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
});

export default MatrixModal;
