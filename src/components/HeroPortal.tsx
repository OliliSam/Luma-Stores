import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  LogOut,
  Music2,
  Pause,
  Play,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PortalStage } from '@/types/store';
import { hasPermission, ROLE_LABELS, type AuthSession } from '@/utils/rbac';
import { LumaLogo } from './LumaLogo';

interface HeroPortalProps {
  session: AuthSession;
  isPaused: boolean;
  onTogglePause: () => void;
  onChoosePortal: (portal: 'buyer' | 'seller' | 'admin') => void;
  onLogout: () => void;
}

// Symmetrical Contra-style loop: slit -> vertical pill -> circle -> 2:1 stadium -> circle -> vertical pill -> slit
const LOOP_SEQUENCE: ReadonlyArray<{ stage: PortalStage; durationMs: number }> = [
  { stage: 0, durationMs: 650 },
  { stage: 1, durationMs: 680 },
  { stage: 2, durationMs: 850 },
  { stage: 3, durationMs: 3600 },
  { stage: 2, durationMs: 700 },
  { stage: 1, durationMs: 620 },
];

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HeroPortal({
  session,
  isPaused,
  onTogglePause,
  onChoosePortal,
  onLogout,
}: HeroPortalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [stepIndex, setStepIndex] = useState<number>(prefersReducedMotion ? 3 : 0);
  const [ambientMode, setAmbientMode] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth,
  );

  const stage: PortalStage = prefersReducedMotion ? 3 : LOOP_SEQUENCE[stepIndex].stage;

  // Soft calm generative ambient background music via Web Audio API
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const musicBusRef = useRef<AudioNode | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const musicStepRef = useRef(0);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      setStepIndex(3);
      return;
    }
    if (isPaused) return;
    if (isInteracting && stepIndex === 3) return;

    const { durationMs } = LOOP_SEQUENCE[stepIndex];
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => (prev + 1) % LOOP_SEQUENCE.length);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [stepIndex, isPaused, isInteracting, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        gainNodeRef.current = null;
        musicBusRef.current = null;
      }
    };
  }, []);

  const playSoftTone = useCallback(
    (ctx: AudioContext, destination: AudioNode, freq: number, durationSec: number, peakGain: number) => {
      const now = ctx.currentTime;
      const oscMain = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const env = ctx.createGain();
      const harmGain = ctx.createGain();

      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, now);

      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.setValueAtTime(freq * 2, now);
      harmGain.gain.setValueAtTime(0.14, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + 0.14);
      env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      oscMain.connect(env);
      oscHarmonic.connect(harmGain);
      harmGain.connect(env);
      env.connect(destination);

      oscMain.start(now);
      oscHarmonic.start(now);
      oscMain.stop(now + durationSec + 0.08);
      oscHarmonic.stop(now + durationSec + 0.08);
    },
    [],
  );

  const startMusicLoop = useCallback(
    (ctx: AudioContext, bus: AudioNode) => {
      if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
      }

      const progression: Array<{ chord: number[]; melody: number[] }> = [
        { chord: [174.61, 220.0, 261.63, 329.63], melody: [329.63, 392.0, 440.0, 392.0] },
        { chord: [164.81, 196.0, 246.94, 293.66], melody: [293.66, 392.0, 493.88, 392.0] },
        { chord: [146.83, 174.61, 220.0, 261.63], melody: [329.63, 349.23, 440.0, 329.63] },
        { chord: [130.81, 196.0, 246.94, 329.63], melody: [392.0, 493.88, 523.25, 392.0] },
      ];

      const tick = () => {
        const step = musicStepRef.current;
        const bar = progression[Math.floor(step / 4) % progression.length];
        const beatInBar = step % 4;

        if (beatInBar === 0) {
          bar.chord.forEach((freq, idx) => {
            window.setTimeout(() => {
              if (audioCtxRef.current && musicBusRef.current) {
                playSoftTone(audioCtxRef.current, musicBusRef.current, freq, 3.6, 0.11);
              }
            }, idx * 55);
          });
        }

        const melodyFreq = bar.melody[beatInBar];
        playSoftTone(ctx, bus, melodyFreq, 1.9, 0.13);

        musicStepRef.current = (step + 1) % (progression.length * 4);
      };

      tick();
      musicTimerRef.current = window.setInterval(tick, 920);
    },
    [playSoftTone],
  );

  const toggleAudio = useCallback(async () => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(1350, ctx.currentTime);
        lowpass.Q.setValueAtTime(0.7, ctx.currentTime);

        const delay = ctx.createDelay(1.0);
        delay.delayTime.setValueAtTime(0.42, ctx.currentTime);
        const feedback = ctx.createGain();
        feedback.gain.setValueAtTime(0.28, ctx.currentTime);
        const wetGain = ctx.createGain();
        wetGain.gain.setValueAtTime(0.32, ctx.currentTime);

        lowpass.connect(masterGain);
        lowpass.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wetGain);
        wetGain.connect(masterGain);

        masterGain.connect(ctx.destination);

        audioCtxRef.current = ctx;
        gainNodeRef.current = masterGain;
        musicBusRef.current = lowpass;
      }

      const ctx = audioCtxRef.current;
      const gain = gainNodeRef.current;
      const bus = musicBusRef.current;
      if (!ctx || !gain || !bus) return;

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const nextEnabled = !audioEnabled;
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
      gain.gain.linearRampToValueAtTime(nextEnabled ? 0.55 : 0.0001, now + 0.35);

      if (nextEnabled) {
        musicStepRef.current = 0;
        startMusicLoop(ctx, bus);
      } else if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }

      setAudioEnabled(nextEnabled);
    } catch {
      setAudioEnabled(false);
    }
  }, [audioEnabled, startMusicLoop]);

  const isCompactViewport = viewportWidth < 768;

  const portalDimensions = useMemo(() => {
    if (isCompactViewport) {
      const mobileMaxW = Math.max(250, Math.min(viewportWidth - 40, 380));
      const mobileCircle = Math.round(mobileMaxW * 0.62);
      switch (stage) {
        case 0:
          return { width: 3, height: 68, borderRadius: 3 };
        case 1:
          return { width: 76, height: 196, borderRadius: 999 };
        case 2:
          return { width: mobileCircle, height: mobileCircle, borderRadius: 9999 };
        case 3:
          return { width: mobileMaxW, height: Math.round(mobileMaxW * 0.5), borderRadius: 9999 };
      }
    }

    const desktopStadiumW = Math.min(Math.round(viewportWidth * 0.44), 590);
    const desktopCircle = Math.min(Math.round(viewportWidth * 0.22), 280);
    switch (stage) {
      case 0:
        return { width: 3, height: 92, borderRadius: 3 };
      case 1:
        return { width: 108, height: 248, borderRadius: 999 };
      case 2:
        return { width: desktopCircle, height: desktopCircle, borderRadius: 9999 };
      case 3:
        return { width: desktopStadiumW, height: Math.round(desktopStadiumW * 0.5), borderRadius: 9999 };
    }
  }, [stage, isCompactViewport, viewportWidth]);

  const showChrome = stage >= 2;
  const showInPillControls = stage >= 3;
  const stageDuration = prefersReducedMotion ? 0 : 0.72;

  return (
    <section
      id="hero"
      aria-label="Luma Stores Hero"
      className="relative z-10 flex min-h-[100svh] w-full flex-col justify-between overflow-x-clip px-5 py-6 transition-colors duration-700 sm:px-10 sm:py-8 lg:px-14"
      style={{
        backgroundColor: stage === 0 ? 'rgba(11, 9, 8, 0.72)' : 'transparent',
      }}
    >
      {/* Curved warm brass architectural arcs synced with portal loop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <m.path
          d="M -120 260 Q 720 -120 1560 310"
          fill="none"
          stroke="rgba(212, 163, 115, 0.2)"
          strokeWidth="1.25"
          initial={{
            pathLength: prefersReducedMotion ? 1 : 0,
            opacity: prefersReducedMotion ? 1 : 0,
          }}
          animate={{
            pathLength: stage === 0 ? 0 : stage === 1 ? 0.48 : 1,
            opacity: stage === 0 ? 0 : 1,
          }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.9, ease: EDITORIAL_EASE }}
        />
        <m.path
          d="M -160 680 Q 720 960 1600 560"
          fill="none"
          stroke="rgba(200, 121, 65, 0.24)"
          strokeWidth="1.25"
          initial={{
            pathLength: prefersReducedMotion ? 1 : 0,
            opacity: prefersReducedMotion ? 1 : 0,
          }}
          animate={{
            pathLength: stage === 0 ? 0 : stage === 1 ? 0.45 : 1,
            opacity: stage === 0 ? 0 : 1,
          }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.95, ease: EDITORIAL_EASE }}
        />
      </svg>

      {/* Minimal Homepage Header: ONLY Luma Stores Logo (+ active session pill if signed in) */}
      <m.header
        inert={!showChrome || undefined}
        onMouseEnter={() => setIsInteracting(true)}
        onMouseLeave={() => setIsInteracting(false)}
        initial={false}
        animate={{
          opacity: showChrome ? 1 : 0,
          y: showChrome ? 0 : -16,
        }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: EDITORIAL_EASE }}
        className={`relative z-20 flex w-full items-center justify-between gap-4 ${
          showChrome ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <a
          href="#hero"
          aria-label="Luma Stores Home"
          className="inline-flex min-h-[36px] items-center text-[#F3ECE1] no-underline"
        >
          <LumaLogo />
        </a>

        {session.role !== 'guest' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4A373]/30 bg-[#1D1713]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#E6BE7A] backdrop-blur-md">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {session.name} • {ROLE_LABELS[session.role]}
              </span>
            </span>
            {hasPermission(session, 'view:admin_portal') && (
              <button
                type="button"
                onClick={() => onChoosePortal('admin')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#E6BE7A] px-3.5 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Portal</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#F3ECE1] backdrop-blur-md hover:border-rose-400/50 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </m.header>

      {/* Centerpiece: LU | [Morphing Aperture Portal] | MA */}
      <main className="relative z-10 my-auto flex flex-col items-center justify-center py-6">
        <h1 className="sr-only">
          Luma Stores — Home Appliances &amp; Inverter-Ready Living in Nigeria
        </h1>

        {isCompactViewport && stage >= 2 && (
          <m.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: EDITORIAL_EASE }}
            aria-hidden="true"
            className="font-display mb-4 flex items-center gap-3 text-[2.4rem] font-extrabold tracking-[-0.04em] text-[#F3ECE1] uppercase"
          >
            <span>LU</span>
            <span className="h-6 w-[2px] rounded-full bg-[#D4A373]" />
            <span>MA</span>
          </m.div>
        )}

        <div className="flex items-center justify-center">
          {(!isCompactViewport || stage < 2) && (
            <m.span
              aria-hidden="true"
              initial={false}
              animate={{
                x: stage === 0 ? -6 : stage === 1 ? -14 : -24,
              }}
              transition={{ duration: stageDuration, ease: EDITORIAL_EASE }}
              className="font-display select-none text-[clamp(3.2rem,8.2vw,7.4rem)] leading-none font-extrabold tracking-[-0.04em] text-[#F3ECE1] uppercase drop-shadow-[0_12px_36px_rgba(0,0,0,0.6)]"
            >
              LU
            </m.span>
          )}

          {/* Central Morphing Stadium Portal */}
          <m.div
            onMouseEnter={() => setIsInteracting(true)}
            onMouseLeave={() => setIsInteracting(false)}
            initial={false}
            animate={{
              width: portalDimensions.width,
              height: portalDimensions.height,
              borderRadius: portalDimensions.borderRadius,
            }}
            transition={{ duration: stageDuration, ease: EDITORIAL_EASE }}
            className="relative shrink-0 overflow-hidden bg-[#171310] ring-1 ring-[#D4A373]/45 shadow-[0_32px_95px_-16px_rgba(200,121,65,0.48)]"
          >
            <img
              src="/images/hero-interior.jpg"
              alt="Sunlit modern Nigerian living and kitchen interior with matte obsidian inverter refrigerator and split air conditioner"
              width={1280}
              height={720}
              fetchPriority="high"
              loading="eager"
              data-paused={isPaused || ambientMode ? 'true' : 'false'}
              style={{ filter: 'contrast(1.04) saturate(1.08) sepia(0.08)' }}
              className={`luma-portal-drift h-full w-full object-cover transition-opacity duration-500 ${
                ambientMode ? 'opacity-0' : 'opacity-100'
              }`}
            />

            <div
              aria-hidden="true"
              className={`absolute inset-0 transition-opacity duration-500 ${
                ambientMode ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 28% 35%, rgba(212,163,115,0.72), transparent 55%), radial-gradient(circle at 75% 65%, rgba(99,185,149,0.5), transparent 58%), linear-gradient(135deg, #171310 0%, #2A1F17 100%)',
              }}
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F0D0B]/70 via-transparent to-[#0F0D0B]/20"
            />

            <m.div
              inert={!showInPillControls || undefined}
              initial={false}
              animate={{
                opacity: showInPillControls ? 1 : 0,
              }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.4,
                delay: showInPillControls ? 0.08 : 0,
              }}
              className={`absolute inset-0 flex items-center justify-between px-4 sm:px-6 ${
                showInPillControls ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={() => setAmbientMode((v) => !v)}
                aria-label="Calm ambient glow mode"
                aria-pressed={ambientMode}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F3ECE1]/30 bg-[#100E0C]/65 text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-110 hover:border-[#E6BE7A] hover:bg-[#100E0C]/85"
              >
                {ambientMode ? (
                  <Sparkles className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
                ) : (
                  <Music2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <div className="mt-auto mb-3 flex items-center gap-2 rounded-full border border-[#D4A373]/40 bg-[#100E0C]/75 px-3 py-1 text-[11px] font-medium text-[#F3ECE1] backdrop-blur-md">
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label={isPaused ? 'Play hero motion' : 'Pause hero motion'}
                  className="inline-flex min-h-[24px] items-center gap-1.5 text-[#F3ECE1] transition-colors hover:text-[#E6BE7A]"
                >
                  {isPaused ? (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <span aria-hidden="true" className="h-3 w-px bg-[#F3ECE1]/25" />
                <span className="hidden text-[#D4A373] sm:inline">Lagos • Abuja</span>
              </div>

              <button
                type="button"
                onClick={toggleAudio}
                aria-label="Showroom ambient audio"
                aria-pressed={audioEnabled}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-3 text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-105 ${
                  audioEnabled
                    ? 'border-[#63B995] bg-[#13241D]/90 text-[#63B995] shadow-[0_0_20px_rgba(99,185,149,0.4)]'
                    : 'border-[#F3ECE1]/30 bg-[#100E0C]/65 hover:border-[#E6BE7A] hover:bg-[#100E0C]/85'
                }`}
              >
                {audioEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
                      <span className="luma-eq-bar h-3 w-0.5 origin-bottom bg-[#63B995]" />
                      <span
                        className="luma-eq-bar h-3 w-0.5 origin-bottom bg-[#63B995]"
                        style={{ animationDelay: '0.2s' }}
                      />
                      <span
                        className="luma-eq-bar h-3 w-0.5 origin-bottom bg-[#63B995]"
                        style={{ animationDelay: '0.4s' }}
                      />
                    </span>
                  </>
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </m.div>
          </m.div>

          {(!isCompactViewport || stage < 2) && (
            <m.span
              aria-hidden="true"
              initial={false}
              animate={{
                x: stage === 0 ? 6 : stage === 1 ? 14 : 24,
              }}
              transition={{ duration: stageDuration, ease: EDITORIAL_EASE }}
              className="font-display select-none text-[clamp(3.2rem,8.2vw,7.4rem)] leading-none font-extrabold tracking-[-0.04em] text-[#F3ECE1] uppercase drop-shadow-[0_12px_36px_rgba(0,0,0,0.6)]"
            >
              MA
            </m.span>
          )}
        </div>
      </main>

      {/* Bottom Strip: Editorial Copy + Expanding Divider + Buyer or Seller Gate Prompt */}
      <m.div
        inert={!showChrome || undefined}
        onMouseEnter={() => setIsInteracting(true)}
        onMouseLeave={() => setIsInteracting(false)}
        initial={false}
        animate={{
          opacity: showChrome ? 1 : 0,
          y: showChrome ? 0 : 20,
        }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: EDITORIAL_EASE }}
        className={`relative z-20 flex w-full flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-8 ${
          showChrome ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <p className="editorial-dropcap max-w-[330px] text-[13.5px] leading-[1.55] text-[#C9B9A6]">
          Factory-sealed inverter ACs, refrigerators, washers, and hybrid solar systems stocked
          locally in Lagos and Abuja—delivered and tested at your door.
        </p>

        <m.div
          aria-hidden="true"
          initial={false}
          animate={{
            scaleX: showChrome ? 1 : 0,
            opacity: showChrome ? 1 : 0,
          }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.7, ease: EDITORIAL_EASE }}
          className="hidden h-px flex-1 origin-center bg-gradient-to-r from-[#D4A373]/25 via-[#D4A373]/75 to-[#D4A373]/25 md:block"
        />

        <div className="flex flex-col items-start gap-2.5 md:items-end">
          <p className="text-[12px] font-semibold tracking-wide text-[#E6BE7A] uppercase">
            Are you a Buyer or a Seller?
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onChoosePortal('buyer')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F3ECE1] px-6 py-2.5 text-[13.5px] font-semibold text-[#100E0C] shadow-[0_12px_32px_-8px_rgba(212,163,115,0.45)] transition-all hover:scale-105 hover:bg-[#E6BE7A] hover:shadow-[0_18px_40px_-8px_rgba(230,190,122,0.65)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>I am a Buyer</span>
            </button>

            <button
              type="button"
              onClick={() => onChoosePortal('seller')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#D4A373]/45 bg-[#171310]/90 px-6 py-2.5 text-[13.5px] font-semibold text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-105 hover:border-[#C87941] hover:bg-[#241B15]"
            >
              <Store className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
              <span>I am a Seller</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChoosePortal('admin')}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#9E8C78] underline decoration-[#D4A373]/30 underline-offset-4 transition-colors hover:text-[#E6BE7A]"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Store Operations? Admin Portal</span>
          </button>
        </div>
      </m.div>
    </section>
  );
}
