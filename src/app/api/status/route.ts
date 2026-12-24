import { NextResponse } from 'next/server';
import { isMjAuthenticated } from '@/lib/auth';
import { isServerUnlocked, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  const { unlocked, serverNowMs, targetMs } = isServerUnlocked(db);
  const authenticated = db.settings.requirePin ? await isMjAuthenticated() : true;

  return NextResponse.json({
    serverNowMs,
    targetMs,
    unlockAtIso: db.settings.unlockAtIso,
    testMode: db.settings.testMode,
    isUnlocked: unlocked,
    requirePin: db.settings.requirePin,
    isAuthenticated: authenticated,
    eventDateLabel: db.settings.eventDateLabel,
  });
}
