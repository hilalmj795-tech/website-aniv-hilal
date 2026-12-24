import { NextRequest, NextResponse } from 'next/server';
import { isMjAuthenticated } from '@/lib/auth';
import { getEnrichedPlaces, isServerUnlocked, readDb, writeDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const db = await readDb();
  const { unlocked } = isServerUnlocked(db);

  if (!unlocked) {
    return NextResponse.json({ error: 'Masih terkunci.' }, { status: 403 });
  }
  if (db.settings.requirePin && !(await isMjAuthenticated())) {
    return NextResponse.json({ error: 'Belum terautentikasi.' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const placeId = typeof body.placeId === 'string' ? body.placeId : '';
  if (!placeId) {
    return NextResponse.json({ error: 'placeId wajib diisi.' }, { status: 400 });
  }

  const currentProgress = db.progress.find((p) => p.placeId === placeId);
  if (!currentProgress) {
    return NextResponse.json({ error: 'Tempat tidak ditemukan.' }, { status: 404 });
  }

  if (currentProgress.status === 'locked') {
    return NextResponse.json(
      { error: 'Selesaikan tempat sebelumnya terlebih dahulu.' },
      { status: 409 }
    );
  }

  if (currentProgress.status === 'active') {
    currentProgress.status = 'done';
    currentProgress.completedAt = new Date().toISOString();
  }

  const updated = await writeDb(db);
  const places = getEnrichedPlaces(updated);
  const doneCount = places.filter((p) => p.status === 'done').length;

  return NextResponse.json({
    ok: true,
    places,
    doneCount,
    totalCount: places.length,
    allDone: places.length > 0 && doneCount >= places.length,
  });
}
