'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';

interface PinGateScreenProps {
  onSuccess: () => void;
}

export function PinGateScreen({ onSuccess }: PinGateScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan kata sandi atau PIN terlebih dahulu.');
      setShakeKey((k) => k + 1);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Kata sandi belum tepat.');
        setShakeKey((k) => k + 1);
        return;
      }
      onSuccess();
    } catch {
      setError('Koneksi bermasalah. Coba lagi ya.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-page-margin py-gutter-xl max-w-md mx-auto">
      <motion.div
        key={shakeKey}
        initial={{ opacity: 0, y: 16 }}
        animate={
          shakeKey > 0
            ? { opacity: 1, y: 0, x: [-8, 8, -6, 6, 0] }
            : { opacity: 1, y: 0 }
        }
        transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
        className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg text-center"
      >
        <div className="mx-auto w-14 h-14 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center animate-wc-bob">
          <span
            className="material-symbols-outlined text-headline-md"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            key
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-secondary">
            Happy Newyear MJ!
          </span>
          <h1 className="font-headline text-headline-lg text-primary">
            Buka Buku Kenangan
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Masukkan kata sandi rahasia kita agar hanya kamu dan aku yang bisa melihat peta, jadwal, dan foto kenangan.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md text-left">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface">
              Kata Sandi / PIN Akses
            </span>
            <input
              type="password"
              inputMode="text"
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN..."
              className="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-lg py-gutter-md font-mono text-title-md text-on-surface tracking-widest focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-label text-label-sm"
            >
              {error}
            </p>
          )}

          <motion.button
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lock_open
            </span>
            <span>{loading ? 'Memeriksa...' : 'Masuk ke Perjalanan'}</span>
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
