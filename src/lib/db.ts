import fs from 'fs';
import path from 'path';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';
import {
  AppSettings,
  DatabaseSchema,
  EnrichedPlace,
  MemoryPhoto,
  Place,
  PlaceProgress,
} from './types';

export const DATA_DIR = path.join(process.cwd(), 'data');
export const DB_FILE = path.join(DATA_DIR, 'db.json');

function createDefaultDb(): DatabaseSchema {
  return {
    settings: {
      unlockAtIso: '2026-12-31T00:00:00+07:00',
      eventDateLabel: '1 Januari 2027',
      eventDateIso: '2027-01-01',
      testMode: false,
      requirePin: true,
      accessPin: '010127',
      adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
      anniversaryTitle: 'Happy Anniversary!',
      anniversaryDateRange: '1 Januari 2025 - 1 Januari 2027',
      anniversaryMessage:
        'Terima kasih karena pada tanggal 01 januari 2025 tepatnya di Coffeeshop Humaira kawasan cisarua puncak, kamu sudaa pernah mau denganku. kamu menyatakan bahwa kamu mau berpacaran denganku.\naku punya banyak harapan, cita cita, dan doa yang besar untuk kita berdua.\nhal hal yang bersifat penting lainnya, kita bahas secara lebih mendalam.\nAku sayang kamu!',
      anniversarySignature: '-Iyay',
      musicEnabled: true,
      musicUrl: '',
    },
    places: [
      {
        id: 'place-1',
        order: 1,
        time: '15.00 WIB',
        name: 'Kopi Nako Kebon Jati',
        region: 'Kota Bogor',
        address: 'Jl. Pajajaran Indah V No.7, Baranangsiang, Kota Bogor',
        lat: -6.6039,
        lng: 106.8099,
        gmapsUrl: 'https://maps.google.com/?q=Kopi+Nako+Kebon+Jati+Bogor',
        message:
          'Mulai sore kita dengan kopi hangat dan cerita tentang dua tahun yang sudah kita lewati.',
      },
      {
        id: 'place-2',
        order: 2,
        time: '18.30 WIB',
        name: 'Taman Budaya Sentul City',
        region: 'Kabupaten Bogor',
        address: 'Jl. Siliwangi No.1, Sumur Batu, Babakan Madang, Kab. Bogor',
        lat: -6.5656,
        lng: 106.8543,
        gmapsUrl: 'https://maps.google.com/?q=Taman+Budaya+Sentul+City+Bogor',
        message:
          'Jalan santai menikmati udara sore Kabupaten Bogor sebelum makan malam spesial.',
      },
      {
        id: 'place-3',
        order: 3,
        time: '21.00 WIB',
        name: 'Rainforest Garden Resto',
        region: 'Kabupaten Bogor',
        address: 'Kawasan Puncak / Cisarua, Kabupaten Bogor',
        lat: -6.6665,
        lng: 106.9052,
        gmapsUrl: 'https://maps.google.com/?q=Cisarua+Puncak+Bogor',
        message:
          'Penutup malam 1 Januari 2027 — makan malam romantis untuk merayakan kita berdua.',
      },
    ],
    progress: [
      { placeId: 'place-1', status: 'active', completedAt: null },
      { placeId: 'place-2', status: 'locked', completedAt: null },
      { placeId: 'place-3', status: 'locked', completedAt: null },
    ],
    photos: [],
  };
}

function ensureLocalDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function normalizeDb(db: DatabaseSchema): DatabaseSchema {
  const sortedPlaces = [...db.places].sort((a, b) => a.order - b.order);
  sortedPlaces.forEach((p, idx) => {
    p.order = idx + 1;
  });

  const progressMap = new Map<string, PlaceProgress>();
  for (const item of db.progress) {
    progressMap.set(item.placeId, item);
  }

  let foundActiveOrIncomplete = false;
  const normalizedProgress: PlaceProgress[] = sortedPlaces.map((place) => {
    const existing = progressMap.get(place.id);
    if (existing?.status === 'done' && !foundActiveOrIncomplete) {
      return {
        placeId: place.id,
        status: 'done',
        completedAt: existing.completedAt || new Date().toISOString(),
      };
    }
    if (!foundActiveOrIncomplete) {
      foundActiveOrIncomplete = true;
      return { placeId: place.id, status: 'active', completedAt: null };
    }
    return { placeId: place.id, status: 'locked', completedAt: null };
  });

  return {
    ...db,
    places: sortedPlaces,
    progress: normalizedProgress,
  };
}

function mapRowToSettings(row: Record<string, unknown>): AppSettings {
  const defaults = createDefaultDb().settings;
  return {
    unlockAtIso: String(row.unlock_at_iso ?? defaults.unlockAtIso),
    eventDateLabel: String(row.event_date_label ?? defaults.eventDateLabel),
    eventDateIso: String(row.event_date_iso ?? defaults.eventDateIso),
    testMode: Boolean(row.test_mode ?? defaults.testMode),
    requirePin: Boolean(row.require_pin ?? defaults.requirePin),
    accessPin: String(row.access_pin ?? defaults.accessPin),
    adminPassword: String(row.admin_password ?? defaults.adminPassword),
    anniversaryTitle: String(row.anniversary_title ?? defaults.anniversaryTitle),
    anniversaryDateRange: String(row.anniversary_date_range ?? defaults.anniversaryDateRange),
    anniversaryMessage: String(row.anniversary_message ?? defaults.anniversaryMessage),
    anniversarySignature: String(row.anniversary_signature ?? defaults.anniversarySignature),
    musicEnabled: Boolean(row.music_enabled ?? defaults.musicEnabled),
    musicUrl: String(row.music_url ?? defaults.musicUrl),
  };
}

function mapSettingsToRow(s: AppSettings) {
  return {
    id: 1,
    unlock_at_iso: s.unlockAtIso,
    event_date_label: s.eventDateLabel,
    event_date_iso: s.eventDateIso,
    test_mode: s.testMode,
    require_pin: s.requirePin,
    access_pin: s.accessPin,
    admin_password: s.adminPassword,
    anniversary_title: s.anniversaryTitle,
    anniversary_date_range: s.anniversaryDateRange,
    anniversary_message: s.anniversaryMessage,
    anniversary_signature: s.anniversarySignature,
    music_enabled: s.musicEnabled,
    music_url: s.musicUrl,
    updated_at: new Date().toISOString(),
  };
}

async function readSupabaseDb(): Promise<DatabaseSchema> {
  const sb = getSupabaseAdmin();
  const [settingsRes, placesRes, progressRes, photosRes] = await Promise.all([
    sb.from('settings').select('*').eq('id', 1).maybeSingle(),
    sb.from('places').select('*').order('sort_order', { ascending: true }),
    sb.from('progress').select('*'),
    sb.from('photos').select('*').order('uploaded_at', { ascending: true }),
  ]);

  if (settingsRes.error) {
    throw new Error(`Supabase settings error: ${settingsRes.error.message}`);
  }
  if (placesRes.error) {
    throw new Error(`Supabase places error: ${placesRes.error.message}`);
  }
  if (progressRes.error) {
    throw new Error(`Supabase progress error: ${progressRes.error.message}`);
  }
  if (photosRes.error) {
    throw new Error(`Supabase photos error: ${photosRes.error.message}`);
  }

  const defaults = createDefaultDb();

  // Auto-seed if tables exist but are empty
  if (!settingsRes.data || placesRes.data.length === 0) {
    const seeded = normalizeDb(defaults);
    await writeSupabaseDb(seeded);
    return seeded;
  }

  const settings = mapRowToSettings(settingsRes.data as Record<string, unknown>);
  const places: Place[] = placesRes.data.map((r) => ({
    id: String(r.id),
    order: Number(r.sort_order),
    time: String(r.visit_time),
    name: String(r.name),
    region: String(r.region),
    address: String(r.address || ''),
    lat: Number(r.lat),
    lng: Number(r.lng),
    gmapsUrl: String(r.gmaps_url),
    message: String(r.message || ''),
  }));

  const progress: PlaceProgress[] = progressRes.data.map((r) => ({
    placeId: String(r.place_id),
    status: (r.status as PlaceProgress['status']) || 'locked',
    completedAt: r.completed_at ? String(r.completed_at) : null,
  }));

  const photos: MemoryPhoto[] = photosRes.data.map((r) => ({
    id: String(r.id),
    placeId: String(r.place_id),
    filename: String(r.filename),
    thumbFilename: String(r.thumb_filename || r.filename),
    caption: String(r.caption || ''),
    uploadedAt: String(r.uploaded_at),
    sizeBytes: Number(r.size_bytes || 0),
    mimeType: String(r.mime_type || 'image/jpeg'),
  }));

  return normalizeDb({ settings, places, progress, photos });
}

async function writeSupabaseDb(db: DatabaseSchema): Promise<DatabaseSchema> {
  const sb = getSupabaseAdmin();
  const normalized = normalizeDb(db);

  const { error: settingsErr } = await sb
    .from('settings')
    .upsert(mapSettingsToRow(normalized.settings), { onConflict: 'id' });
  if (settingsErr) throw new Error(`Gagal simpan settings: ${settingsErr.message}`);

  const { data: existingPlaces } = await sb.from('places').select('id');
  const incomingIds = new Set(normalized.places.map((p) => p.id));
  const idsToDelete = (existingPlaces || [])
    .map((p) => String(p.id))
    .filter((id) => !incomingIds.has(id));

  if (idsToDelete.length > 0) {
    const { error: delErr } = await sb.from('places').delete().in('id', idsToDelete);
    if (delErr) throw new Error(`Gagal hapus places: ${delErr.message}`);
  }

  if (normalized.places.length > 0) {
    const placeRows = normalized.places.map((p) => ({
      id: p.id,
      sort_order: p.order,
      visit_time: p.time,
      name: p.name,
      region: p.region,
      address: p.address,
      lat: p.lat,
      lng: p.lng,
      gmaps_url: p.gmapsUrl,
      message: p.message,
    }));
    const { error: placesErr } = await sb
      .from('places')
      .upsert(placeRows, { onConflict: 'id' });
    if (placesErr) throw new Error(`Gagal simpan places: ${placesErr.message}`);
  }

  if (normalized.progress.length > 0) {
    const progRows = normalized.progress.map((pr) => ({
      place_id: pr.placeId,
      status: pr.status,
      completed_at: pr.completedAt,
    }));
    const { error: progErr } = await sb
      .from('progress')
      .upsert(progRows, { onConflict: 'place_id' });
    if (progErr) throw new Error(`Gagal simpan progress: ${progErr.message}`);
  }

  return normalized;
}

export async function readDb(): Promise<DatabaseSchema> {
  if (isSupabaseConfigured()) {
    return readSupabaseDb();
  }

  ensureLocalDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = normalizeDb(createDefaultDb());
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseSchema;
  return normalizeDb(parsed);
}

export async function writeDb(db: DatabaseSchema): Promise<DatabaseSchema> {
  if (isSupabaseConfigured()) {
    return writeSupabaseDb(db);
  }

  ensureLocalDirs();
  const normalized = normalizeDb(db);
  fs.writeFileSync(DB_FILE, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

export async function insertPhotoRecord(photo: MemoryPhoto): Promise<void> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { error } = await sb.from('photos').insert({
      id: photo.id,
      place_id: photo.placeId,
      filename: photo.filename,
      thumb_filename: photo.thumbFilename,
      caption: photo.caption,
      uploaded_at: photo.uploadedAt,
      size_bytes: photo.sizeBytes,
      mime_type: photo.mimeType,
    });
    if (error) throw new Error(`Gagal menyimpan metadata foto: ${error.message}`);
    return;
  }

  const db = await readDb();
  db.photos.push(photo);
  await writeDb(db);
}

export async function updatePhotoCaptionRecord(
  id: string,
  caption: string
): Promise<MemoryPhoto | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('photos')
      .update({ caption })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`Gagal memperbarui catatan: ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      placeId: String(data.place_id),
      filename: String(data.filename),
      thumbFilename: String(data.thumb_filename || data.filename),
      caption: String(data.caption || ''),
      uploadedAt: String(data.uploaded_at),
      sizeBytes: Number(data.size_bytes || 0),
      mimeType: String(data.mime_type || 'image/jpeg'),
    };
  }

  const db = await readDb();
  const photo = db.photos.find((p) => p.id === id);
  if (!photo) return null;
  photo.caption = caption;
  await writeDb(db);
  return photo;
}

export async function deletePhotoRecord(id: string): Promise<MemoryPhoto | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('photos')
      .delete()
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`Gagal menghapus foto: ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      placeId: String(data.place_id),
      filename: String(data.filename),
      thumbFilename: String(data.thumb_filename || data.filename),
      caption: String(data.caption || ''),
      uploadedAt: String(data.uploaded_at),
      sizeBytes: Number(data.size_bytes || 0),
      mimeType: String(data.mime_type || 'image/jpeg'),
    };
  }

  const db = await readDb();
  const idx = db.photos.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = db.photos.splice(idx, 1);
  await writeDb(db);
  return removed;
}

export function isServerUnlocked(db: DatabaseSchema): {
  unlocked: boolean;
  serverNowMs: number;
  targetMs: number;
} {
  const serverNowMs = Date.now();
  const targetMs = new Date(db.settings.unlockAtIso).getTime();
  const unlocked =
    db.settings.testMode || (Number.isFinite(targetMs) && serverNowMs >= targetMs);
  return { unlocked, serverNowMs, targetMs };
}

export function getEnrichedPlaces(db: DatabaseSchema): EnrichedPlace[] {
  const progressMap = new Map(db.progress.map((p) => [p.placeId, p]));
  return db.places
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((place) => {
      const prog = progressMap.get(place.id) || {
        placeId: place.id,
        status: 'locked' as const,
        completedAt: null,
      };
      const photos = db.photos
        .filter((ph) => ph.placeId === place.id)
        .sort(
          (a, b) =>
            new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()
        )
        .map((ph) => ({
          ...ph,
          url: `/api/photos/file/${encodeURIComponent(ph.filename)}`,
          thumbUrl: `/api/photos/file/${encodeURIComponent(
            ph.thumbFilename || ph.filename
          )}`,
        }));
      return {
        ...place,
        status: prog.status,
        completedAt: prog.completedAt,
        photos,
      };
    });
}

export async function resetAllProgress(db: DatabaseSchema): Promise<DatabaseSchema> {
  const next: DatabaseSchema = {
    ...db,
    progress: db.places.map((p, idx) => ({
      placeId: p.id,
      status: idx === 0 ? 'active' : 'locked',
      completedAt: null,
    })),
  };
  return writeDb(next);
}

export function createPlaceId(existing: Place[]): string {
  const maxNum = existing.reduce((max, p) => {
    const match = /^place-(\d+)$/.exec(p.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `place-${maxNum + 1}`;
}
