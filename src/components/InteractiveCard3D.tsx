import { useCallback, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

interface InteractiveCard3DProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
  interactive?: boolean;
}

const CARD_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Living 3D perspective card:
 * - Stays hidden until scrolled into view (`once: false`, blends in & out smoothly)
 * - Dramatic ±14deg pointer 3D tilt + lift scale(1.03) + dual-layer brass spotlight + diagonal specular sheen
 */
export function InteractiveCard3D({
  children,
  className = '',
  index = 0,
  interactive = false,
}: InteractiveCard3DProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [tilt, setTilt] = useState({
    rotateX: 0,
    rotateY: 0,
    spotX: 50,
    spotY: 50,
    active: false,
  });

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || e.pointerType !== 'mouse') return;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * 14;
      const rotateX = (0.5 - py) * 14;
      setTilt({
        rotateX,
        rotateY,
        spotX: Math.round(px * 100),
        spotY: Math.round(py * 100),
        active: true,
      });
    },
    [prefersReducedMotion],
  );

  const handlePointerLeave = useCallback(() => {
    setTilt((prev) => ({ ...prev, rotateX: 0, rotateY: 0, active: false }));
  }, []);

  const transformString = prefersReducedMotion
    ? undefined
    : tilt.active
      ? `perspective(850px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale3d(1.03, 1.03, 1.03) translate3d(0, -6px, 0)`
      : 'perspective(850px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1) translate3d(0, 0, 0)';

  return (
    <m.div
      ref={cardRef}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 48, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.16 }}
      transition={{
        duration: prefersReducedMotion ? 0 : 0.65,
        delay: prefersReducedMotion ? 0 : Math.min((index % 3) * 0.07, 0.21),
        ease: CARD_EASE,
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: transformString,
        transition: tilt.active
          ? 'transform 90ms ease-out, border-color 220ms ease, box-shadow 220ms ease'
          : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), border-color 280ms ease, box-shadow 280ms ease',
      }}
      className={`group relative overflow-hidden rounded-3xl border border-[#D4A373]/20 bg-gradient-to-b from-[#1A1511]/95 to-[#120E0B]/95 ring-1 ring-inset ring-[#F3ECE1]/8 backdrop-blur-md hover:border-[#E6BE7A]/70 hover:shadow-[0_34px_90px_-18px_rgba(230,190,122,0.34),0_0_32px_rgba(200,121,65,0.22)] ${interactive ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Architectural corner registration ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 h-2.5 w-2.5 border-t border-l border-[#D4A373]/45 transition-colors group-hover:border-[#E6BE7A]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 h-2.5 w-2.5 border-r border-b border-[#D4A373]/45 transition-colors group-hover:border-[#E6BE7A]"
      />
      {/* Bright dual-layer warm brass cursor spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: tilt.active ? 1 : 0,
          background: `radial-gradient(460px circle at ${tilt.spotX}% ${tilt.spotY}%, rgba(230, 190, 122, 0.24), rgba(200, 121, 65, 0.1) 42%, transparent 72%)`,
        }}
      />

      {/* Diagonal specular glass sheen sweep on hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-full translate-x-[-60%] rotate-12 bg-gradient-to-r from-transparent via-[#F3ECE1]/12 to-transparent opacity-0 transition-all duration-700 group-hover:translate-x-[60%] group-hover:opacity-100"
      />

      {/* Glowing top rim filament */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#E6BE7A]/0 to-transparent transition-all duration-300 group-hover:via-[#E6BE7A]/85"
      />

      <div className="relative z-10 flex h-full flex-col justify-between">{children}</div>
    </m.div>
  );
}
