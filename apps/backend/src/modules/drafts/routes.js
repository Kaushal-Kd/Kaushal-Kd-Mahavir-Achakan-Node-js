import {
  createDraft,
  deleteDraft,
  deleteDrafts,
  getDraft,
  listDrafts,
  updateDraft,
  upsertDraft,
} from './service.js';
import { draftUpsertBodySchema, draftUpsertParamsSchema } from './schema.js';
import { validate } from '../../utils/validate.js';

/**
 * Drafts API — used for things like the shared availability cart on the
 * Check Availability page. Each user's unfinished work is persisted so it
 * survives page refreshes, and all staff in the shop see each other's
 * in-progress cart rows (with the "added by" user attached).
 */
export default async function draftRoutes(fastify) {
  fastify.addHook('onRequest', fastify.authenticate);
  fastify.addHook('onRequest', fastify.requireShop);

  fastify.get('/', async (request) => {
    const kind = (request.query?.kind || '').toString().trim() || undefined;
    const onlyMine = ['1', 'true', 'yes'].includes(
      String(request.query?.mine || '').toLowerCase()
    );
    const light = ['1', 'true', 'yes'].includes(String(request.query?.light || '').toLowerCase());
    const data = await listDrafts(request.shopId, {
      kind,
      userId: request.authUser.id,
      onlyMine,
      light,
    });
    return { ok: true, data };
  });

  fastify.get('/:id', async (request) => {
    const { id } = validate(draftUpsertParamsSchema, request.params || {});
    const data = await getDraft(request.shopId, id);
    return { ok: true, data };
  });

  fastify.post('/', async (request) => {
    const body = request.body || {};
    const data = await createDraft(request.shopId, request.authUser.id, {
      kind: body.kind,
      data: body.data,
      title: body.title,
    });
    return { ok: true, data };
  });

  fastify.put('/:id', async (request) => {
    const data = await updateDraft(request.shopId, request.params.id, request.body || {});
    return { ok: true, data };
  });

  // POST so it needs Booking create (same as making a booking), not Booking edit.
  fastify.post('/:id/upsert', async (request) => {
    const { id } = validate(draftUpsertParamsSchema, request.params || {});
    const body = validate(draftUpsertBodySchema, request.body || {});
    const data = await upsertDraft(request.shopId, request.authUser.id, id, body);
    return { ok: true, data };
  });

  fastify.delete('/:id', { preHandler: fastify.requireShopAdminPassword }, async (request) => {
    await deleteDraft(request.shopId, request.params.id);
    return { ok: true };
  });

  // Naming the drafts is routine clean-up (a cart that became a booking). Without ids it empties
  // the shared list for the whole shop, so it needs the same password as deleting one row.
  const passwordToClearAll = async (request, reply) => {
    const ids = request.body?.ids;
    if (Array.isArray(ids) && ids.length > 0) return undefined;
    return fastify.requireShopAdminPassword(request, reply);
  };

  fastify.post('/bulk-delete', { preHandler: passwordToClearAll }, async (request) => {
    const body = request.body || {};
    const onlyMine = Boolean(body.mine);
    const removed = await deleteDrafts(request.shopId, {
      kind: body.kind,
      ids: Array.isArray(body.ids) ? body.ids : undefined,
      userId: onlyMine ? request.authUser.id : undefined,
    });
    return { ok: true, removed };
  });
}
