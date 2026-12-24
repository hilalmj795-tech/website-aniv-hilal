import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated, isMjAuthenticated } from '@/lib/auth';
import { isServerUnlocked, readDb } from '@/lib/db';
import { readPhotoBuffer } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const db = await readDb();
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    const { unlocked } = isServerUnlocked(db);
    if (!unlocked) {
      return NextResponse.json({ error: 'Masih terkunci.' }, { status: 403 });
    }
    if (db.settings.requirePin && !(await isMjAuthenticated())) {
      return NextResponse.json({ error: 'Belum terautentikasi.' }, { status: 401 });
    }
  }

  const { filename } = await context.params;
  const safeName = path.basename(filename);
  const buffer = await readPhotoBuffer(safeName);

  if (!buffer) {
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
