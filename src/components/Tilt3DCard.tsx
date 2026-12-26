import React, { useRef, useState } from 'react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  dark?: boolean;
}

export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTilt = 3.5,
  dark = true,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('perspective(1000px) rotateX(0deg) rotateY(0deg)');
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - py) * maxTilt * 2;
    setTransform(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(2px)`
    );
    setGlare({ x: px * 100, y: py * 100, opacity: dark ? 0.14 : 0.16 });
  };

  const handleMouseLeave = () => {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)');
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform,
        transition: glare.opacity === 0 ? 'transform 0.35s cubic-bezier(0.22,1,0.36,1)' : 'transform 0.08s ease-out',
        transformStyle: 'preserve-3d',
      }}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-200"
        style={{
          opacity: glare.opacity,
          background: dark
            ? `radial-gradient(circle 260px at ${glare.x}% ${glare.y}%, rgba(186,230,253,0.9), rgba(99,102,241,0.35) 38%, transparent 72%)`
            : `radial-gradient(circle 240px at ${glare.x}% ${glare.y}%, rgba(96,165,250,0.85), transparent 70%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-px"
        style={{
          background: dark
            ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.28), rgba(56,189,248,0.25), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)',
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
};
