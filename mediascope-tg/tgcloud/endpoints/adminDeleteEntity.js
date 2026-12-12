import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireAdmin } from '../lib/auth.js';
import {
  groups,
  studentCodes,
  banners,
  stories,
  promotions,
  courses,
} from '../schema.js';

const MAP = {
  group: groups,
  code: studentCodes,
  banner: banners,
  story: stories,
  promotion: promotions,
  course: courses,
};

export default async function adminDeleteEntity(input, ctx) {
  await requireAdmin(ctx);
  const table = MAP[input?.type];
  if (!table) throw new EndpointError('Unknown type', { code: 'VALIDATION' });
  await db.delete(table).where(eq(table.id, Number(input?.id)));
  return { ok: true };
}
