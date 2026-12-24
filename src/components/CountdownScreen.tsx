'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

  useEffect(() => {
    clockOffsetRef.current = serverNowMs - Date.now();
  }, [serverNowMs]);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, targetMs - serverNowMs)
  );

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
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [isUnlocked, targetMs, onCountdownReachZero]);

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
    <div className="relative min-h-screen flex flex-col justify-between px-page-margin py-gutter-xl max-w-md mx-auto overflow-hidden">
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
            {isUnlocked ? 'lock_open' : 'lock'}
          </span>
          <span className="font-label text-label-sm text-on-surface-variant">
            {isUnlocked ? 'Terbuka • WIB (UTC+7)' : 'Terkunci • WIB (UTC+7)'}
          </span>
        </div>
        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {formattedDateChip}
        </span>
      </motion.header>

      <AnimatePresence mode="wait">
        {!isUnlocked ? (
          <motion.main
            key="locked-view"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -14 }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col items-center text-center gap-gutter-xl my-auto py-gutter-xl"
          >
            {/* Envelope & Wax Seal Hero Card */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.25 }}
              className="relative w-full rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest shadow-sm"
            >
              {/* Shimmer sweep */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden="true">
                <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-lh-sweep" />
              </div>

              <div className="relative overflow-hidden">
                <motion.img
                  initial={{ scale: 1.06 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.8, ease: [0.2, 0, 0, 1] }}
                  src="/images/envelope-wax.png"
                  alt="Amplop surat kejutan dengan segel lilin hangat untuk MJ"
                  className="w-full h-48 object-cover"
                />
                {/* Twinkle sparkles */}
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
                  <span className="font-label text-label-sm">Kejutan Anniversary ke-2</span>
                </motion.span>

                <motion.h1
                  initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ delay: 0.22, duration: 0.6, ease: [0.2, 0, 0, 1] }}
                  className="font-headline text-display-lg-mobile md:text-display-lg text-primary text-balance"
                >
                  Wait ya MJ!
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.32, duration: 0.4 }}
                  className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose"
                >
                  Halaman ini masih terkunci sampai pergantian tahun. Sabar sebentar ya, ada perjalanan spesial di Bogor menunggu kita.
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
        ) : (
          <motion.main
            key="unlocked-view"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.5, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col items-center text-center gap-gutter-xl my-auto py-gutter-xl"
          >
            <div className="relative w-full rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-xl flex flex-col items-center gap-gutter-lg overflow-hidden">
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-secondary-container/25 to-transparent animate-lh-sweep" />
              </div>

              <motion.div
                initial={{ scale: 0.7, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                className="w-16 h-16 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center animate-wc-bob"
              >
                <span
                  className="material-symbols-outlined text-headline-lg"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  celebration
                </span>
              </motion.div>

              <div className="flex flex-col gap-gutter-sm">
                <span className="font-mono text-mono-sm text-secondary">
                  00:00 WIB • Gerbang Terbuka
                </span>
                <motion.h1
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.45 }}
                  className="font-headline text-display-lg-mobile md:text-display-lg text-primary text-balance"
                >
                  Happy Newyear MJ!
                </motion.h1>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Waktunya tiba! Peta jejak dan jadwal perjalanan kita di Bogor untuk 1 Januari 2027 sudah bisa dibuka.
                </p>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={onContinueUnlocked}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  map
                </span>
                <span>Buka Peta &amp; Jadwal</span>
              </motion.button>
            </div>
          </motion.main>
        )}
      </AnimatePresence>

      <footer className="flex items-center justify-center pt-gutter-md border-t border-outline-variant/60">
        <span className="font-label text-label-sm text-on-surface-variant/80">
          Waktu disinkronkan langsung dengan server
        </span>
      </footer>
    </div>
  );
}
