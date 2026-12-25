'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { compressPhotoForUpload } from '@/lib/image-compress';
import { AppSettings, EnrichedPlace } from '@/lib/types';

interface AdminDataPayload {
  serverNowMs: number;
  storageMode?: 'supabase' | 'local';
  settings: AppSettings;
  places: EnrichedPlace[];
  totalPhotos: number;
}

function toWibInputString(iso: string): string {
  try {
    const d = new Date(iso);
    const parts = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
    return parts.replace(' ', 'T');
  } catch {
    return '2026-12-31T00:00';
  }
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local'>('local');
  const [places, setPlaces] = useState<EnrichedPlace[]>([]);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [wibDateInput, setWibDateInput] = useState('2026-12-31T00:00');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [hasCustomHero, setHasCustomHero] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroPreviewVersion, setHeroPreviewVersion] = useState(() => Date.now());

  const loadAdminData = useCallback(async () => {
    const res = await fetch('/api/admin/data', { cache: 'no-store' });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as AdminDataPayload;
    setAuthenticated(true);
    setStorageMode(data.storageMode || 'local');
    setSettings(data.settings);
    setPlaces(data.places);
    setTotalPhotos(data.totalPhotos);
    setWibDateInput(toWibInputString(data.settings.unlockAtIso));

    const heroRes = await fetch('/api/admin/celebration-hero', { cache: 'no-store' });
    if (heroRes.ok) {
      const heroData = (await heroRes.json()) as { hasCustom?: boolean };
      setHasCustomHero(Boolean(heroData.hasCustom));
      setHeroPreviewVersion(Date.now());
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.error || 'Kata sandi salah.');
        return;
      }
      await loadAdminData();
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
    setSettings(null);
  }

  async function handleSaveAll() {
    if (!settings) return;
    setSaving(true);
    setFeedback('');
    try {
      const unlockIso = wibDateInput.length === 16 ? `${wibDateInput}:00+07:00` : settings.unlockAtIso;
      const res = await fetch('/api/admin/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: {
            ...settings,
            unlockAtIso: unlockIso,
          },
          places,
        }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan perubahan.');
      await loadAdminData();
      setFeedback('Semua perubahan berhasil disimpan!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleTestMode() {
    const res = await fetch('/api/admin/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle-test-mode' }),
    });
    if (res.ok) {
      await loadAdminData();
      setFeedback('Status Mode Uji Coba berhasil diubah.');
    }
  }

  async function handleResetProgress() {
    if (!window.confirm('Reset progres semua tempat kembali ke awal (hanya tempat #1 aktif)? Foto tidak akan terhapus.')) {
      return;
    }
    const res = await fetch('/api/admin/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset-progress' }),
    });
    if (res.ok) {
      await fetch('/api/auth/pin', { method: 'DELETE' }).catch(() => {});
      try {
        sessionStorage.removeItem('mj_newyear_seen_v1');
      } catch {}
      await loadAdminData();
      setFeedback('Progres & sesi tes MJ di perangkat ini berhasil direset ke awal.');
    }
  }

  function handleAddPlace() {
    const nextOrder = places.length + 1;
    setPlaces((prev) => [
      ...prev,
      {
        id: `place-${Date.now()}`,
        order: nextOrder,
        time: '12.00 WIB',
        name: `Tempat Ke-${nextOrder}`,
        region: 'Kota Bogor',
        address: '',
        lat: -6.5971,
        lng: 106.806,
        gmapsUrl: 'https://maps.google.com/?q=Bogor',
        message: 'Pesan singkat untuk tempat ini.',
        status: 'locked',
        completedAt: null,
        photos: [],
      },
    ]);
  }

  function handleMovePlace(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= places.length) return;
    const copy = [...places];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    copy.forEach((p, i) => {
      p.order = i + 1;
    });
    setPlaces(copy);
  }

  function handleDeletePlace(idx: number) {
    if (places.length <= 1) {
      setFeedback('Minimal harus ada 1 tempat tujuan.');
      return;
    }
    const copy = places.filter((_, i) => i !== idx);
    copy.forEach((p, i) => {
      p.order = i + 1;
    });
    setPlaces(copy);
  }

  async function handleUploadHeroPhoto(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setUploadingHero(true);
    setFeedback('');
    try {
      const { imageBlob } = await compressPhotoForUpload(file);
      const formData = new FormData();
      formData.append('image', imageBlob, 'celebration-hero.jpg');
      const res = await fetch('/api/admin/celebration-hero', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengganti foto sampul.');
      }
      setHasCustomHero(true);
      setHeroPreviewVersion(Date.now());
      setFeedback('Foto sampul layar ucapan berhasil diganti!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingHero(false);
    }
  }

  async function handleResetHeroPhoto() {
    setUploadingHero(true);
    setFeedback('');
    try {
      const res = await fetch('/api/admin/celebration-hero', { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mengembalikan foto bawaan.');
      setHasCustomHero(false);
      setHeroPreviewVersion(Date.now());
      setFeedback('Foto sampul layar ucapan dikembalikan ke foto bawaan.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mereset foto.');
    } finally {
      setUploadingHero(false);
    }
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant">
        <span className="font-label text-label-md">Memuat panel admin...</span>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-page-margin bg-surface">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-secondary">Panel Pengelola</span>
            <h1 className="font-headline text-headline-lg text-primary">Admin MJ Anniversary</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Masuk untuk mengatur jadwal Bogor, jam hitung mundur, kata sandi, pesan pribadi, dan mode uji coba.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">Kata Sandi Admin</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Default: admin123"
                className="rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md focus:outline-none focus:border-primary"
              />
            </label>
            {authError && (
              <p className="rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-xs font-label text-label-sm">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-primary-container"
            >
              {loading ? 'Memeriksa...' : 'Masuk ke Admin'}
            </button>
          </form>

          <Link href="/" className="text-center font-label text-label-sm text-primary hover:underline">
            ← Kembali ke Halaman Utama
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen max-w-4xl mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      {/* Top Admin Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline-variant pb-gutter-md">
        <div>
          <span className="font-mono text-mono-sm text-secondary">
            Panel Pengelola • {storageMode === 'supabase' ? 'Supabase Cloud' : 'Penyimpanan Lokal'}
          </span>
          <h1 className="font-headline text-headline-lg text-primary">
            Pengaturan Website MJ
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-primary hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-label-lg">open_in_new</span>
            <span>Lihat Website</span>
          </Link>
          <a
            href="/api/photos/archive"
            download
            className="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-secondary hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-label-lg">folder_zip</span>
            <span>Backup Foto ({totalPhotos})</span>
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-full bg-surface-container px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant hover:bg-surface-container-high"
          >
            Keluar
          </button>
        </div>
      </header>

      {feedback && (
        <div className="rounded-md bg-success-container text-on-success-container px-gutter-lg py-gutter-sm flex items-center justify-between font-label text-label-sm">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')}>
            <span className="material-symbols-outlined text-label-lg">close</span>
          </button>
        </div>
      )}

      {/* Quick Control Card: Mode Uji Coba & Reset Progres */}
      {settings && (
        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span
                className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
                  settings.testMode
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-tertiary text-on-tertiary'
                }`}
              >
                {settings.testMode ? 'Mode Uji Coba: AKTIF' : 'Mode Normal: TERKUNCI SESUAI JADWAL'}
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {settings.testMode
                ? 'Hitung mundur dilewati agar Anda bisa mengetes seluruh alur sebelum hari-H. Matikan sebelum link dikirim ke MJ!'
                : 'Website terkunci sampai waktu target server tercapai.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={handleToggleTestMode}
              className="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-sm hover:bg-primary-container"
            >
              {settings.testMode ? 'Matikan Mode Uji Coba' : 'Aktifkan Mode Uji Coba'}
            </button>
            <button
              type="button"
              onClick={handleResetProgress}
              className="rounded-full bg-error-container text-on-error-container px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90"
            >
              Reset Progres
            </button>
          </div>
        </section>
      )}

      {/* General Settings Form */}
      {settings && (
        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-lg">
          <h2 className="font-headline text-headline-md text-on-surface">
            Waktu Target, Keamanan &amp; Pesan Ucapan
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Waktu Buka Otomatis (WIB / UTC+7)
              </span>
              <input
                type="datetime-local"
                value={wibDateInput}
                onChange={(e) => setWibDateInput(e.target.value)}
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Label Tanggal Acara
              </span>
              <input
                type="text"
                value={settings.eventDateLabel}
                onChange={(e) =>
                  setSettings({ ...settings, eventDateLabel: e.target.value })
                }
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                PIN / Kata Sandi Akses MJ
              </span>
              <input
                type="text"
                value={settings.accessPin}
                onChange={(e) => setSettings({ ...settings, accessPin: e.target.value })}
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Kata Sandi Admin
              </span>
              <input
                type="text"
                value={settings.adminPassword}
                onChange={(e) =>
                  setSettings({ ...settings, adminPassword: e.target.value })
                }
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-md"
              />
            </label>

            <label className="flex items-center gap-gutter-sm pt-2">
              <input
                type="checkbox"
                checked={settings.requirePin}
                onChange={(e) =>
                  setSettings({ ...settings, requirePin: e.target.checked })
                }
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-sm text-on-surface">
                Wajibkan PIN akses MJ setelah terbuka
              </span>
            </label>

            <label className="flex items-center gap-gutter-sm pt-2">
              <input
                type="checkbox"
                checked={settings.musicEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, musicEnabled: e.target.checked })
                }
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-sm text-on-surface">
                Tampilkan tombol musik di layar Happy Anniversary
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Judul Layar Selebrasi
              </span>
              <input
                type="text"
                value={settings.anniversaryTitle}
                onChange={(e) =>
                  setSettings({ ...settings, anniversaryTitle: e.target.value })
                }
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Subjudul Tanggal Anniversary
              </span>
              <input
                type="text"
                value={settings.anniversaryDateRange}
                onChange={(e) =>
                  setSettings({ ...settings, anniversaryDateRange: e.target.value })
                }
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface">
              Pesan Personal Layar &ldquo;Happy Anniversary 2 Tahun&rdquo;
            </span>
            <textarea
              rows={4}
              value={settings.anniversaryMessage}
              onChange={(e) =>
                setSettings({ ...settings, anniversaryMessage: e.target.value })
              }
              className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Tanda Tangan Penutup
              </span>
              <input
                type="text"
                value={settings.anniversarySignature}
                onChange={(e) =>
                  setSettings({ ...settings, anniversarySignature: e.target.value })
                }
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                URL File Musik MP3 (Opsional)
              </span>
              <input
                type="text"
                value={settings.musicUrl}
                onChange={(e) => setSettings({ ...settings, musicUrl: e.target.value })}
                placeholder="Kosongkan untuk lagu bawaan (If I Had a Gun 1:17-1:56)"
                className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
        </section>
      )}

      {/* Celebration Hero Photo Uploader */}
      {settings && (
        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Foto Sampul Layar Ucapan (Happy Anniversary!)
              </h2>
              <p className="font-body text-label-sm text-on-surface-variant">
                Ganti foto di atas tulisan &ldquo;Halaman Ucapan Spesial&rdquo;. Mendukung JPG, PNG, WebP, dan HEIC iPhone.
              </p>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
                hasCustomHero
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {hasCustomHero ? 'Foto Kustom Aktif' : 'Foto Bawaan (Buket Mawar)'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-gutter-md">
            <img
              src={`/api/celebration-hero?v=${heroPreviewVersion}`}
              alt="Preview foto sampul ucapan Happy Anniversary"
              className="w-full sm:w-56 h-36 object-cover rounded-md border border-outline-variant bg-surface-container"
            />
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <label className="inline-flex items-center gap-gutter-xs rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-sm cursor-pointer hover:bg-primary-container">
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                  add_a_photo
                </span>
                <span>{uploadingHero ? 'Mengunggah...' : 'Pilih & Ganti Foto'}</span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  disabled={uploadingHero}
                  className="hidden"
                  onChange={(e) => {
                    handleUploadHeroPhoto(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>

              {hasCustomHero && (
                <button
                  type="button"
                  disabled={uploadingHero}
                  onClick={handleResetHeroPhoto}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-error-container text-on-error-container px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                    restart_alt
                  </span>
                  <span>Kembalikan ke Foto Bawaan</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Places Editor */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Daftar Tempat Perjalanan Bogor ({places.length})
            </h2>
            <p className="font-body text-label-sm text-on-surface-variant">
              Tip: Koordinat latitude/longitude bisa disalin langsung dari klik kanan di Google Maps.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddPlace}
            className="inline-flex items-center gap-1 rounded-full bg-secondary text-on-secondary px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90"
          >
            <span className="material-symbols-outlined text-label-lg">add</span>
            <span>Tambah Tempat</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-md">
          {places.map((place, idx) => (
            <div
              key={place.id}
              className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-mono text-title-md text-primary">
                  Urutan #{idx + 1} • {place.photos.length} foto tersimpan
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMovePlace(idx, -1)}
                    className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center disabled:opacity-40"
                    title="Naikkan urutan"
                  >
                    <span className="material-symbols-outlined text-label-lg">arrow_upward</span>
                  </button>
                  <button
                    type="button"
                    disabled={idx === places.length - 1}
                    onClick={() => handleMovePlace(idx, 1)}
                    className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center disabled:opacity-40"
                    title="Turunkan urutan"
                  >
                    <span className="material-symbols-outlined text-label-lg">arrow_downward</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlace(idx)}
                    className="w-8 h-8 rounded-full bg-error-container text-on-error-container flex items-center justify-center"
                    title="Hapus tempat"
                  >
                    <span className="material-symbols-outlined text-label-lg">delete</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Jam</span>
                  <input
                    type="text"
                    value={place.time}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, time: e.target.value };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-mono text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Nama Tempat</span>
                  <input
                    type="text"
                    value={place.name}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, name: e.target.value };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Wilayah</span>
                  <select
                    value={place.region}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, region: e.target.value };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
                  >
                    <option value="Kota Bogor">Kota Bogor</option>
                    <option value="Kabupaten Bogor">Kabupaten Bogor</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Latitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={place.lat}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, lat: Number(e.target.value) };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-mono text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Longitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={place.lng}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, lng: Number(e.target.value) };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-mono text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Tautan Google Maps</span>
                  <input
                    type="text"
                    value={place.gmapsUrl}
                    onChange={(e) => {
                      const next = [...places];
                      next[idx] = { ...place, gmapsUrl: e.target.value };
                      setPlaces(next);
                    }}
                    className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Alamat Singkat (Opsional)</span>
                <input
                  type="text"
                  value={place.address}
                  onChange={(e) => {
                    const next = [...places];
                    next[idx] = { ...place, address: e.target.value };
                    setPlaces(next);
                  }}
                  className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Pesan Singkat untuk MJ</span>
                <textarea
                  rows={2}
                  value={place.message}
                  onChange={(e) => {
                    const next = [...places];
                    next[idx] = { ...place, message: e.target.value };
                    setPlaces(next);
                  }}
                  className="rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
                />
              </label>
            </div>
          ))}
        </div>
      </section>

      {/* Sticky Save Bar */}
      <div className="sticky bottom-4 flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg shadow-lg hover:bg-primary-container disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-title-md">save</span>
          <span>{saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
        </button>
      </div>
    </div>
  );
}
