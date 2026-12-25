'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';

interface CountdownScreenProps {
  serverNowMs: number;
  targetMs: number;
  unlockAtIso: string;
  isUnlocked: boolean;
  onCountdownReachZero: () => void;
  onContinueUnlocked: () => void;
}

function pad2(val: number): string {
  return String(Math.max(0, val)).padStart(2, '0');
}

function formatWibTarget(iso: string): string {
  try {
    const d = new Date(iso);
    return (
      d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      }) +
      ', ' +
      d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
      }) +
      ' WIB'
    );
  } catch {
    return '31 Desember 2026, 00:00 WIB';
  }
}

export function CountdownScreen({
  serverNowMs,
  targetMs,
  unlockAtIso,
  isUnlocked,
  onCountdownReachZero,
  onContinueUnlocked,
}: CountdownScreenProps) {
  const clockOffsetRef = useRef<number>(serverNowMs - Date.now());
  const reachedZeroRef = useRef<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const firedFinaleConfettiRef = useRef<boolean>(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [needsTapToPlay, setNeedsTapToPlay] = useState<boolean>(false);
  const [showContinueCta, setShowContinueCta] = useState<boolean>(false);
  const [videoEnded, setVideoEnded] = useState<boolean>(false);

  useEffect(() => {
    clockOffsetRef.current = serverNowMs - Date.now();
  }, [serverNowMs]);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, targetMs - serverNowMs)
  );

  const launchFinaleConfetti = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const goldPalette = ['#FFD166', '#F59E0B', '#FEC69B', '#FFFFFF', '#FF6B6B'];
    confetti({
      particleCount: 80,
      spread: 100,
      startVelocity: 42,
      origin: { x: 0.5, y: 0.52 },
      colors: goldPalette,
      shapes: ['circle', 'star'],
    });
  }, []);

  const scheduleFallbackCta = useCallback(() => {
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = setTimeout(() => {
      setShowContinueCta(true);
    }, 7000);
  }, []);

  // Attempt unmuted playback when unlocked; if browser blocks unmuted autoplay, pause cleanly at 0:00 for 1 tap
  useEffect(() => {
    if (!isUnlocked) {
      setNeedsTapToPlay(false);
      setShowContinueCta(false);
      setVideoEnded(false);
      firedFinaleConfettiRef.current = false;
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    const tryPlayUnmuted = async () => {
      try {
        video.muted = false;
        video.currentTime = 0;
        await video.play();
        setNeedsTapToPlay(false);
        scheduleFallbackCta();
      } catch {
        // Browser requires a user tap before playing unmuted video
        video.pause();
        video.currentTime = 0;
        setNeedsTapToPlay(true);
      }
    };

    tryPlayUnmuted();
    return () => {
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    };
  }, [isUnlocked, scheduleFallbackCta]);

  useEffect(() => {
    if (isUnlocked) {
      setRemainingMs(0);
      return;
    }

    const tick = () => {
      const estimatedServerNow = Date.now() + clockOffsetRef.current;
      const diff = Math.max(0, targetMs - estimatedServerNow);
      setRemainingMs(diff);

      if (diff <= 0 && !reachedZeroRef.current) {
        reachedZeroRef.current = true;
        onCountdownReachZero();
      }
    };

    tick();
    const timer = setInterval(tick, 400);
    return () => clearInterval(timer);
  }, [isUnlocked, targetMs, onCountdownReachZero]);

  function handleVideoTimeUpdate() {
    const video = videoRef.current;
    if (!video) return;
    if (video.currentTime >= 6.8) {
      setShowContinueCta(true);
      if (!firedFinaleConfettiRef.current) {
        firedFinaleConfettiRef.current = true;
        launchFinaleConfetti();
      }
    }
  }

  function handleVideoEnded() {
    setVideoEnded(true);
    setShowContinueCta(true);
    if (!firedFinaleConfettiRef.current) {
      firedFinaleConfettiRef.current = true;
      launchFinaleConfetti();
    }
  }

  async function handleStartWithSound() {
    const video = videoRef.current;
    if (!video) return;
    firedFinaleConfettiRef.current = false;
    setVideoEnded(false);
    setNeedsTapToPlay(false);
    video.muted = false;
    if (video.ended || needsTapToPlay) {
      video.currentTime = 0;
    }
    try {
      await video.play();
      scheduleFallbackCta();
    } catch {
      setNeedsTapToPlay(true);
    }
  }

  async function handleReplayVideo() {
    const video = videoRef.current;
    if (!video) return;
    firedFinaleConfettiRef.current = false;
    setVideoEnded(false);
    setNeedsTapToPlay(false);
    video.muted = false;
    video.currentTime = 0;
    try {
      await video.play();
      scheduleFallbackCta();
    } catch {
      setNeedsTapToPlay(true);
    }
  }

  const parts = useMemo(() => {
    const totalSec = Math.floor(remainingMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    return {
      days: pad2(days),
      hours: pad2(hours),
      minutes: pad2(minutes),
      seconds: pad2(seconds),
    };
  }, [remainingMs]);

  const formattedDateChip = useMemo(() => {
    try {
      return new Date(unlockAtIso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      });
    } catch {
      return '31 Des 2026';
    }
  }, [unlockAtIso]);

  return (
    <AnimatePresence mode="wait">
      {!isUnlocked ? (
        <motion.div
          key="locked-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="relative min-h-screen flex flex-col justify-between px-page-margin pt-gutter-xl pb-20 max-w-md mx-auto overflow-hidden"
        >
          {/* Subtle floating ambient warm orbs */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" aria-hidden="true">
            <motion.div
              animate={{ y: [0, -14, 0], x: [0, 8, 0] }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-16 -right-12 w-56 h-56 rounded-full bg-secondary-container/35 blur-3xl"
            />
            <motion.div
              animate={{ y: [0, 14, 0], x: [0, -10, 0] }}
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute bottom-8 -left-16 w-64 h-64 rounded-full bg-primary-container/15 blur-3xl"
            />
          </div>

          {/* Top Lock Status */}
          <motion.header
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
            className="flex items-center justify-between gap-gutter-sm"
          >
            <div className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container px-gutter-md py-gutter-xs border border-outline-variant">
              <span className="material-symbols-outlined text-label-sm text-primary" aria-hidden="true">
                lock
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">
                Terkunci • WIB (UTC+7)
              </span>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {formattedDateChip}
            </span>
          </motion.header>

          <motion.main
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col items-center text-center gap-gutter-xl my-auto py-gutter-xl"
          >
            {/* Hero Card */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.25 }}
              className="relative w-full rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest shadow-sm"
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden="true">
                <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-lh-sweep" />
              </div>

              <div className="relative overflow-hidden">
                <motion.img
                  initial={{ scale: 1.05 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.8, ease: [0.2, 0, 0, 1] }}
                  src="/images/wait-mj-hero.jpg"
                  alt="Dr Doom — Tunggu ya MJ!"
                  className="w-full aspect-[4/5] object-cover object-[50%_68%]"
                />
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-secondary-container text-title-md absolute top-3 right-3 animate-lh-twinkle drop-shadow"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  auto_awesome
                </span>
              </div>

              <div className="p-gutter-lg flex flex-col items-center gap-gutter-sm">
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.15, duration: 0.35 }}
                  role="status"
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs"
                >
                  <span
                    className="material-symbols-outlined text-label-sm animate-wc-bob"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    favorite
                  </span>
                  <span className="font-label text-label-sm">hmmm ini apa ya?</span>
                </motion.span>

                <motion.h1
                  initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ delay: 0.22, duration: 0.6, ease: [0.2, 0, 0, 1] }}
                  className="font-headline text-display-lg-mobile md:text-display-lg text-primary text-balance"
                >
                  Tunggu ya MJ! hihi
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.32, duration: 0.4 }}
                  className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose"
                >
                  Kata Dr Doom Aplikasi ini belum bisa dibuka ya, nanti kalo timer nya abis baru bisa dibuka. kamu yang sabar yaaa nunggunya buyyy!
                </motion.p>
              </div>
            </motion.div>

            {/* Countdown Grid */}
            <section
              aria-label="Hitung mundur menuju waktu buka"
              className="w-full grid grid-cols-4 gap-gutter-sm"
            >
              {[
                { label: 'Hari', value: parts.days },
                { label: 'Jam', value: parts.hours },
                { label: 'Menit', value: parts.minutes },
                { label: 'Detik', value: parts.seconds },
              ].map((item, idx) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.28 + idx * 0.06, duration: 0.35 }}
                  className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col items-center gap-gutter-xs"
                >
                  <motion.span
                    key={item.value}
                    initial={{ y: -4, opacity: 0.7 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="font-mono text-mono-lg text-primary tabular-nums"
                  >
                    {item.value}
                  </motion.span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {item.label}
                  </span>
                </motion.div>
              ))}
            </section>

            <p className="font-body text-label-sm text-on-surface-variant">
              Terbuka otomatis pada {formatWibTarget(unlockAtIso)}
            </p>
          </motion.main>

          <footer className="flex items-center justify-center pt-gutter-md border-t border-outline-variant/60">
            <span className="font-label text-label-sm text-on-surface-variant/80">
              Waktu disinkronkan langsung dengan server
            </span>
          </footer>
        </motion.div>
      ) : (
        <motion.div
          key="newyear-video-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          onClick={needsTapToPlay ? handleStartWithSound : undefined}
          className={`fixed inset-0 z-[950] bg-black text-white flex flex-col items-center justify-between overflow-hidden ${
            needsTapToPlay ? 'cursor-pointer' : ''
          }`}
          style={{
            paddingTop: 'max(16px, env(safe-area-inset-top))',
            paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
          }}
        >
          {/* Full-screen Fireworks Video (sound ALWAYS ON, no mute toggle) */}
          <video
            ref={videoRef}
            src="/videos/happy-new-year-2027.mp4"
            playsInline
            preload="auto"
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={handleVideoEnded}
            className="absolute inset-0 w-full h-full object-contain bg-black"
          />

          {/* Subtle top & bottom gradient scrims */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/85 via-black/45 to-transparent"
          />

          {/* Top Bar */}
          <div className="relative z-10 w-full max-w-md px-page-margin flex items-center justify-between gap-gutter-sm">
            <span className="inline-flex items-center gap-gutter-xs rounded-full bg-white/15 backdrop-blur-md border border-amber-300/35 px-gutter-md py-gutter-xs font-mono text-label-sm text-amber-200">
              <span
                className="material-symbols-outlined text-label-lg text-amber-300"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                celebration
              </span>
              <span>Happy New Year 2027</span>
            </span>

            {!needsTapToPlay && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-gutter-md py-gutter-xs font-label text-label-sm text-amber-100">
                <span className="material-symbols-outlined text-label-lg text-amber-300" aria-hidden="true">
                  volume_up
                </span>
                <span>Suara Aktif</span>
              </span>
            )}
          </div>

          {/* 1-Tap Gate when mobile browser requires user gesture to play unmuted audio */}
          {needsTapToPlay && !videoEnded && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="relative z-20 my-auto px-page-margin w-full max-w-sm flex flex-col items-center text-center gap-gutter-md"
            >
              <motion.div
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 flex items-center justify-center shadow-2xl"
              >
                <span
                  className="material-symbols-outlined text-display-lg"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  play_arrow
                </span>
              </motion.div>

              <div className="rounded-xl bg-black/70 backdrop-blur-md border border-amber-300/35 px-gutter-xl py-gutter-lg flex flex-col items-center gap-gutter-xs shadow-2xl">
                <span className="font-mono text-mono-sm text-amber-300">
                  00:00 WIB • Gerbang Terbuka
                </span>
                <h2 className="font-headline text-headline-md text-white text-balance">
                  Kejutan Tahun Baru 2027 Siap!
                </h2>
                <p className="font-body text-body-md text-amber-100/90">
                  Ketuk layar di mana saja untuk memutar kembang api dengan suara penuh.
                </p>
              </div>
            </motion.div>
          )}

          {/* Bottom Controls Overlay */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md px-page-margin mt-auto flex flex-col items-center gap-gutter-sm"
          >
            <AnimatePresence>
              {showContinueCta ? (
                <motion.div
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
                  className="w-full flex flex-col items-center gap-gutter-sm"
                >
                  <p className="font-headline italic text-title-lg text-amber-200 text-center drop-shadow">
                    Happy Newyear MJ! ✨ Perjalanan Bogor kita sudah siap dibuka.
                  </p>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={onContinueUnlocked}
                    className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-gradient-to-r from-amber-400 to-secondary-container text-stone-950 px-gutter-xl py-gutter-md font-label text-label-lg font-semibold shadow-xl"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      map
                    </span>
                    <span>Buka Peta &amp; Jadwal</span>
                  </motion.button>
                  <button
                    type="button"
                    onClick={handleReplayVideo}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-gutter-lg py-gutter-xs font-label text-label-sm text-white/90"
                  >
                    <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                      replay
                    </span>
                    <span>Putar Ulang Kembang Api</span>
                  </button>
                </motion.div>
              ) : (
                !needsTapToPlay && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.75 }}
                    type="button"
                    onClick={onContinueUnlocked}
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-gutter-md py-gutter-xs font-label text-label-sm text-white/80 hover:opacity-100"
                  >
                    <span>Lewati ke Peta &amp; Jadwal →</span>
                  </motion.button>
                )
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
