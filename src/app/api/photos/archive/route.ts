import path from 'path';
import JSZip from 'jszip';
import { NextResponse } from 'next/server';
import { isAdminAuthenticated, isMjAuthenticated } from '@/lib/auth';
import { isServerUnlocked, readDb } from '@/lib/db';
import { readPhotoBuffer } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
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

  const zip = new JSZip();
  const placeMap = new Map(db.places.map((p) => [p.id, p]));
  const lines: string[] = [
    `Arsip Kenangan: ${db.settings.anniversaryTitle}`,
    `Tanggal Acara: ${db.settings.eventDateLabel}`,
    `Diekspor pada: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
    '',
    '=== PESAN PERSONAL ===',
    db.settings.anniversaryMessage,
    db.settings.anniversarySignature,
    '',
    '=== DAFTAR FOTO KENANGAN ===',
  ];

  for (let index = 0; index < db.photos.length; index++) {
    const photo = db.photos[index];
    const place = placeMap.get(photo.placeId);
    const folderName = place
      ? `${String(place.order).padStart(2, '0')}-${place.name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim()}`
      : 'lainnya';
    const data = await readPhotoBuffer(photo.filename);
    if (data) {
      const ext = path.extname(photo.filename) || '.jpg';
      const entryName = `${folderName}/foto-${index + 1}${ext}`;
      zip.file(entryName, data);
      lines.push(`- [${entryName}] (${place?.time || ''}) Caption: "${photo.caption}"`);
    }
  }

  if (db.photos.length === 0) {
    lines.push('(Belum ada foto yang diunggah.)');
  }

  zip.file('catatan-kenangan.txt', lines.join('\n'));
  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });

  return new NextResponse(new Uint8Array(zipBuffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="kenangan-bogor-mj.zip"',
    },
  });
}
