import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { cookies } from 'next/headers';

const DATA_DIR = path.join(process.cwd(), 'data');
const SECRET_FILE = path.join(DATA_DIR, 'session.key');

export const MJ_COOKIE_NAME = 'mj_access_session';
export const ADMIN_COOKIE_NAME = 'mj_admin_session';

function getSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const supaKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supaKey) {
    return crypto.createHash('sha256').update(`mj-session:${supaKey}`).digest('hex');
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(SECRET_FILE)) {
      const generated = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(SECRET_FILE, generated, 'utf8');
      return generated;
    }
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  } catch {
    return crypto
      .createHash('sha256')
      .update(`fallback-${process.env.ADMIN_PASSWORD || 'mj-anniv-2027'}`)
      .digest('hex');
  }
}

function signPayload(payload: string): string {
  const hmac = crypto.createHmac('sha256', getSecret());
  hmac.update(payload);
  return `${payload}.${hmac.digest('hex')}`;
}

function verifyToken(token: string | undefined, expectedScope: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [scope, expStr, sig] = parts;
  if (scope !== expectedScope) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expected = signPayload(`${scope}.${expStr}`).split('.')[2];
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

export function createSessionToken(scope: 'mj' | 'admin', ttlMs = 1000 * 60 * 60 * 24 * 14): string {
  const exp = Date.now() + ttlMs;
  return signPayload(`${scope}.${exp}`);
}

export async function isMjAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(MJ_COOKIE_NAME)?.value;
  return verifyToken(token, 'mj');
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifyToken(token, 'admin');
}
