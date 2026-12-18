export function toMs(value) {
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Merge the shop's server drafts into this device's drafts.
 * - Local edits not yet pushed (dirty / never synced) win and are queued for push.
 * - A synced local draft missing on the server was deleted elsewhere (or booked) and is dropped.
 * @returns {{ rows: object[], toPush: string[] }}
 */
export function mergeServerDrafts(localRows, serverRows, { shopId = null, pendingDeletes = [] } = {}) {
  const deleted = new Set(pendingDeletes);
  const localById = new Map((localRows || []).map((row) => [row.id, row]));
  const serverIds = new Set();
  const rows = [];
  const toPush = [];

  for (const s of serverRows || []) {
    if (!s?.id || deleted.has(s.id)) continue;
    serverIds.add(s.id);
    const serverAt = toMs(s.updated_at);
    const local = localById.get(s.id);
    const meta = { userName: s.user_name || s.user_email || null, createdBy: s.user_id || null };
    if (local && (local.dirty || Number(local.syncedAt || 0) >= serverAt)) {
      rows.push({ ...local, ...meta });
      if (local.dirty) toPush.push(local.id);
      continue;
    }
    const snapshot = s.data?.snapshot;
    if (!snapshot || typeof snapshot !== 'object') continue;
    rows.push({
      id: s.id,
      title: s.title || 'Untitled draft',
      updatedAt: serverAt || Date.now(),
      snapshot,
      partial: Boolean(s.partial),
      shopId: s.shop_id || shopId,
      dirty: false,
      syncedAt: serverAt,
      ...meta,
    });
  }

  for (const local of localRows || []) {
    if (serverIds.has(local.id) || deleted.has(local.id)) continue;
    if (local.syncedAt && !local.dirty) continue;
    if (local.partial) continue;
    rows.push(local);
    toPush.push(local.id);
  }
  return { rows, toPush };
}

/**
 * Swap the full snapshot of saved drafts for a small preview so this device can list
 * every draft of the shop without filling browser storage. Drafts with unsaved edits
 * and the one open in the form keep their full snapshot.
 */
export function shrinkSyncedDrafts(rows, { keepId = null, preview } = {}) {
  return (rows || []).map((row) => {
    if (!row || row.partial || row.dirty || !row.syncedAt || row.id === keepId) return row;
    const snapshot = preview(row.snapshot);
    return snapshot ? { ...row, snapshot, partial: true } : row;
  });
}
