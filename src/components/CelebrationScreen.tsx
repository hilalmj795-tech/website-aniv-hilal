'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { JourneyResponse } from '@/lib/types';

interface CelebrationScreenProps {
  journey: JourneyResponse;
  onBackToMap: () => void;
}

export function CelebrationScreen({ journey, onBackToMap }: CelebrationScreenProps) {
  const { settings, places, allDone } = journey;

  const allPhotos = useMemo(() => {
    const items: Array<{
      id: string;
      url: string;
      thumbUrl: string;
      caption: string;
      time: string;
      region: string;
      placeName: string;
    }> = [];

    places.forEach((place) => {
      place.photos.forEach((ph) => {
        items.push({
          id: ph.id,
          url: ph.url,
          thumbUrl: ph.thumbUrl,
          caption: ph.caption,
          time: place.time,
          region: place.region,
          placeName: place.name,
        });
      });
    });

    return items;
  }, [places]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<{
    url: string;
    caption: string;
    subtitle: string;
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Trigger romantic warm confetti on celebration enter
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const colors = ['#6F3326', '#FEC69B', '#344A3B', '#8C4A3B', '#FFB4A3'];
    confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.6 },
      colors,
    });

    const t = setTimeout(() => {
      confetti({
        particleCount: 35,
        angle: 60,
        spread: 55,
        origin: { x: 0.1, y: 0.65 },
        colors,
      });
      confetti({
        particleCount: 35,
        angle: 120,
        spread: 55,
        origin: { x: 0.9, y: 0.65 },
        colors,
      });
    }, 350);

    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    return () => {
      if (chimeTimerRef.current) clearInterval(chimeTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  function playWarmNote(freq: number) {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.25);
  }

  function toggleMusic() {
    const next = !isPlaying;
    setIsPlaying(next);

    if (settings.musicUrl) {
      if (!audioRef.current) {
        audioRef.current = new Audio(settings.musicUrl);
        audioRef.current.loop = true;
      }
      if (next) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
      return;
    }

    if (next) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = audioCtxRef.current || new AudioCtx();
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
        const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25];
        let step = 0;
        playWarmNote(notes[0]);
        chimeTimerRef.current = setInterval(() => {
          step = (step + 1) % notes.length;
          playWarmNote(notes[step]);
        }, 950);
      }
    } else if (chimeTimerRef.current) {
      clearInterval(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
  }

  const displayPolaroids =
    allPhotos.length > 0
      ? allPhotos
      : [
          {
            id: 'sample-1',
            url: '/images/memory-sample-1.png',
            thumbUrl: '/images/memory-sample-1.png',
            caption: 'Belum ada foto diunggah — unggah foto kenanganmu di Peta & Jadwal!',
            time: '15.00 WIB',
            region: 'Kota Bogor',
            placeName: 'Kenangan Bogor',
          },
          {
            id: 'sample-2',
            url: '/images/memory-sample-2.png',
            thumbUrl: '/images/memory-sample-2.png',
            caption: 'Setiap momen di perjalanan Bogor akan tampil otomatis di kolase ini.',
            time: '21.00 WIB',
            region: 'Kab. Bogor',
            placeName: 'Kenangan Bogor',
          },
        ];

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-3xl mx-auto px-page-margin py-gutter-xl gap-gutter-xl">
      {/* Top Action Bar */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex items-center justify-between gap-gutter-sm"
      >
        <button
          type="button"
          onClick={onBackToMap}
          className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
            arrow_back
          </span>
          <span>Peta &amp; Jadwal</span>
        </button>

        {settings.musicEnabled && (
          <button
            type="button"
            onClick={toggleMusic}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-primary hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
              {isPlaying ? 'pause_circle' : 'music_note'}
            </span>
            <span>{isPlaying ? 'Jeda Musik' : 'Putar Musik'}</span>
          </button>
        )}
      </motion.header>

      {/* Celebration Hero Card */}
      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.2, 0, 0, 1] }}
        className="relative rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden"
      >
        {/* Shimmer sweep */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden="true">
          <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-lh-sweep" />
        </div>

        <div className="relative overflow-hidden">
          <motion.img
            initial={{ scale: 1.07 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
            src="/images/anniversary-hero.png"
            alt="Buket mawar terakota hangat dan kartu ucapan anniversary"
            className="w-full h-56 object-cover"
          />

          {/* Floating Hearts */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {[
              { right: '16px', delay: 0, color: 'text-primary' },
              { right: '46px', delay: 1.1, color: 'text-secondary' },
              { right: '76px', delay: 2.0, color: 'text-primary-container' },
            ].map((h, idx) => (
              <motion.span
                key={idx}
                initial={{ y: 90, opacity: 0, scale: 0.8 }}
                animate={{
                  y: -40,
                  opacity: [0, 0.85, 0],
                  scale: [0.85, 1.1, 0.95],
                }}
                transition={{
                  duration: 3.8,
                  delay: h.delay,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                style={{ right: h.right, bottom: '12px', fontVariationSettings: "'FILL' 1" }}
                className={`material-symbols-outlined absolute ${h.color}`}
              >
                favorite
              </motion.span>
            ))}
          </div>
        </div>

        <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <span
            role="status"
            className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs ${
              allDone
                ? 'bg-success-container text-on-success-container'
                : 'bg-secondary-container text-on-secondary-container'
            }`}
          >
            <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
              {allDone ? 'check_circle' : 'favorite'}
            </span>
            <span className="font-label text-label-sm">
              {allDone ? 'Perjalanan Bogor Selesai' : 'Halaman Ucapan Spesial'}
            </span>
          </span>

          <motion.h1
            initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
            transition={{ delay: 0.18, duration: 0.65, ease: [0.2, 0, 0, 1] }}
            className="font-headline text-display-lg-mobile md:text-display-lg text-primary text-balance"
          >
            {settings.anniversaryTitle || 'Happy Anniversary 2 Tahun'}
          </motion.h1>
          <p className="font-mono text-mono-sm text-secondary">
            {settings.anniversaryDateRange || '1 Januari 2025 — 1 Januari 2027 • Untuk MJ'}
          </p>
        </div>
      </motion.section>

      {/* Personal Letter Card */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
        className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-primary animate-wc-bob"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            mail
          </span>
          <h2 className="font-headline text-headline-md text-on-surface">Pesan Untukmu, MJ</h2>
        </div>
        <p className="font-body text-body-lg text-on-surface text-pretty whitespace-pre-line">
          {settings.anniversaryMessage}
        </p>
        <p className="font-headline italic text-title-md text-primary text-right">
          {settings.anniversarySignature || '— Dengan penuh sayang'}
        </p>
      </motion.section>

      {/* Animated Photo Strip (when 2+ photos uploaded) */}
      {allPhotos.length >= 2 && (
        <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container py-gutter-md">
          <div className="flex w-max gap-gutter-md animate-marquee-x px-gutter-md">
            {[...allPhotos, ...allPhotos].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() =>
                  setLightboxItem({
                    url: item.url,
                    caption: item.caption,
                    subtitle: `${item.placeName} • ${item.time}`,
                  })
                }
                className="w-36 h-36 rounded-sm overflow-hidden border border-outline-variant bg-surface-container-lowest shrink-0 p-1"
              >
                <img
                  src={item.thumbUrl}
                  alt={item.caption}
                  className="w-full h-full object-cover rounded-sm"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Photo Collage from All Places */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-on-surface">
            Kolase Kenangan Bogor
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0 whitespace-nowrap">
            {settings.eventDateLabel || '1 Jan 2027'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {displayPolaroids.map((item, idx) => (
            <motion.figure
              key={item.id}
              initial={{ opacity: 0, y: 18, rotate: idx % 2 === 0 ? -1 : 1 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ delay: Math.min(idx * 0.08, 0.3), duration: 0.4 }}
              whileHover={{ y: -3 }}
              onClick={() =>
                setLightboxItem({
                  url: item.url,
                  caption: item.caption,
                  subtitle: `${item.placeName} • ${item.time}`,
                })
              }
              className="cursor-pointer rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
            >
              <img
                src={item.thumbUrl}
                alt={item.caption || item.placeName}
                className="w-full h-52 object-cover rounded-sm"
              />
              <figcaption className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-primary">
                  {item.time} • {item.region}
                </span>
                <span className="font-body text-body-md text-on-surface">
                  {item.caption || item.placeName}
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </section>

      {/* Bottom Revisit & Archive Action */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-gutter-md pt-gutter-md border-t border-outline-variant">
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          onClick={onBackToMap}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            map
          </span>
          <span>Buka Kembali Peta Kenangan</span>
        </motion.button>

        {allPhotos.length > 0 && (
          <a
            href="/api/photos/archive"
            download
            className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-low text-primary border border-outline-variant px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              folder_zip
            </span>
            <span>Unduh Semua Foto (ZIP)</span>
          </a>
        )}
      </footer>

      {/* Lightbox Preview */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxItem(null)}
            className="fixed inset-0 z-[1000] bg-on-surface/70 flex items-center justify-center p-page-margin"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-sm text-primary">
                  {lightboxItem.subtitle}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-title-md">close</span>
                </button>
              </div>
              <img
                src={lightboxItem.url}
                alt={lightboxItem.caption}
                className="w-full max-h-96 object-contain rounded-sm bg-surface-container-low"
              />
              <p className="font-body text-body-md text-on-surface">{lightboxItem.caption}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
