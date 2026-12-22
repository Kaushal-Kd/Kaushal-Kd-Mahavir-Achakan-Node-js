const PENDING_KEY = 'wrs.accessory_favorites_pending_v1';

/** Id used to match a picker row (catalog row or booking accessory line) to a favourite. */
export function accessoryFavoriteKey(row) {
  return String(row?.accessory_id ?? row?.id ?? '').trim();
}

/**
 * Starred rows first, everything else keeps its existing order (stable).
 * Returns the same array when nothing is starred so memoised lists don't re-render.
 * @param {object[]} rows
 * @param {Set<string>} favoriteIds
 */
export function sortFavoritesFirst(rows, favoriteIds) {
  const list = Array.isArray(rows) ? rows : [];
  if (!favoriteIds || favoriteIds.size === 0 || list.length < 2) return list;
  const starred = [];
  const rest = [];
  for (const row of list) {
    if (favoriteIds.has(accessoryFavoriteKey(row))) starred.push(row);
    else rest.push(row);
  }
  if (starred.length === 0 || rest.length === 0) return list;
  return [...starred, ...rest];
}

/** @returns {{shopId: string, id: string, favorite: boolean}[]} */
export function readPendingFavorites(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(PENDING_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((p) => p?.shopId && p?.id) : [];
  } catch {
    return [];
  }
}

function writePendingFavorites(list, storage = globalThis.localStorage) {
  try {
    if (!list.length) storage?.removeItem(PENDING_KEY);
    else storage?.setItem(PENDING_KEY, JSON.stringify(list));
  } catch {
    /* storage full: the change is still sent while online */
  }
}

/** Remember a star change until the server confirms it (offline or flaky network). */
export function queuePendingFavorite(entry, storage = globalThis.localStorage) {
  const rest = readPendingFavorites(storage).filter(
    (p) => !(p.shopId === entry.shopId && p.id === entry.id)
  );
  writePendingFavorites([...rest, { ...entry, favorite: !!entry.favorite }], storage);
}

export function clearPendingFavorite({ shopId, id, favorite }, storage = globalThis.localStorage) {
  const list = readPendingFavorites(storage);
  const next = list.filter(
    (p) => !(p.shopId === shopId && p.id === id && p.favorite === !!favorite)
  );
  if (next.length !== list.length) writePendingFavorites(next, storage);
}

/** Server ids with this shop's not-yet-confirmed changes applied on top. */
export function applyPendingFavorites(serverIds, shopId, pending) {
  const set = new Set((serverIds || []).map((id) => String(id)));
  for (const p of pending || []) {
    if (p.shopId !== shopId) continue;
    if (p.favorite) set.add(p.id);
    else set.delete(p.id);
  }
  return set;
}
