/**
 * Whether a popup is still waiting for data fetched after it opened.
 * Cached data from an earlier open can be out of date (another screen changed the
 * order), so it stays hidden while this open's fetch runs. A paused fetch (offline)
 * or a failed one falls back to the cache instead of loading forever.
 * @param {{ dataUpdatedAt?: number, fetchStatus?: string }} query
 * @param {number} openedAt ms timestamp the popup opened
 * @returns {boolean}
 */
export function isAwaitingFreshData(query, openedAt) {
  if (!query || query.fetchStatus !== 'fetching') return false;
  return !(Number(query.dataUpdatedAt) >= openedAt);
}
