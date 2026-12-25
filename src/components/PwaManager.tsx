'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaManager() {
  const pathname = usePathname();
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/i.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(ios);

    try {
      if (sessionStorage.getItem('mj_pwa_dismissed') === '1') {
        setDismissed(true);
      }
    } catch {}

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (pathname?.startsWith('/admin') || isStandalone || dismissed) {
    return null;
  }

  const shouldShowBanner = isIos || Boolean(deferredPrompt);
  if (!shouldShowBanner) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    setShowIosGuide(false);
    try {
      sessionStorage.setItem('mj_pwa_dismissed', '1');
    } catch {}
  }

  async function handleAndroidInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsStandalone(true);
    }
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.35 }}
        className="fixed bottom-4 left-0 right-0 z-[900] flex justify-center px-page-margin pointer-events-none"
      >
        <div className="pointer-events-auto inline-flex items-center gap-gutter-sm rounded-full bg-inverse-surface text-inverse-on-surface pl-gutter-md pr-gutter-sm py-gutter-xs shadow-lg border border-outline/20">
          <span
            className="material-symbols-outlined text-title-md text-inverse-primary"
            aria-hidden="true"
          >
            install_mobile
          </span>
          <button
            type="button"
            onClick={() => (isIos ? setShowIosGuide(true) : handleAndroidInstall())}
            className="font-label text-label-sm text-left hover:underline pr-1"
          >
            {isIos ? 'Pasang di Layar Utama iPhone' : 'Pasang sebagai Aplikasi'}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup petunjuk pasang aplikasi"
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10"
          >
            <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {showIosGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowIosGuide(false)}
            className="fixed inset-0 z-[1100] bg-on-surface/65 flex items-end sm:items-center justify-center p-page-margin"
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-xl"
            >
              <div className="flex items-start justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <img
                    src="/icons/icon-hf-192.png"
                    alt="Ikon MJ Journey"
                    className="w-11 h-11 rounded-md border border-outline-variant"
                  />
                  <div>
                    <h2 className="font-headline text-title-lg text-primary">
                      Pasang MJ Journey di iPhone
                    </h2>
                    <p className="font-label text-label-sm text-on-surface-variant">
                      Tampil layar penuh tanpa bilah Safari
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIosGuide(false)}
                  className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-title-md">close</span>
                </button>
              </div>

              <ol className="flex flex-col gap-gutter-sm font-body text-body-md text-on-surface">
                <li className="flex items-start gap-gutter-sm rounded-sm bg-surface-container-low p-gutter-md border border-outline-variant">
                  <span className="font-mono text-label-sm text-primary font-semibold shrink-0">
                    1.
                  </span>
                  <span>
                    Ketuk ikon{' '}
                    <strong className="inline-flex items-center gap-0.5 text-primary">
                      Bagikan
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        ios_share
                      </span>
                    </strong>{' '}
                    di bagian bawah (atau pojok kanan atas) browser <strong>Safari</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm rounded-sm bg-surface-container-low p-gutter-md border border-outline-variant">
                  <span className="font-mono text-label-sm text-primary font-semibold shrink-0">
                    2.
                  </span>
                  <span>
                    Gulir ke bawah lalu pilih{' '}
                    <strong className="text-primary">
                      &ldquo;Tambah ke Layar Utama&rdquo;
                    </strong>{' '}
                    (<em>Add to Home Screen</em>), lalu ketuk <strong>Tambah</strong>.
                  </span>
                </li>
              </ol>

              <p className="rounded-sm bg-secondary-container/45 px-gutter-md py-gutter-xs font-label text-label-sm text-on-secondary-container">
                Di iPhone, pemasangan dilakukan lewat menu Safari di bawah (bukan tombol unduh otomatis).
              </p>

              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="w-full rounded-full bg-primary text-on-primary py-gutter-md font-label text-label-lg hover:bg-primary-container"
              >
                Tutup Petunjuk
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
