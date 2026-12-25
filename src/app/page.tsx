'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CelebrationScreen } from '@/components/CelebrationScreen';
import { CountdownScreen } from '@/components/CountdownScreen';
import { JourneyScreen } from '@/components/JourneyScreen';
import { PinGateScreen } from '@/components/PinGateScreen';
import { JourneyResponse, PublicStatusResponse } from '@/lib/types';

type ActiveView = 'loading' | 'countdown' | 'newyear' | 'pin' | 'journey' | 'celebration';

const NEWYEAR_SEEN_KEY = 'mj_newyear_seen_v1';

function hasSeenNewYearInSession(): boolean {
  try {
    return sessionStorage.getItem(NEWYEAR_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markNewYearSeenInSession() {
  try {
    sessionStorage.setItem(NEWYEAR_SEEN_KEY, '1');
  } catch {}
}

export default function HomePage() {
  const [status, setStatus] = useState<PublicStatusResponse | null>(null);
  const [journey, setJourney] = useState<JourneyResponse | null>(null);
  const [view, setView] = useState<ActiveView>('loading');
  const [sawNewYearTransition, setSawNewYearTransition] = useState(false);

  const loadJourney = useCallback(async () => {
    const res = await fetch('/api/journey', { cache: 'no-store' });
    if (res.status === 401) {
      setView('pin');
      return;
    }
    if (res.status === 403) {
      setView('countdown');
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as JourneyResponse;
    setJourney(data);
    setView((prev) => (prev === 'celebration' && data.allDone ? 'celebration' : 'journey'));
  }, []);

  const syncStatus = useCallback(
    async (allowClockGrace = false): Promise<PublicStatusResponse | null> => {
      try {
        const res = await fetch('/api/status', { cache: 'no-store' });
        if (!res.ok) return null;
        const data = (await res.json()) as PublicStatusResponse;
        setStatus(data);

        if (!data.isUnlocked) {
          const msLeft = data.targetMs - data.serverNowMs;
          if (allowClockGrace && msLeft <= 2500) {
            return data;
          }
          setView('countdown');
          return data;
        }

        setView((current) => {
          if (current === 'countdown' && !sawNewYearTransition) {
            setSawNewYearTransition(true);
            return 'newyear';
          }
          if (current === 'newyear') return 'newyear';
          if (data.requirePin && !data.isAuthenticated) return 'pin';
          return current;
        });

        return data;
      } catch {
        return null;
      }
    },
    [sawNewYearTransition]
  );

  // Initial load: always show New Year 2027 fireworks video on fresh app open once unlocked
  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!mounted || !res.ok) return;
      const data = (await res.json()) as PublicStatusResponse;
      setStatus(data);

      if (!data.isUnlocked) {
        setView('countdown');
        return;
      }

      if (!hasSeenNewYearInSession()) {
        setSawNewYearTransition(true);
        setView('newyear');
        return;
      }

      if (data.requirePin && !data.isAuthenticated) {
        setView('pin');
        return;
      }

      await loadJourney();
    })();
    return () => {
      mounted = false;
    };
  }, [loadJourney]);

  // Background poll while locked (detects server unlock or Admin testMode change without refresh)
  useEffect(() => {
    if (view !== 'countdown') return;
    const interval = setInterval(() => {
      syncStatus();
    }, 3000);
    return () => clearInterval(interval);
  }, [view, syncStatus]);

  async function handleCountdownReachZero() {
    setSawNewYearTransition(true);
    setView('newyear');
    const latest = await syncStatus(true);
    if (latest && !latest.isUnlocked) {
      setTimeout(() => {
        syncStatus(false);
      }, 1500);
    }
  }

  async function handleContinueAfterNewYear() {
    markNewYearSeenInSession();
    const latest = (await syncStatus()) || status;
    if (!latest || !latest.isUnlocked) return;
    if (latest.requirePin && !latest.isAuthenticated) {
      setView('pin');
      return;
    }
    await loadJourney();
  }

  async function handlePinSuccess() {
    markNewYearSeenInSession();
    await syncStatus();
    await loadJourney();
  }

  if (view === 'loading' || !status) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-gutter-sm bg-surface text-on-surface-variant">
        <span className="material-symbols-outlined text-headline-lg text-primary animate-spin">
          progress_activity
        </span>
        <span className="font-label text-label-sm">Menyiapkan halaman...</span>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      {(view === 'countdown' || view === 'newyear') && (
        <motion.div
          key="countdown-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <CountdownScreen
            serverNowMs={status.serverNowMs}
            targetMs={status.targetMs}
            unlockAtIso={status.unlockAtIso}
            isUnlocked={view === 'newyear' || status.isUnlocked}
            onCountdownReachZero={handleCountdownReachZero}
            onContinueUnlocked={handleContinueAfterNewYear}
          />
        </motion.div>
      )}

      {view === 'pin' && (
        <motion.div
          key="pin-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <PinGateScreen onSuccess={handlePinSuccess} />
        </motion.div>
      )}

      {view === 'journey' && journey && (
        <motion.div
          key="journey-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <JourneyScreen
            journey={journey}
            onRefreshJourney={loadJourney}
            onOpenCelebration={() => {
              if (journey.allDone) setView('celebration');
            }}
            onReplayNewYear={() => setView('newyear')}
          />
        </motion.div>
      )}

      {view === 'celebration' && journey && journey.allDone && (
        <motion.div
          key="celebration-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          <CelebrationScreen
            journey={journey}
            onBackToMap={() => setView('journey')}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
