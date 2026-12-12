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

export default async function adminSaveEntity(input, ctx) {
  await requireAdmin(ctx);
  const type = input?.type;
  const table = MAP[type];
  if (!table) throw new EndpointError('Unknown type', { code: 'VALIDATION' });

  const data = { ...(input?.data || {}) };
  const id = data.id;
  delete data.id;

  if (type === 'code' && data.code) {
    data.code = String(data.code).trim().toUpperCase();
  }

  let row;
  if (id) {
    row = await db
      .update(table)
      .set(data)
      .where(eq(table.id, Number(id)))
      .returning()
      .get();
  } else {
    row = await db.insert(table).values(data).returning().get();
  }
  return { row };
}
