import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated, isMjAuthenticated } from '@/lib/auth';
import {
  deletePhotoRecord,
  isServerUnlocked,
  readDb,
  updatePhotoCaptionRecord,
} from '@/lib/db';
import { removePhotoFiles } from '@/lib/storage';

export const dynamic = 'force-dynamic';

async function checkPhotoAccess() {
  const db = await readDb();
  const isAdmin = await isAdminAuthenticated();
  if (isAdmin) return { allowed: true as const };

  const { unlocked } = isServerUnlocked(db);
  if (!unlocked) return { allowed: false as const, status: 403, error: 'Masih terkunci.' };
  if (db.settings.requirePin && !(await isMjAuthenticated())) {
    return { allowed: false as const, status: 401, error: 'Belum terautentikasi.' };
  }
  return { allowed: true as const };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await checkPhotoAccess();
  if (!access.allowed) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 280) : '';

  const photo = await updatePhotoCaptionRecord(id, caption);
  if (!photo) {
    return NextResponse.json({ error: 'Foto tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, photo });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await checkPhotoAccess();
  if (!access.allowed) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const { id } = await context.params;
  const removed = await deletePhotoRecord(id);
  if (!removed) {
    return NextResponse.json({ error: 'Foto tidak ditemukan.' }, { status: 404 });
  }

  await removePhotoFiles([removed.filename, removed.thumbFilename]);
  return NextResponse.json({ ok: true });
}
