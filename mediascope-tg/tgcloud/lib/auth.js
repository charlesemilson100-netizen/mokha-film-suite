import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { users, appSettings } from '../schema.js';

async function seedAdminIds() {
  const row = await db.select().from(appSettings).where(eq(appSettings.key, 'admin_telegram_ids')).get();
  const raw = row?.value;
  if (Array.isArray(raw)) return raw.map(Number);
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter(Boolean);
  }
  return [];
}

export async function ensureUser(ctx) {
  const tg = ctx?.initData?.user;
  if (!tg?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const ADMIN_IDS = await seedAdminIds();
  let row = await db.select().from(users).where(eq(users.telegramId, tg.id)).get();
  if (!row) {
    const isSeedAdmin = ADMIN_IDS.includes(tg.id);
    row = await db
      .insert(users)
      .values({
        telegramId: tg.id,
        firstName: tg.first_name || '',
        lastName: tg.last_name || '',
        username: tg.username || '',
        photoUrl: tg.photo_url || '',
        role: isSeedAdmin ? 'admin' : 'guest',
        onboardingCompleted: false,
      })
      .returning()
      .get();
  } else {
    const patch = {
      firstName: tg.first_name || row.firstName,
      lastName: tg.last_name || row.lastName,
      username: tg.username || row.username,
      photoUrl: tg.photo_url || row.photoUrl,
    };
    if (ADMIN_IDS.includes(tg.id) && row.role !== 'admin') {
      patch.role = 'admin';
    }
    row = await db.update(users).set(patch).where(eq(users.id, row.id)).returning().get();
  }
  return row;
}

export async function requireUser(ctx) {
  return ensureUser(ctx);
}

export async function requireAdmin(ctx) {
  const user = await ensureUser(ctx);
  if (user.role !== 'admin') {
    throw new EndpointError('Admin only', { code: 'ADMIN_ONLY' });
  }
  return user;
}

export function isVerifiedStudent(user) {
  return user && (user.role === 'student' || user.role === 'admin');
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    telegramId: user.telegramId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    photoUrl: user.photoUrl,
    role: user.role,
    onboardingCompleted: !!user.onboardingCompleted,
  };
}
