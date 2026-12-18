import { v4 as uuid } from 'uuid';

import { bookingDraftPreviewSnapshot } from '@wrs/shared';

import knex from '../../db/knex.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

const MAX_KIND_LENGTH = 40;

function parseJSONSafe(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeDraftRow(row) {
  if (!row) return row;
  return { ...row, data: parseJSONSafe(row.data) };
}

/** Booking draft without its heavy line data; the device fetches the full draft on open. */
function toPreviewRow(row) {
  if (row.kind !== 'booking' || !row.data?.snapshot) return row;
  return { ...row, partial: true, data: { snapshot: bookingDraftPreviewSnapshot(row.data.snapshot) } };
}

/**
 * List drafts for a shop, optionally filtered by kind. Returns the user who
 * created each draft so the UI can show "added by".
 *
 * Drafts are intentionally shared across all users of a shop — a shared
 * availability cart is the common case — but callers may pass `onlyMine` to
 * restrict to the authenticated user.
 */
export async function listDrafts(shopId, { kind, userId, onlyMine, light = false } = {}) {
  const qb = knex('drafts as d')
    .leftJoin('users as u', 'u.id', 'd.user_id')
    .where({ 'd.shop_id': shopId })
    .whereNull('d.deleted_at')
    .select(
      'd.id',
      'd.shop_id',
      'd.user_id',
      'd.kind',
      'd.data',
      'd.title',
      'd.created_at',
      'd.updated_at',
      'u.name as user_name',
      'u.email as user_email'
    );
  if (kind) qb.andWhere('d.kind', kind);
  if (onlyMine && userId) qb.andWhere('d.user_id', userId);
  // Sorted here: MySQL runs out of sort memory ordering rows with large JSON drafts.
  const rows = (await qb)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map(normalizeDraftRow);
  return light ? rows.map(toPreviewRow) : rows;
}

export async function getDraft(shopId, id) {
  const row = await knex('drafts as d')
    .leftJoin('users as u', 'u.id', 'd.user_id')
    .where({ 'd.id': id, 'd.shop_id': shopId })
    .whereNull('d.deleted_at')
    .first('d.*', 'u.name as user_name', 'u.email as user_email');
  if (!row) throw notFound('Draft not found');
  return normalizeDraftRow(row);
}

export async function createDraft(shopId, userId, { kind, data, title }) {
  const resolvedKind = String(kind || 'order').slice(0, MAX_KIND_LENGTH).trim() || 'order';
  const id = uuid();
  await knex('drafts').insert({
    id,
    shop_id: shopId,
    user_id: userId,
    kind: resolvedKind,
    data: data == null ? null : JSON.stringify(data),
    title: title ? String(title).slice(0, 200) : null,
  });
  const row = await knex('drafts as d')
    .leftJoin('users as u', 'u.id', 'd.user_id')
    .where({ 'd.id': id })
    .first(
      'd.*',
      'u.name as user_name',
      'u.email as user_email'
    );
  return normalizeDraftRow(row);
}

export async function updateDraft(shopId, id, { data, title, kind }, { revive = false } = {}) {
  const existing = await knex('drafts').where({ id, shop_id: shopId }).first();
  if (!existing || (existing.deleted_at && !revive)) throw notFound('Draft not found');
  const patch = { updated_at: knex.fn.now() };
  if (revive) patch.deleted_at = null;
  if (data !== undefined) patch.data = data == null ? null : JSON.stringify(data);
  if (title !== undefined) patch.title = title ? String(title).slice(0, 200) : null;
  if (kind !== undefined) {
    const normalized = String(kind).slice(0, MAX_KIND_LENGTH).trim();
    if (!normalized) throw badRequest('kind cannot be empty');
    patch.kind = normalized;
  }
  await knex('drafts').where({ id, shop_id: shopId }).update(patch);
  const row = await knex('drafts as d')
    .leftJoin('users as u', 'u.id', 'd.user_id')
    .where({ 'd.id': id })
    .first(
      'd.*',
      'u.name as user_name',
      'u.email as user_email'
    );
  return normalizeDraftRow(row);
}

/**
 * Create the draft under the caller's id, or replace its content if it already exists in
 * this shop. Lets a device keep using its own draft id offline and sync it later.
 */
export async function upsertDraft(shopId, userId, id, { kind, data, title }) {
  const existing = await knex('drafts').where({ id }).first('id', 'shop_id', 'kind');
  if (existing && existing.shop_id !== shopId) throw forbidden('Draft belongs to another shop');
  if (existing && existing.kind !== kind) throw badRequest('Draft kind cannot change');
  // A device still holding unsaved edits re-saves a draft deleted elsewhere, as before.
  if (existing) return updateDraft(shopId, id, { data, title }, { revive: true });
  await knex('drafts').insert({
    id,
    shop_id: shopId,
    user_id: userId,
    kind,
    data: data == null ? null : JSON.stringify(data),
    title: title ? String(title).slice(0, 200) : null,
  });
  const row = await knex('drafts as d')
    .leftJoin('users as u', 'u.id', 'd.user_id')
    .where({ 'd.id': id })
    .first('d.*', 'u.name as user_name', 'u.email as user_email');
  return normalizeDraftRow(row);
}

export async function deleteDraft(shopId, id) {
  const existing = await knex('drafts').where({ id, shop_id: shopId }).whereNull('deleted_at').first();
  if (!existing) throw notFound('Draft not found');
  await knex('drafts').where({ id, shop_id: shopId }).update({ deleted_at: knex.fn.now() });
  return existing;
}

/**
 * Bulk-delete drafts for a shop. Supports filtering by kind, a list of ids,
 * or a single user_id. Rows are only marked deleted so they can be restored.
 * Returns the number of rows removed.
 */
export async function deleteDrafts(shopId, { kind, ids, userId } = {}) {
  const qb = knex('drafts').where({ shop_id: shopId }).whereNull('deleted_at');
  if (kind) qb.andWhere({ kind });
  if (Array.isArray(ids) && ids.length) qb.whereIn('id', ids);
  if (userId) qb.andWhere({ user_id: userId });
  return qb.update({ deleted_at: knex.fn.now() });
}
