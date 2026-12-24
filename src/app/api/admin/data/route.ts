import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { createPlaceId, getEnrichedPlaces, readDb, resetAllProgress, writeDb } from '@/lib/db';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Place } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await readDb();
  const places = getEnrichedPlaces(db);
  return NextResponse.json({
    serverNowMs: Date.now(),
    storageMode: isSupabaseConfigured() ? 'supabase' : 'local',
    settings: db.settings,
    places,
    totalPhotos: db.photos.length,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await readDb();
  const body = await req.json().catch(() => ({}));

  if (body.settings && typeof body.settings === 'object') {
    db.settings = {
      ...db.settings,
      ...body.settings,
    };
  }

  if (Array.isArray(body.places)) {
    const incomingPlaces: Place[] = body.places.map((raw: Partial<Place>, idx: number) => ({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createPlaceId(db.places),
      order: idx + 1,
      time: String(raw.time || '12.00 WIB'),
      name: String(raw.name || 'Tempat Baru'),
      region: String(raw.region || 'Kota Bogor'),
      address: String(raw.address || ''),
      lat: Number.isFinite(Number(raw.lat)) ? Number(raw.lat) : -6.5971,
      lng: Number.isFinite(Number(raw.lng)) ? Number(raw.lng) : 106.806,
      gmapsUrl: String(raw.gmapsUrl || 'https://maps.google.com/?q=Bogor'),
      message: String(raw.message || ''),
    }));
    db.places = incomingPlaces;
  }

  const updated = await writeDb(db);
  return NextResponse.json({
    ok: true,
    settings: updated.settings,
    places: getEnrichedPlaces(updated),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await readDb();
  const body = await req.json().catch(() => ({}));

  if (body.action === 'reset-progress') {
    const updated = await resetAllProgress(db);
    return NextResponse.json({
      ok: true,
      places: getEnrichedPlaces(updated),
    });
  }

  if (body.action === 'toggle-test-mode') {
    db.settings.testMode = !db.settings.testMode;
    const updated = await writeDb(db);
    return NextResponse.json({
      ok: true,
      testMode: updated.settings.testMode,
    });
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
}
