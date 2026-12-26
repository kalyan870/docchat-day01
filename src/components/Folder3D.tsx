import React from 'react';

interface Folder3DProps {
  open?: boolean;
  docCount: number;
  dark: boolean;
}

export const Folder3D: React.FC<Folder3DProps> = ({ open = false, docCount, dark }) => {
  return (
    <div
      className="relative mx-auto flex h-20 w-24 items-end justify-center"
      style={{ perspective: '600px' }}
      aria-hidden="true"
    >
      {/* Ambient ground shadow */}
      <div
        className={`absolute bottom-0 h-3 w-20 rounded-full blur-md transition-all duration-300 ${
          dark ? 'bg-sky-400/25' : 'bg-blue-600/20'
        } ${open ? 'scale-110 opacity-90' : 'opacity-60'}`}
      />

      {/* 3D Folder Stage */}
      <div
        className="relative h-14 w-20 transition-transform duration-300 ease-out"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Back plate + tab */}
        <div
          className={`absolute inset-0 rounded-xl border ${
            dark
              ? 'border-sky-300/25 bg-gradient-to-br from-blue-600/80 to-indigo-700/90'
              : 'border-blue-400/50 bg-gradient-to-br from-blue-500 to-indigo-600'
          }`}
          style={{ transform: 'translateZ(-8px)' }}
        >
          <div
            className={`absolute -top-2.5 left-1.5 h-3.5 w-8 rounded-t-md ${
              dark ? 'bg-blue-500/90' : 'bg-blue-500'
            }`}
          />
        </div>

        {/* Floating document sheet 1 */}
        <div
          className={`absolute left-2 right-2 top-1 h-11 rounded-md border transition-transform duration-300 ease-out ${
            dark
              ? 'border-white/30 bg-slate-100/95 shadow-md'
              : 'border-slate-200 bg-white shadow-md'
          }`}
          style={{
            transform: open
              ? 'translateZ(-1px) translateY(-18px) rotateZ(-9deg)'
              : 'translateZ(-2px) translateY(-4px) rotateZ(-3deg)',
          }}
        >
          <div className="mx-2 mt-2 h-1 w-8 rounded bg-slate-300" />
          <div className="mx-2 mt-1.5 h-1 w-11 rounded bg-slate-200" />
          <div className="mx-2 mt-1.5 h-1 w-7 rounded bg-sky-200" />
        </div>

        {/* Floating document sheet 2 */}
        <div
          className={`absolute left-2.5 right-2.5 top-1.5 h-11 rounded-md border transition-transform duration-300 ease-out ${
            dark
              ? 'border-white/40 bg-white shadow-md'
              : 'border-slate-200 bg-slate-50 shadow-md'
          }`}
          style={{
            transform: open
              ? 'translateZ(3px) translateY(-22px) rotateZ(7deg)'
              : 'translateZ(1px) translateY(-6px) rotateZ(2deg)',
          }}
        >
          <div className="mx-2 mt-2 h-1 w-9 rounded bg-blue-300" />
          <div className="mx-2 mt-1.5 h-1 w-10 rounded bg-slate-200" />
        </div>

        {/* Front translucent 3D flap */}
        <div
          className={`absolute inset-x-0 bottom-0 flex h-12 origin-bottom items-center justify-center rounded-xl border backdrop-blur-md transition-transform duration-300 ease-out ${
            dark
              ? 'border-sky-200/35 bg-gradient-to-br from-sky-400/55 via-blue-500/60 to-indigo-600/70 shadow-[0_8px_20px_rgba(0,0,0,0.4)]'
              : 'border-white/60 bg-gradient-to-br from-sky-400/80 via-blue-500/85 to-indigo-600/90 shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
          }`}
          style={{
            transform: open
              ? 'translateZ(8px) rotateX(-34deg)'
              : 'translateZ(6px) rotateX(-12deg)',
          }}
        >
          <span className="rounded-full bg-white/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
            {docCount} {docCount === 1 ? 'doc' : 'docs'}
          </span>
        </div>
      </div>
    </div>
  );
};
