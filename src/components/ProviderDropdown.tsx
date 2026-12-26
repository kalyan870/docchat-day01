import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { ProviderId, ProviderInfo } from '../types/doc';

interface ProviderDropdownProps {
  providers: ProviderInfo[];
  value: ProviderId;
  onChange: (id: ProviderId) => void;
  dark: boolean;
}

export const ProviderDropdown: React.FC<ProviderDropdownProps> = ({
  providers,
  value,
  onChange,
  dark,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const active = providers.find((p) => p.id === value) ?? providers[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all active:translate-y-[1px] ${
          dark
            ? 'glass-control-3d border-sky-400/35 border-t-white/25 text-slate-100 hover:border-sky-400/60'
            : 'border-slate-300 border-b-slate-400/60 bg-white text-slate-900 shadow-sm hover:border-blue-400'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            active?.available ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-slate-400'
          }`}
          aria-hidden="true"
        />
        <span className="max-w-[160px] truncate">{active?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute left-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border p-1.5 backdrop-blur-2xl sm:left-auto sm:right-0 ${
              dark
                ? 'border-white/[0.14] bg-[#0D1322]/95 text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.65)]'
                : 'border-slate-200 bg-white/95 text-slate-900 shadow-[0_16px_40px_rgba(15,23,42,0.16)]'
            }`}
          >
            {providers.map((p) => {
              const isSelected = p.id === value;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(p.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? dark
                          ? 'bg-gradient-to-r from-blue-600/35 to-indigo-600/30 font-semibold text-white ring-1 ring-sky-400/40'
                          : 'bg-blue-50 font-semibold text-blue-700 ring-1 ring-blue-200'
                        : dark
                          ? 'text-slate-200 hover:bg-white/[0.08]'
                          : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          p.available
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                            : p.requiresKey
                              ? 'bg-amber-400/70'
                              : 'bg-slate-500'
                        }`}
                      />
                      <span className="truncate">{p.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!p.available && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            dark ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {p.requiresKey ? 'Key' : 'Off'}
                        </span>
                      )}
                      {isSelected && <Check className="h-3.5 w-3.5 text-sky-400" />}
                    </div>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};
