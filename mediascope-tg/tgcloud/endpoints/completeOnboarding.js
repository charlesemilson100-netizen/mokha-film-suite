import { db, eq } from 'sdk/db';
import { requireUser, publicUser } from '../lib/auth.js';
import { users } from '../schema.js';

export default async function completeOnboarding(_input, ctx) {
  const user = await requireUser(ctx);
  const updated = await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.id, user.id))
    .returning()
    .get();
  return { user: publicUser(updated) };
}
