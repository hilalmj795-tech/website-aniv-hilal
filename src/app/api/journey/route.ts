import { NextResponse } from 'next/server';
import { isMjAuthenticated } from '@/lib/auth';
import { getEnrichedPlaces, isServerUnlocked, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  const { unlocked } = isServerUnlocked(db);

  if (!unlocked) {
    return NextResponse.json(
      { error: 'Website masih terkunci sampai waktu target tiba.' },
      { status: 403 }
    );
  }

  if (db.settings.requirePin && !(await isMjAuthenticated())) {
    return NextResponse.json(
      { error: 'Masukkan kata sandi MJ terlebih dahulu.' },
      { status: 401 }
    );
  }

  const places = getEnrichedPlaces(db);
  const doneCount = places.filter((p) => p.status === 'done').length;
  const totalCount = places.length;
  const { accessPin: _pin, adminPassword: _admin, ...publicSettings } = db.settings;

  return NextResponse.json({
    settings: publicSettings,
    places,
    doneCount,
    totalCount,
    allDone: totalCount > 0 && doneCount >= totalCount,
    heroPhotoVersion: Date.now(),
  });
}
