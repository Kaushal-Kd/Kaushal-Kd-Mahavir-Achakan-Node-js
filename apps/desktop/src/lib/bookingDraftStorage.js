import { bookingDraftPreviewSnapshot } from '@wrs/shared';

const LIST_KEY = 'wrs.booking_drafts_v1';
const ACTIVE_KEY = 'wrs.booking_active_draft_id';
export const SNAPSHOT_VERSION = 1;
export const MAX_BOOKING_DRAFTS = 25;
const MAX_DATA_URL_CHARS = 4096;

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isQuotaError(err) {
  return (
    err?.name === 'QuotaExceededError' ||
    err?.code === 22 ||
    err?.code === 1014 ||
    String(err?.message || '').toLowerCase().includes('quota')
  );
}

function isBinaryLike(val) {
  if (val == null || typeof val !== 'object') return false;
  if (typeof File !== 'undefined' && val instanceof File) return true;
  if (typeof Blob !== 'undefined' && val instanceof Blob) return true;
  return false;
}

/**
 * JSON-clone a draft value, dropping files/circulars/huge data URLs so localStorage
 * writes do not throw and wipe a previously complete snapshot.
 * @param {unknown} value
 * @returns {unknown}
 */
export function compactDraftValue(value) {
  try {
    return JSON.parse(
      JSON.stringify(value, (key, val) => {
        if (typeof val === 'function') return undefined;
        if (isBinaryLike(val)) return null;
        if (key === 'photos' || key === 'photo_files' || key === '__raw') return undefined;
        if (typeof val === 'string' && val.startsWith('data:') && val.length > MAX_DATA_URL_CHARS) {
          return '';
        }
        return val;
      })
    );
  } catch {
    return null;
  }
}

export function compactBookingDraftSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const compact = compactDraftValue(snapshot);
  if (!compact || typeof compact !== 'object') return null;
  if (!Array.isArray(compact.lines)) compact.lines = [];
  return { ...compact, v: SNAPSHOT_VERSION };
}

let syncHooks = {};
let resolveShopId = () => null;
let resolveUserId = () => null;

/** Server sync registers here so local saves/deletes are pushed without a circular import. */
export function setBookingDraftSyncHooks(hooks) {
  syncHooks = hooks || {};
}

export function setBookingDraftShopResolver(fn) {
  resolveShopId = typeof fn === 'function' ? fn : () => null;
}

export function setBookingDraftUserResolver(fn) {
  resolveUserId = typeof fn === 'function' ? fn : () => null;
}

/** Same-customer/same-title merging must never touch a draft another user started. */
function isOwnDraft(row) {
  let userId = null;
  try {
    userId = resolveUserId() || null;
  } catch {
    userId = null;
  }
  return !row?.createdBy || !userId || row.createdBy === userId;
}

export function currentDraftShopId() {
  try {
    return resolveShopId() || null;
  } catch {
    return null;
  }
}

function readAllDraftRows() {
  if (typeof localStorage === 'undefined') return [];
  const parsed = safeParse(localStorage.getItem(LIST_KEY));
  return Array.isArray(parsed) ? parsed : [];
}

function belongsToShop(row, shopId) {
  return !shopId || !row?.shopId || row.shopId === shopId;
}

/** Drafts of the selected shop (rows saved before shop tagging count for every shop). */
export function readDraftList() {
  const shopId = currentDraftShopId();
  return readAllDraftRows().filter((row) => belongsToShop(row, shopId));
}

/** Replace the selected shop's drafts; other shops' drafts on this device are kept. */
export function writeDraftList(list) {
  if (typeof localStorage === 'undefined') return false;
  const shopId = currentDraftShopId();
  const scoped = Array.isArray(list) ? list : [];
  const keepIds = new Set(scoped.map((row) => row?.id));
  const others = readAllDraftRows().filter(
    (row) => !belongsToShop(row, shopId) && !keepIds.has(row?.id)
  );
  const rows = [...scoped, ...others];
  const persist = (next) => {
    localStorage.setItem(LIST_KEY, JSON.stringify(next));
  };
  try {
    persist(rows);
    return true;
  } catch (err) {
    if (!isQuotaError(err)) return false;
    // Saved drafts are on the server; keep only their preview here and never drop a row.
    const activeId = getActiveDraftId();
    const compacted = rows.map((row) => {
      if (!row?.snapshot || row.partial) return row;
      if (!row.dirty && row.syncedAt && row.id !== activeId) {
        const preview = bookingDraftPreviewSnapshot(row.snapshot);
        if (preview) return { ...row, snapshot: preview, partial: true };
      }
      return { ...row, snapshot: compactBookingDraftSnapshot(row.snapshot) || row.snapshot };
    });
    try {
      persist(compacted);
      return true;
    } catch {
      return false;
    }
  }
}

export function getActiveDraftId() {
  if (typeof localStorage === 'undefined') return null;
  const id = String(localStorage.getItem(ACTIVE_KEY) || '').trim();
  return id || null;
}

export function setActiveDraftId(id) {
  if (typeof localStorage === 'undefined') return;
  if (!id) {
    localStorage.removeItem(ACTIVE_KEY);
    return;
  }
  localStorage.setItem(ACTIVE_KEY, String(id));
}

export function pruneDraftList(list) {
  const sorted = [...list].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  return sorted.slice(0, MAX_BOOKING_DRAFTS);
}

export function normalizeDraftIdentityKey(title) {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isGenericDraftTitle(title) {
  const t = normalizeDraftIdentityKey(title);
  return !t || t === 'untitled' || t === 'untitled draft' || t === 'untitled booking';
}

/**
 * Reuse an existing row so Continue → save → refresh cannot spawn a same-name clone.
 * Prefer the given id when it already exists, then same customer id, then same title.
 */
export function resolveReusableBookingDraftId({ id, snapshot, title } = {}) {
  const list = readDraftList();
  const sid = String(id || '').trim();
  if (sid && list.some((d) => d.id === sid)) return sid;

  const customerId = String(snapshot?.customer?.id || '').trim();
  if (customerId) {
    const match = list.find(
      (d) => isOwnDraft(d) && String(d.snapshot?.customer?.id || '').trim() === customerId
    );
    if (match?.id) return match.id;
  }

  const label = normalizeDraftIdentityKey(title || draftLabelFromSnapshot(snapshot));
  if (!isGenericDraftTitle(label)) {
    const match = list.find((d) => isOwnDraft(d) && normalizeDraftIdentityKey(d.title) === label);
    if (match?.id) return match.id;
  }
  return sid || null;
}

function isOverlappingBookingDraft(row, { keepId, customerId, identity }) {
  if (!row?.id || row.id === keepId || !isOwnDraft(row)) return false;
  if (customerId && String(row.snapshot?.customer?.id || '').trim() === customerId) return true;
  if (!isGenericDraftTitle(identity) && normalizeDraftIdentityKey(row.title) === identity) {
    return true;
  }
  return false;
}

export function upsertBookingDraft({ id, title, snapshot }) {
  const now = Date.now();
  const compactSnap = compactBookingDraftSnapshot(snapshot);
  if (!compactSnap) return null;
  const label = String(title || draftLabelFromSnapshot(compactSnap) || 'Untitled draft').slice(
    0,
    120
  );
  const resolvedId = resolveReusableBookingDraftId({
    id,
    snapshot: compactSnap,
    title: label,
  }) || String(id || '').trim();
  if (!resolvedId) return null;

  const customerId = String(compactSnap?.customer?.id || '').trim();
  const identity = normalizeDraftIdentityKey(label);
  const before = readDraftList();
  const list = before.filter((d) => {
    if (d.id === resolvedId) return true;
    if (id && d.id === id && id !== resolvedId) return false;
    return !isOverlappingBookingDraft(d, { keepId: resolvedId, customerId, identity });
  });

  const idx = list.findIndex((d) => d.id === resolvedId);
  const row = {
    id: resolvedId,
    title: label,
    updatedAt: now,
    snapshot: compactSnap,
    shopId: currentDraftShopId() || (idx >= 0 ? list[idx].shopId : null) || null,
    dirty: true,
    partial: false,
  };
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...row };
  } else {
    list.unshift(row);
  }
  const ok = writeDraftList(list);
  if (!ok) return null;
  const keptIds = new Set(list.map((d) => d.id));
  for (const d of before) {
    if (!keptIds.has(d.id)) syncHooks.onRemove?.(d.id);
  }
  syncHooks.onUpsert?.(resolvedId);
  return row;
}

export function removeBookingDraft(id) {
  const sid = String(id || '').trim();
  if (!sid) return;
  const list = readDraftList().filter((d) => d.id !== sid);
  writeDraftList(list);
  if (getActiveDraftId() === sid) {
    setActiveDraftId(null);
  }
  syncHooks.onRemove?.(sid);
}

export function draftLabelFromSnapshot(snapshot) {
  const c = snapshot?.customer;
  const name = String(c?.name || '').trim();
  if (name) return name;
  const lines = snapshot?.lines || [];
  if (lines.length > 0) {
    const first = String(lines[0]?.name_snapshot || '').trim();
    if (first) return `${first}${lines.length > 1 ? ` +${lines.length - 1}` : ''}`;
  }
  return 'Untitled booking';
}

function snapStr(snapshot, ...keys) {
  for (const key of keys) {
    const v = String(snapshot[key] ?? '').trim();
    if (v) return v;
  }
  return '';
}

/** True when the snapshot has nothing worth persisting (auto-save skips / removes draft). */
export function isSnapshotTriviallyEmpty(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return true;
  if (snapshot.customer && String(snapshot.customer.id || '').trim()) return false;

  const lines = Array.isArray(snapshot.lines) ? snapshot.lines : [];
  if (lines.length > 0) return false;

  if (snapStr(snapshot, 'customerQuery')) return false;
  if (snapStr(snapshot, 'customerNotes', 'customer_notes')) return false;
  if (snapStr(snapshot, 'referenceName', 'reference_name')) return false;
  if (
    Array.isArray(snapshot.references) &&
    snapshot.references.some((r) => String(r?.name || r?.number || '').trim())
  ) {
    return false;
  }
  if (snapStr(snapshot, 'contactNo1', 'contact_no1')) return false;
  if (snapStr(snapshot, 'contactNo2', 'contact_no2')) return false;
  if (snapStr(snapshot, 'contact2Name', 'contact2_name')) return false;
  if (snapStr(snapshot, 'whatsappManual', 'whatsapp_manual')) return false;
  if (snapStr(snapshot, 'address')) return false;
  if (snapStr(snapshot, 'advanceAccountId', 'advance_account_id')) return false;
  if (snapStr(snapshot, 'securityAccountId', 'security_account_id')) return false;
  if (snapStr(snapshot, 'nextBookingGapDaysInput', 'next_booking_gap_days')) return false;
  if (snapStr(snapshot, 'previousBookingGapDaysInput', 'previous_booking_gap_days')) return false;

  if (Number(snapshot.advanceAmount ?? snapshot.advance_amount ?? 0) > 0) return false;
  if (Number(snapshot.deposit ?? 0) > 0) return false;
  if (Number(snapshot.bookingDiscountValue ?? snapshot.booking_discount_value ?? 0) > 0) return false;
  if (snapshot.paidSecurityAmt || snapshot.paid_security_amt) return false;

  const mad = snapshot.manualAccessoryDraft || snapshot.manual_accessory_draft;
  if (mad && typeof mad === 'object' && Object.keys(mad).length > 0) return false;

  const quickIds = snapshot.quickBillDraftIds || snapshot.quick_bill_draft_ids;
  if (Array.isArray(quickIds) && quickIds.length > 0) return false;

  return true;
}

const DRAFT_SNAPSHOT_SEARCH_KEYS = [
  'customerQuery',
  'contactNo1',
  'contact_no1',
  'contactNo2',
  'contact_no2',
  'contact2Name',
  'contact2_name',
  'whatsappManual',
  'address',
  'billBookNo',
  'bill_book_no',
];
const DRAFT_CUSTOMER_SEARCH_KEYS = ['name', 'phone', 'phone2', 'mobile', 'contact_no1', 'contact_no2'];
const DRAFT_LINE_SEARCH_KEYS = ['name_snapshot', 'code_snapshot', 'product_code', 'code', 'name'];

/** Lower-cased text a draft can be found by: title, who started it, customer, phones, items. */
export function draftSearchText(row) {
  const parts = [row?.title, row?.userName];
  const snap = row?.snapshot && typeof row.snapshot === 'object' ? row.snapshot : {};
  for (const key of DRAFT_SNAPSHOT_SEARCH_KEYS) parts.push(snap[key]);
  const customer = snap.customer && typeof snap.customer === 'object' ? snap.customer : {};
  for (const key of DRAFT_CUSTOMER_SEARCH_KEYS) parts.push(customer[key]);
  for (const line of Array.isArray(snap.lines) ? snap.lines : []) {
    for (const key of DRAFT_LINE_SEARCH_KEYS) parts.push(line?.[key]);
  }
  return parts
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .map((v) => String(v).toLowerCase())
    .join(' ');
}

/** Drafts matching every word of `query` (case-insensitive); all rows when the query is blank. */
export function filterDraftsBySearch(rows, query) {
  const words = String(query || '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const text = draftSearchText(row);
    return words.every((w) => text.includes(w));
  });
}
