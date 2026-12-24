import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, MJ_COOKIE_NAME } from '@/lib/auth';
import { isServerUnlocked, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const db = await readDb();
  const { unlocked } = isServerUnlocked(db);

  if (!unlocked) {
    return NextResponse.json(
      { error: 'Website masih terkunci sampai waktu target tiba.' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

  if (!db.settings.requirePin || pin === db.settings.accessPin) {
    const token = createSessionToken('mj');
    const res = NextResponse.json({ ok: true });
    res.cookies.set(MJ_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  }

  return NextResponse.json(
    { error: 'Kata sandi / PIN belum tepat. Coba lagi ya!' },
    { status: 401 }
  );
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(MJ_COOKIE_NAME);
  return res;
}
