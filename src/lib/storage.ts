import fs from 'fs';
import path from 'path';
import { getStorageBucket, getSupabaseAdmin, isSupabaseConfigured } from './supabase';

export const LOCAL_UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');
export const CELEBRATION_HERO_FILENAME = 'site-celebration-hero.jpg';

function ensureLocalUploadsDir() {
  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  }
}

export async function savePhotoBuffer(
  filename: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const safeName = path.basename(filename);
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const bucket = getStorageBucket();
    const { error } = await sb.storage.from(bucket).upload(safeName, buffer, {
      contentType,
      upsert: true,
    });
    if (error) {
      throw new Error(`Gagal mengunggah ke Supabase Storage: ${error.message}`);
    }
    return;
  }

  ensureLocalUploadsDir();
  fs.writeFileSync(path.join(LOCAL_UPLOADS_DIR, safeName), buffer);
}

export async function readPhotoBuffer(filename: string): Promise<Buffer | null> {
  const safeName = path.basename(filename);
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const bucket = getStorageBucket();
    const { data, error } = await sb.storage.from(bucket).download(safeName);
    if (error || !data) return null;
    const arr = await data.arrayBuffer();
    return Buffer.from(arr);
  }

  const filePath = path.join(LOCAL_UPLOADS_DIR, safeName);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath);
}

export async function removePhotoFiles(filenames: Array<string | undefined>): Promise<void> {
  const cleanNames = Array.from(
    new Set(filenames.filter((f): f is string => Boolean(f)).map((f) => path.basename(f)))
  );
  if (cleanNames.length === 0) return;

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const bucket = getStorageBucket();
    await sb.storage.from(bucket).remove(cleanNames);
    return;
  }

  for (const name of cleanNames) {
    const target = path.join(LOCAL_UPLOADS_DIR, name);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
}
