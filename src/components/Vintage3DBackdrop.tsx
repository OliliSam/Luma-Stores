import { useEffect, useState } from 'react';
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react';

interface Vintage3DBackdropProps {
  isPaused: boolean;
}

interface ClickPulse {
  id: number;
  x: number;
  y: number;
  spinSign: 1 | -1;
}

/**
 * Refined architectural 3D perspective stage with warm brass orbital depth rings,
 * subtle floor horizon plane, scroll-linked tilt, and click-reactive brass ripples.
 */
export function Vintage3DBackdrop({ isPaused }: Vintage3DBackdropProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const pausedFlag = isPaused ? 'true' : 'false';

  const [clickCount, setClickCount] = useState(0);
  const [pulses, setPulses] = useState<ClickPulse[]>([]);

  const { scrollYProgress } = useScroll();
  const rigRotateX = useTransform(scrollYProgress, [0, 0.5, 1], [0, 14, -10]);
  const rigRotateY = useTransform(scrollYProgress, [0, 0.5, 1], [0, -12, 14]);
  const rigScale = useTransform(scrollYProgress, [0, 0.5, 1], [1, 1.09, 0.96]);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const handlePointerDown = (e: PointerEvent) => {
      const id = Date.now() + Math.random();
      const spinSign: 1 | -1 = Math.random() > 0.5 ? 1 : -1;

      setClickCount((c) => c + 1);
      setPulses((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, spinSign }]);

      window.setTimeout(() => {
        setPulses((prev) => prev.filter((p) => p.id !== id));
      }, 1050);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [prefersReducedMotion]);

  const clickSpinDeg = (clickCount % 8) * 28;
  const clickTiltDeg = clickCount % 2 === 0 ? 5 : -5;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 58% at 50% 22%, rgba(200, 121, 65, 0.16), transparent 65%), radial-gradient(ellipse 65% 50% at 85% 78%, rgba(212, 163, 115, 0.1), transparent 62%), #0F0D0B',
        }}
      />

      {!prefersReducedMotion && pulses.length > 0 && (
        <m.div
          key={`flash-${clickCount}`}
          initial={{ opacity: 0.25, scale: 0.9 }}
          animate={{ opacity: 0, scale: 1.2 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(230, 190, 122, 0.18), transparent 58%)',
          }}
        />
      )}

      <div
        data-paused={pausedFlag}
        className="luma-float-orb absolute -top-24 left-[8%] h-[420px] w-[420px] rounded-full bg-[#C87941]/12 blur-[120px]"
      />
      <div
        data-paused={pausedFlag}
        style={{ animationDelay: '-5.5s' }}
        className="luma-float-orb absolute right-[8%] bottom-[-90px] h-[440px] w-[440px] rounded-full bg-[#D4A373]/10 blur-[130px]"
      />

      {/* Architectural 3D Stage */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ perspective: '960px' }}
      >
        <m.div
          style={
            prefersReducedMotion
              ? { transformStyle: 'preserve-3d' }
              : {
                  transformStyle: 'preserve-3d',
                  rotateX: rigRotateX,
                  rotateY: rigRotateY,
                  scale: rigScale,
                }
          }
          className="relative flex h-[620px] w-[620px] items-center justify-center sm:h-[840px] sm:w-[840px]"
        >
          <m.div
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    rotateZ: clickSpinDeg,
                    rotateX: clickCount === 0 ? 0 : clickTiltDeg,
                    scale: pulses.length > 0 ? 1.06 : 1,
                  }
            }
            transition={{ type: 'spring', stiffness: 120, damping: 16 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative flex h-full w-full items-center justify-center"
          >
            <div
              data-paused={pausedFlag}
              className="luma-orbit-cw absolute h-[90%] w-[90%] rounded-full border border-[#D4A373]/28 shadow-[0_0_70px_rgba(212,163,115,0.1)]"
            >
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#E6BE7A]" />
            </div>

            <div
              data-paused={pausedFlag}
              className="luma-orbit-ccw absolute h-[70%] w-[70%] rounded-full border border-dashed border-[#C87941]/28"
            />

            <div
              data-paused={pausedFlag}
              className="luma-orbit-vertical absolute h-[54%] w-[54%] rounded-full border border-[#E6BE7A]/16"
            />
          </m.div>
        </m.div>

        {/* Subtle receding architectural floor plane */}
        <div
          className="absolute right-[-20%] -bottom-36 left-[-20%] h-[320px] opacity-28"
          style={{
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent 82%)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent 82%)',
          }}
        >
          <div
            data-paused={pausedFlag}
            className="luma-grid-glide h-[200%] w-full"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(212, 163, 115, 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(212, 163, 115, 0.2) 1px, transparent 1px)',
              backgroundSize: '80px 80px',
            }}
          />
        </div>
      </div>

      {/* Click-reactive 3D Brass Ripples */}
      {!prefersReducedMotion &&
        pulses.map((pulse) => (
          <div
            key={pulse.id}
            style={{
              left: `${pulse.x}px`,
              top: `${pulse.y}px`,
              perspective: '600px',
            }}
            className="fixed -translate-x-1/2 -translate-y-1/2"
          >
            <m.div
              initial={{ scale: 0.15, opacity: 0.8, rotateX: 48, rotateZ: 0 }}
              animate={{
                scale: 2.6,
                opacity: 0,
                rotateX: 60,
                rotateZ: 75 * pulse.spinSign,
              }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="h-32 w-32 rounded-full border border-[#E6BE7A] shadow-[0_0_24px_rgba(230,190,122,0.38)]"
            />
            <m.div
              initial={{ scale: 0.1, opacity: 0.65, rotateX: 35 }}
              animate={{ scale: 1.9, opacity: 0, rotateX: 52 }}
              transition={{ duration: 0.72, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 rounded-full border border-dashed border-[#C87941]"
            />
          </div>
        ))}

      <div className="vintage-grain absolute inset-0" />
    </div>
  );
}
