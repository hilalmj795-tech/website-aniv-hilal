import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { readDb, writeDb } from '@/lib/db';
import {
  CELEBRATION_HERO_FILENAME,
  readPhotoBuffer,
  removePhotoFiles,
  savePhotoBuffer,
} from '@/lib/storage';

export const dynamic = 'force-dynamic';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const buffer = await readPhotoBuffer(CELEBRATION_HERO_FILENAME);
  return NextResponse.json({
    hasCustom: Boolean(buffer),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await req.formData();
  const imageFile = formData.get('image');
  if (!(imageFile instanceof File)) {
    return NextResponse.json({ error: 'File foto wajib dipilih.' }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(imageFile.type)) {
    return NextResponse.json(
      { error: 'Format file harus JPG, PNG, atau WebP (HEIC dikonversi otomatis di perangkat).' },
      { status: 400 }
    );
  }

  if (imageFile.size === 0 || imageFile.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran file tidak valid atau terlalu besar (maks 10MB).' },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await imageFile.arrayBuffer());
  await savePhotoBuffer(CELEBRATION_HERO_FILENAME, buffer, imageFile.type);

  const db = await readDb();
  await writeDb(db);

  return NextResponse.json({
    ok: true,
    hasCustom: true,
  });
}

export async function DELETE() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await removePhotoFiles([CELEBRATION_HERO_FILENAME]);
  const db = await readDb();
  await writeDb(db);

  return NextResponse.json({
    ok: true,
    hasCustom: false,
  });
}
