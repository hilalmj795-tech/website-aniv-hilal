import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isMjAuthenticated } from '@/lib/auth';
import { insertPhotoRecord, isServerUnlocked, readDb } from '@/lib/db';
import { savePhotoBuffer } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const db = await readDb();
  const { unlocked } = isServerUnlocked(db);

  if (!unlocked) {
    return NextResponse.json({ error: 'Masih terkunci.' }, { status: 403 });
  }
  if (db.settings.requirePin && !(await isMjAuthenticated())) {
    return NextResponse.json({ error: 'Belum terautentikasi.' }, { status: 401 });
  }

  const formData = await req.formData();
  const placeId = String(formData.get('placeId') || '');
  const caption = String(formData.get('caption') || '').trim().slice(0, 280);
  const imageFile = formData.get('image');
  const thumbFile = formData.get('thumb');

  if (!placeId || !(imageFile instanceof File)) {
    return NextResponse.json({ error: 'placeId dan file foto wajib diisi.' }, { status: 400 });
  }

  const prog = db.progress.find((p) => p.placeId === placeId);
  if (!prog) {
    return NextResponse.json({ error: 'Tempat tidak ditemukan.' }, { status: 404 });
  }
  if (prog.status === 'locked') {
    return NextResponse.json(
      { error: 'Tempat ini belum aktif. Selesaikan tempat sebelumnya dulu.' },
      { status: 409 }
    );
  }

  if (!ALLOWED_TYPES.has(imageFile.type)) {
    return NextResponse.json(
      { error: 'Format file harus JPG, PNG, atau WebP (HEIC dikonversi otomatis di perangkat).' },
      { status: 400 }
    );
  }

  if (imageFile.size > MAX_SIZE_BYTES || imageFile.size === 0) {
    return NextResponse.json(
      { error: 'Ukuran file tidak valid atau terlalu besar (maks 10MB).' },
      { status: 400 }
    );
  }

  const ext = imageFile.type === 'image/png' ? 'png' : imageFile.type === 'image/webp' ? 'webp' : 'jpg';
  const id = crypto.randomUUID();
  const filename = `${id}.${ext}`;
  const thumbFilename = `${id}_thumb.jpg`;

  const imgBuffer = Buffer.from(await imageFile.arrayBuffer());
  await savePhotoBuffer(filename, imgBuffer, imageFile.type);

  let savedThumb = filename;
  if (
    thumbFile instanceof File &&
    ALLOWED_TYPES.has(thumbFile.type) &&
    thumbFile.size > 0 &&
    thumbFile.size <= 2 * 1024 * 1024
  ) {
    const thumbBuffer = Buffer.from(await thumbFile.arrayBuffer());
    await savePhotoBuffer(thumbFilename, thumbBuffer, thumbFile.type);
    savedThumb = thumbFilename;
  }

  const place = db.places.find((p) => p.id === placeId);
  const newPhoto = {
    id,
    placeId,
    filename,
    thumbFilename: savedThumb,
    caption: caption || (place ? `Kenangan di ${place.name}` : 'Momen kenangan Bogor'),
    uploadedAt: new Date().toISOString(),
    sizeBytes: imgBuffer.length,
    mimeType: imageFile.type,
  };

  await insertPhotoRecord(newPhoto);

  return NextResponse.json({
    ok: true,
    photo: {
      ...newPhoto,
      url: `/api/photos/file/${encodeURIComponent(newPhoto.filename)}`,
      thumbUrl: `/api/photos/file/${encodeURIComponent(newPhoto.thumbFilename)}`,
    },
  });
}
