import { draftsApi } from './api/drafts.js';
import {
  currentDraftShopId,
  getActiveDraftId,
  readDraftList,
  setActiveDraftId,
  setBookingDraftShopResolver,
  setBookingDraftSyncHooks,
  setBookingDraftUserResolver,
  writeDraftList,
} from './bookingDraftStorage.js';
import { bookingDraftPreviewSnapshot } from '@wrs/shared';

import { mergeServerDrafts, shrinkSyncedDrafts, toMs } from './bookingDraftMerge.js';

export { mergeServerDrafts };

export const BOOKING_DRAFT_KIND = 'booking';
export const BOOKING_DRAFTS_CHANGED_EVENT = 'wrs:booking-drafts-changed';
const PENDING_DELETES_KEY = 'wrs.booking_drafts_pending_deletes_v1';
const PUSH_DEBOUNCE_MS = 1500;
const PULL_MIN_GAP_MS = 10_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readPendingDeletes() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(PENDING_DELETES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writePendingDeletes(ids) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify([...new Set(ids)].slice(-200)));
  } catch {
    /* ignore storage errors */
  }
}

function notifyChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(BOOKING_DRAFTS_CHANGED_EVENT));
}

const pushTimers = new Map();
let canSync = () => false;
let lastPullAt = 0;
let pullInFlight = null;

/** Older devices without crypto.randomUUID made non-UUID ids; the server needs a UUID. */
function ensureUuidId(id) {
  if (UUID_RE.test(String(id))) return id;
  if (typeof crypto === 'undefined' || !crypto.randomUUID) return null;
  const nextId = crypto.randomUUID();
  writeDraftList(readDraftList().map((row) => (row.id === id ? { ...row, id: nextId } : row)));
  if (getActiveDraftId() === id) setActiveDraftId(nextId);
  return nextId;
}

async function pushDraftNow(rawId) {
  pushTimers.delete(rawId);
  if (!canSync()) return;
  const id = ensureUuidId(rawId);
  const row = id ? readDraftList().find((d) => d.id === id) : null;
  if (!row?.snapshot || row.partial) return;
  const pushedAt = row.updatedAt;
  try {
    const res = await draftsApi.upsert(id, {
      kind: BOOKING_DRAFT_KIND,
      title: row.title || null,
      data: { snapshot: row.snapshot },
    });
    const saved = res?.data;
    const current = readDraftList();
    const idx = current.findIndex((d) => d.id === id);
    if (idx < 0) return;
    const stillSame = current[idx].updatedAt === pushedAt;
    current[idx] = {
      ...current[idx],
      shopId: current[idx].shopId || saved?.shop_id || currentDraftShopId(),
      syncedAt: toMs(saved?.updated_at) || Date.now(),
      dirty: stillSame ? false : current[idx].dirty,
      userName: saved?.user_name || saved?.user_email || current[idx].userName || null,
      createdBy: current[idx].createdBy || saved?.user_id || null,
    };
    writeDraftList(shrinkSyncedDrafts(current, { keepId: getActiveDraftId(), preview: bookingDraftPreviewSnapshot }));
    notifyChanged();
  } catch {
    /* stays dirty; the next pull or save retries */
  }
}

function schedulePush(id, delay = PUSH_DEBOUNCE_MS) {
  if (!id) return;
  clearTimeout(pushTimers.get(id));
  pushTimers.set(
    id,
    setTimeout(() => {
      void pushDraftNow(id);
    }, delay)
  );
}

async function flushPendingDeletes() {
  const ids = readPendingDeletes();
  if (!ids.length || !canSync()) return;
  try {
    await draftsApi.bulkDelete({ ids, kind: BOOKING_DRAFT_KIND });
    const left = readPendingDeletes().filter((id) => !ids.includes(id));
    writePendingDeletes(left);
  } catch {
    /* retried on the next pull */
  }
}

function queueDelete(id) {
  if (!id) return;
  clearTimeout(pushTimers.get(id));
  pushTimers.delete(id);
  writePendingDeletes([...readPendingDeletes(), id]);
  void flushPendingDeletes();
}

/** Fetch the shop's booking drafts and merge them into this device's list. */
export function pullBookingDrafts({ force = false } = {}) {
  if (!canSync()) return Promise.resolve(false);
  if (pullInFlight) return pullInFlight;
  if (!force && Date.now() - lastPullAt < PULL_MIN_GAP_MS) return Promise.resolve(false);
  const shopId = currentDraftShopId();
  pullInFlight = (async () => {
    try {
      await flushPendingDeletes();
      const res = await draftsApi.list({ kind: BOOKING_DRAFT_KIND, light: 1 });
      if (currentDraftShopId() !== shopId) return false;
      lastPullAt = Date.now();
      const { rows, toPush } = mergeServerDrafts(readDraftList(), res?.data || [], {
        shopId,
        pendingDeletes: readPendingDeletes(),
      });
      const active = getActiveDraftId();
      writeDraftList(shrinkSyncedDrafts(rows, { keepId: active, preview: bookingDraftPreviewSnapshot }));
      if (active && !rows.some((row) => row.id === active)) setActiveDraftId(null);
      toPush.forEach((id) => schedulePush(id, 0));
      notifyChanged();
      return true;
    } catch {
      return false;
    } finally {
      pullInFlight = null;
    }
  })();
  return pullInFlight;
}

/**
 * Full snapshot of a draft, fetched from the server when this device only keeps its preview.
 * @returns {Promise<object|null>} null when the draft is gone or the server cannot be reached
 */
export async function loadFullBookingDraft(id) {
  const row = readDraftList().find((d) => d.id === id);
  if (row?.snapshot && !row.partial) return row.snapshot;
  if (!canSync()) return null;
  try {
    const res = await draftsApi.get(id);
    const snapshot = res?.data?.data?.snapshot;
    if (!snapshot || typeof snapshot !== 'object') return null;
    const current = readDraftList();
    const idx = current.findIndex((d) => d.id === id);
    if (idx >= 0 && current[idx].partial) {
      current[idx] = {
        ...current[idx],
        snapshot,
        partial: false,
        syncedAt: toMs(res.data.updated_at) || current[idx].syncedAt,
      };
      writeDraftList(current);
    }
    return snapshot;
  } catch {
    return null;
  }
}

/**
 * Wire local booking drafts to the server. Call once at app start.
 * @param {{ getShopId: () => string|null, getUserId: () => string|null, isSignedIn: () => boolean }} deps
 */
export function initBookingDraftSync({ getShopId, getUserId, isSignedIn }) {
  setBookingDraftShopResolver(getShopId);
  setBookingDraftUserResolver(getUserId);
  canSync = () => Boolean(isSignedIn() && getShopId());
  setBookingDraftSyncHooks({
    onUpsert: (id) => schedulePush(id),
    onRemove: (id) => queueDelete(id),
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => void pullBookingDrafts({ force: true }));
    window.addEventListener('focus', () => void pullBookingDrafts());
  }
}
