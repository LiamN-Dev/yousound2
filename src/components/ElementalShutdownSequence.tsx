import React from 'react';

const ELEMENTS = [
  { symbol: 'H', number: 1, name: 'Hydrogen' },
  { symbol: 'He', number: 2, name: 'Helium' },
  { symbol: 'Fr', number: 87, name: 'Francium' },
  { symbol: 'Og', number: 118, name: 'Oganesson' },
] as const;

export const ElementalShutdownSequence: React.FC<{
  progress: number;
  onProgressChange: (progress: number) => void;
}> = ({ progress, onProgressChange }) => (
  <div className="space-y-2 rounded-2xl border border-rose-300/15 bg-black/20 p-3">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs font-semibold text-slate-200">Elemental shutdown sequence</p>
      <span className="text-[10px] font-mono text-slate-400">{Math.min(4, progress)}/4</span>
    </div>
    <div className="grid grid-cols-4 gap-2">
      {ELEMENTS.map((element, index) => {
        const completed = progress > index;
        return (
          <button
            key={element.symbol}
            type="button"
            onClick={() => {
              if (index === progress) onProgressChange(progress + 1);
              else if (index === 0) onProgressChange(1);
              else onProgressChange(0);
            }}
            aria-label={element.name + ', atomic number ' + element.number}
            aria-pressed={completed}
            className={'rounded-xl border px-2 py-2.5 text-center transition ' + (
              completed
                ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-100'
                : 'border-rose-300/20 bg-black/25 text-white hover:bg-rose-400/10'
            )}
          >
            <span className="block text-lg font-bold">{completed ? '✓' : element.symbol}</span>
            <span className="mt-1 block text-[9px] text-slate-400">{element.number}</span>
          </button>
        );
      })}
    </div>
    <p className="text-[10px] leading-4 text-slate-400">Select H → He → Fr → Og in that order. An incorrect selection resets the sequence.</p>
  </div>
);
