'use client';

import { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { compressPhotoForUpload } from '@/lib/image-compress';
import { EnrichedPlace, JourneyResponse, MemoryPhoto } from '@/lib/types';

const BogorLeafletMap = dynamic(() => import('@/components/BogorLeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-72 sm:h-80 bg-surface-container flex flex-col items-center justify-center gap-gutter-xs text-on-surface-variant">
      <span className="material-symbols-outlined text-headline-md animate-spin">
        progress_activity
      </span>
      <span className="font-label text-label-sm">Memuat peta Bogor...</span>
    </div>
  ),
});

interface JourneyScreenProps {
  journey: JourneyResponse;
  onRefreshJourney: () => Promise<void>;
  onOpenCelebration: () => void;
  onReplayNewYear?: () => void;
}

function getStatusStyle(status: EnrichedPlace['status']) {
  if (status === 'done') {
    return {
      label: 'Selesai',
      badgeClass: 'bg-success-container text-on-success-container',
    };
  }
  if (status === 'active') {
    return {
      label: 'Aktif',
      badgeClass: 'bg-secondary-container text-on-secondary-container',
    };
  }
  return {
    label: 'Belum Dikunjungi',
    badgeClass: 'bg-surface-container text-on-surface-variant',
  };
}

export function JourneyScreen({
  journey,
  onRefreshJourney,
  onOpenCelebration,
  onReplayNewYear,
}: JourneyScreenProps) {
  const { places, doneCount, totalCount, allDone, settings } = journey;

  const defaultSelected = useMemo(() => {
    const active = places.find((p) => p.status === 'active');
    return active?.id || places[0]?.id || '';
  }, [places]);

  const [selectedPlaceId, setSelectedPlaceId] = useState<string>(defaultSelected);
  const [timelineExpanded, setTimelineExpanded] = useState<boolean>(true);
  const [uploadingPlaceId, setUploadingPlaceId] = useState<string | null>(null);
  const [uploadProgressText, setUploadProgressText] = useState<string>('');
  const [completingPlaceId, setCompletingPlaceId] = useState<string | null>(null);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [errorToast, setErrorToast] = useState<string>('');

  // Lightbox state
  const [activePhoto, setActivePhoto] = useState<{
    photo: MemoryPhoto & { url: string; thumbUrl: string };
    placeName: string;
    placeTime: string;
  } | null>(null);
  const [modalCaption, setModalCaption] = useState<string>('');
  const [savingCaption, setSavingCaption] = useState<boolean>(false);
  const [deletingPhoto, setDeletingPhoto] = useState<boolean>(false);

  const timelineSectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  const selectedPlace =
    places.find((p) => p.id === selectedPlaceId) ||
    places.find((p) => p.status === 'active') ||
    places[0];

  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  function handleSelectPlaceFromMap(placeId: string) {
    setSelectedPlaceId(placeId);
    setTimelineExpanded(true);
    const el = cardRefs.current[placeId];
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  }

  function handleDateCardClick() {
    setTimelineExpanded(true);
    timelineSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleUploadFiles(place: EnrichedPlace, fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setErrorToast('');
    setUploadingPlaceId(place.id);

    const files = Array.from(fileList);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressText(
          `Mengompres & mengunggah foto ${i + 1} dari ${files.length}...`
        );
        const { imageBlob, thumbBlob } = await compressPhotoForUpload(file);

        const formData = new FormData();
        formData.append('placeId', place.id);
        formData.append(
          'caption',
          (captionDrafts[place.id] || '').trim() || `Kenangan di ${place.name}`
        );
        formData.append('image', imageBlob, 'photo.jpg');
        formData.append('thumb', thumbBlob, 'thumb.jpg');

        const res = await fetch('/api/photos', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Gagal mengunggah foto.');
        }
      }

      setCaptionDrafts((prev) => ({ ...prev, [place.id]: '' }));
      await onRefreshJourney();
    } catch (err) {
      setErrorToast(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah foto.'
      );
    } finally {
      setUploadingPlaceId(null);
      setUploadProgressText('');
    }
  }

  async function handleCompletePlace(place: EnrichedPlace) {
    setErrorToast('');
    setCompletingPlaceId(place.id);
    try {
      const res = await fetch('/api/progress/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: place.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menandai tempat selesai.');
      }

      const nextActive = (data.places as EnrichedPlace[] | undefined)?.find(
        (p) => p.status === 'active'
      );
      if (nextActive) {
        setSelectedPlaceId(nextActive.id);
      }

      await onRefreshJourney();

      if (data.allDone) {
        setTimeout(() => {
          onOpenCelebration();
        }, 450);
      }
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Gagal memperbarui progres.');
    } finally {
      setCompletingPlaceId(null);
    }
  }

  async function handleSaveModalCaption() {
    if (!activePhoto) return;
    setSavingCaption(true);
    try {
      const res = await fetch(`/api/photos/${activePhoto.photo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: modalCaption }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan catatan.');
      await onRefreshJourney();
      setActivePhoto((prev) =>
        prev ? { ...prev, photo: { ...prev.photo, caption: modalCaption } } : null
      );
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSavingCaption(false);
    }
  }

  async function handleDeleteModalPhoto() {
    if (!activePhoto) return;
    setDeletingPhoto(true);
    try {
      const res = await fetch(`/api/photos/${activePhoto.photo.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Gagal menghapus foto.');
      setActivePhoto(null);
      await onRefreshJourney();
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Gagal menghapus foto.');
    } finally {
      setDeletingPhoto(false);
    }
  }

  const totalPhotosCount = places.reduce((acc, p) => acc + p.photos.length, 0);

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-5xl mx-auto px-page-margin py-gutter-xl gap-gutter-xl">
      {/* Header & Progress */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
        className="flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-secondary">
              Happy Newyear MJ! • 2027
            </span>
            <h1 className="font-headline text-headline-lg text-on-surface text-balance">
              Jejak Kita di Bogor
            </h1>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            {onReplayNewYear && (
              <button
                type="button"
                onClick={onReplayNewYear}
                title="Putar video kembang api 2027"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs text-secondary font-label text-label-sm hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="hidden sm:inline">2027</span>
              </button>
            )}
            {totalPhotosCount > 0 && (
              <a
                href="/api/photos/archive"
                download
                title="Unduh semua foto sebagai arsip ZIP"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs text-secondary font-label text-label-sm hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                  download
                </span>
                <span className="hidden sm:inline">Arsip Foto</span>
              </a>
            )}
            <button
              type="button"
              onClick={onOpenCelebration}
              className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs text-primary font-label text-label-sm hover:bg-surface-container"
            >
              <span
                className="material-symbols-outlined text-label-sm"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                celebration
              </span>
              <span>Ucapan</span>
            </button>
          </div>
        </div>

        {/* Progress Bar Card */}
        <div className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-lg text-on-surface tabular-nums">
              {doneCount} dari {totalCount} tempat selesai
            </span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">{pct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-surface-container-highest overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-tertiary"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }}
            />
          </div>
        </div>

        {errorToast && (
          <div
            role="alert"
            className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm font-label text-label-sm"
          >
            <span>{errorToast}</span>
            <button type="button" onClick={() => setErrorToast('')} aria-label="Tutup">
              <span className="material-symbols-outlined text-label-lg">close</span>
            </button>
          </div>
        )}
      </motion.header>

      {/* Main Content Grid */}
      <main className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Clickable Date Card + Interactive Bogor Map */}
        <section className="md:col-span-5 flex flex-col gap-gutter-lg md:sticky md:top-6">
          {/* Clickable Date Card: 1 Januari 2027 */}
          <motion.button
            type="button"
            onClick={handleDateCardClick}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            className="w-full text-left rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md cursor-pointer transition-colors duration-state-change ease-state-change hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div className="flex items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-primary text-on-primary flex flex-col items-center justify-center shrink-0">
                <span className="font-label text-label-sm leading-none">JAN</span>
                <span className="font-mono text-title-lg leading-none tabular-nums">01</span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-on-surface">
                  {settings.eventDateLabel || '1 Januari 2027'}
                </h2>
                <p className="font-body text-label-sm text-on-surface-variant">
                  Ketuk untuk lihat jadwal &amp; rute Bogor
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              expand_more
            </span>
          </motion.button>

          {/* Interactive Leaflet Map: Kota & Kabupaten Bogor */}
          <article className="rounded-md bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col">
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-sm bg-surface-container-low">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                  explore
                </span>
                <h2 className="font-title text-title-md text-on-surface">Peta Jejak Bogor</h2>
              </div>
              <span className="font-mono text-label-sm text-on-surface-variant">
                {places.length} titik
              </span>
            </div>

            <BogorLeafletMap
              places={places}
              selectedPlaceId={selectedPlace?.id || ''}
              onSelectPlace={handleSelectPlaceFromMap}
            />

            {/* Selected Pin Summary Card */}
            {selectedPlace && (
              <div className="p-gutter-lg border-t border-outline-variant bg-surface-container-lowest flex flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <span className="font-mono text-mono-sm text-primary">
                      #{selectedPlace.order} • {selectedPlace.time} • {selectedPlace.region}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      {selectedPlace.name}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 ${
                      getStatusStyle(selectedPlace.status).badgeClass
                    }`}
                  >
                    {getStatusStyle(selectedPlace.status).label}
                  </span>
                </div>
                <a
                  href={selectedPlace.gmapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-container-low text-primary border border-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    directions
                  </span>
                  <span>Buka di Google Maps</span>
                </a>
              </div>
            )}
          </article>
        </section>

        {/* Right Column: Step-by-Step Timeline & Memory Photos */}
        <section ref={timelineSectionRef} className="md:col-span-7 flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">
              Jadwal Perjalanan
            </h2>
            <button
              type="button"
              onClick={() => setTimelineExpanded((v) => !v)}
              className="font-label text-label-sm text-primary hover:underline"
            >
              {timelineExpanded ? 'Urutan langkah demi langkah' : 'Tampilkan jadwal'}
            </button>
          </div>

          {timelineExpanded && (
            <div className="flex flex-col gap-gutter-lg">
              {places.map((place, index) => {
                const st = getStatusStyle(place.status);
                const isLocked = place.status === 'locked';
                const isDone = place.status === 'done';
                const isSelected = place.id === selectedPlace?.id;
                const isUploading = uploadingPlaceId === place.id;

                return (
                  <motion.article
                    key={place.id}
                    ref={(el) => {
                      cardRefs.current[place.id] = el;
                    }}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      delay: Math.min(index * 0.08, 0.28),
                      duration: 0.4,
                      ease: [0.2, 0, 0, 1],
                    }}
                    onClick={() => setSelectedPlaceId(place.id)}
                    className={`rounded-md border p-gutter-lg flex flex-col gap-gutter-md transition-colors ${
                      isLocked
                        ? 'bg-surface-container border-outline-variant'
                        : isSelected
                        ? 'bg-surface-container-lowest border-primary/50 ring-1 ring-primary/15'
                        : 'bg-surface-container-lowest border-outline-variant'
                    }`}
                  >
                    {/* Header row */}
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-md">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-label-sm shrink-0 ${
                            isDone
                              ? 'bg-tertiary text-on-tertiary'
                              : isLocked
                              ? 'bg-surface-container-highest text-on-surface-variant'
                              : 'bg-primary text-on-primary'
                          }`}
                        >
                          {isDone ? '✓' : place.order}
                        </span>
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-mono text-mono-sm text-primary">
                            {place.time} • {place.region}
                          </span>
                          <h3 className="font-title text-title-lg text-on-surface">
                            {place.name}
                          </h3>
                          {place.address && (
                            <span className="font-body text-label-sm text-on-surface-variant">
                              {place.address}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 ${st.badgeClass}`}
                      >
                        {st.label}
                      </span>
                    </header>

                    {/* Personal message */}
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                      {place.message}
                    </p>

                    {/* Kenangan Photo Section */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-sm bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-sm text-on-surface">
                          Kenangan ({place.photos.length} foto)
                        </span>
                        {!isLocked ? (
                          <label className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-primary cursor-pointer hover:bg-surface-container transition-colors">
                            <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                              add_a_photo
                            </span>
                            <span>{isUploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                            <input
                              type="file"
                              accept="image/*,.heic,.heif"
                              multiple
                              disabled={isUploading}
                              className="hidden"
                              onChange={(e) => {
                                handleUploadFiles(place, e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        ) : (
                          <span className="font-label text-label-sm text-on-surface-variant">
                            Selesaikan tempat sebelumnya
                          </span>
                        )}
                      </div>

                      {!isLocked && (
                        <input
                          type="text"
                          value={captionDrafts[place.id] || ''}
                          onChange={(e) =>
                            setCaptionDrafts((prev) => ({
                              ...prev,
                              [place.id]: e.target.value,
                            }))
                          }
                          placeholder="Tulis catatan singkat sebelum unggah foto (opsional)..."
                          className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-xs font-body text-base sm:text-label-sm text-on-surface placeholder:text-on-surface-variant/65 focus:outline-none focus:border-primary"
                        />
                      )}

                      {isUploading && (
                        <div className="flex items-center gap-gutter-sm text-primary font-label text-label-sm">
                          <span className="material-symbols-outlined text-label-lg animate-spin">
                            progress_activity
                          </span>
                          <span>{uploadProgressText}</span>
                        </div>
                      )}

                      {place.photos.length > 0 ? (
                        <div className="grid grid-cols-3 gap-gutter-sm pt-1">
                          {place.photos.map((photo) => (
                            <motion.button
                              key={photo.id}
                              type="button"
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => {
                                setActivePhoto({
                                  photo,
                                  placeName: place.name,
                                  placeTime: place.time,
                                });
                                setModalCaption(photo.caption || '');
                              }}
                              className="group relative rounded-sm overflow-hidden border border-outline-variant aspect-square bg-surface-container"
                            >
                              <img
                                src={photo.thumbUrl}
                                alt={photo.caption || place.name}
                                className="w-full h-full object-cover"
                              />
                            </motion.button>
                          ))}
                        </div>
                      ) : (
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {isLocked
                            ? 'Bagian foto akan terbuka setelah tempat sebelumnya selesai.'
                            : 'Belum ada foto kenangan di sini — abadikan momen pertamamu!'}
                        </p>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <footer
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs"
                    >
                      <a
                        href={place.gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-primary hover:underline"
                      >
                        <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                          location_on
                        </span>
                        <span>Buka di Google Maps</span>
                      </a>

                      {!isDone && (
                        <motion.button
                          type="button"
                          disabled={isLocked || completingPlaceId === place.id}
                          whileHover={isLocked ? undefined : { scale: 1.02 }}
                          whileTap={isLocked ? undefined : { scale: 0.96 }}
                          onClick={() => handleCompletePlace(place)}
                          className="inline-flex items-center gap-gutter-xs rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-primary-container disabled:opacity-45 disabled:pointer-events-none"
                        >
                          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                            check_circle
                          </span>
                          <span>
                            {completingPlaceId === place.id ? 'Menyimpan...' : 'Tandai Selesai'}
                          </span>
                        </motion.button>
                      )}
                    </footer>
                  </motion.article>
                );
              })}

              {/* Final Celebration Banner */}
              <AnimatePresence>
                {allDone && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="rounded-md bg-secondary-container text-on-secondary-container border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <span
                        className="material-symbols-outlined text-headline-md animate-wc-bob"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        favorite
                      </span>
                      <h3 className="font-headline text-headline-md">
                        Semua Tempat Sudah Dikunjungi!
                      </h3>
                    </div>
                    <p className="font-body text-body-md">
                      Terima kasih sudah menjelajahi Bogor hari ini. Ada satu kejutan terakhir yang menunggumu.
                    </p>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={onOpenCelebration}
                      className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-primary-container"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        celebration
                      </span>
                      <span>Buka Layar Happy Anniversary 2 Tahun</span>
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </section>
      </main>

      {/* Lightbox & Caption Modal */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActivePhoto(null)}
            className="fixed inset-0 z-[1000] bg-on-surface/65 backdrop-blur-xs flex items-center justify-center p-page-margin"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant p-gutter-lg max-w-md w-full shadow-xl"
            >
              <header className="flex items-start justify-between gap-gutter-md mb-gutter-md">
                <div>
                  <h2 className="font-title text-title-lg text-on-surface">Kenangan Foto</h2>
                  <p className="font-mono text-mono-sm text-on-surface-variant">
                    {activePhoto.placeName} • {activePhoto.placeTime}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePhoto(null)}
                  aria-label="Tutup dialog"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </header>

              <div className="flex flex-col gap-gutter-md">
                <img
                  src={activePhoto.photo.url}
                  alt={activePhoto.photo.caption || activePhoto.placeName}
                  className="w-full max-h-80 object-contain rounded-md border border-outline-variant bg-surface-container-low"
                />

                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-sm text-on-surface-variant">
                    Catatan / Caption
                  </label>
                  <div className="flex gap-gutter-xs">
                    <input
                      type="text"
                      value={modalCaption}
                      onChange={(e) => setModalCaption(e.target.value)}
                      className="flex-1 rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-body text-base sm:text-body-md text-on-surface focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      disabled={savingCaption}
                      onClick={handleSaveModalCaption}
                      className="rounded-full bg-secondary text-on-secondary px-gutter-md py-gutter-xs font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                    >
                      {savingCaption ? '...' : 'Simpan'}
                    </button>
                  </div>
                </div>
              </div>

              <footer className="flex items-center justify-between gap-gutter-sm mt-gutter-lg">
                <button
                  type="button"
                  disabled={deletingPhoto}
                  onClick={handleDeleteModalPhoto}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-error-container text-on-error-container px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                    delete
                  </span>
                  <span>{deletingPhoto ? 'Menghapus...' : 'Hapus Foto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhoto(null)}
                  className="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-primary-container"
                >
                  Tutup
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
