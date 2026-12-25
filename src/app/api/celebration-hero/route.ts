import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated, isMjAuthenticated } from '@/lib/auth';
import { getEnrichedPlaces, isServerUnlocked, readDb } from '@/lib/db';
import { CELEBRATION_HERO_FILENAME, readPhotoBuffer } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    const db = await readDb();
    const { unlocked } = isServerUnlocked(db);
    if (!unlocked) {
      return NextResponse.json({ error: 'Masih terkunci.' }, { status: 403 });
    }
    if (db.settings.requirePin && !(await isMjAuthenticated())) {
      return NextResponse.json({ error: 'Belum terautentikasi.' }, { status: 401 });
    }
    const places = getEnrichedPlaces(db);
    const allDone = places.length > 0 && places.every((p) => p.status === 'done');
    if (!allDone) {
      return NextResponse.json(
        { error: 'Selesaikan semua tempat perjalanan terlebih dahulu.' },
        { status: 403 }
      );
    }
  }

  const buffer = await readPhotoBuffer(CELEBRATION_HERO_FILENAME);
  if (!buffer) {
    return NextResponse.redirect(new URL('/images/anniversary-hero.png', req.url), {
      status: 307,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=60, must-revalidate',
    },
  });
}
