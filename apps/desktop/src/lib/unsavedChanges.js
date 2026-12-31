import { getSyncQueueEntityLabel } from './syncQueueEntityLabel.js';

const nameOf = (entry) =>
  [getSyncQueueEntityLabel(entry.entity), entry.orderNumber].filter(Boolean).join(' ');

/**
 * What to tell the user about changes that are not on the server, or null when there are none.
 * Offline changes that are simply waiting for the internet are covered by the offline banner.
 */
export function unsavedChangesSummary(state) {
  const entries = state?.entries || [];
  const failed = entries.filter((entry) => entry.status === 'failed');
  if (failed.length) {
    const more = entries.length - 1;
    return {
      failed: true,
      title: `Not saved: ${nameOf(failed[0])}.`,
      detail: [failed[0].error, more > 0 ? `(${more} more waiting)` : ''].filter(Boolean).join(' '),
    };
  }
  const stuck = entries.filter((entry) => Number(entry.retryCount || 0) > 0);
  if (!state?.online || !stuck.length) return null;
  return {
    failed: false,
    title: `Not saved yet: ${nameOf(stuck[0])}.`,
    detail: `The server could not be reached. Trying again on its own${
      entries.length > 1 ? ` (${entries.length} changes waiting)` : ''
    }.`,
  };
}

/** Names of the products in a saved booking edit, so an old copy can be recognised. */
export function queuedEditProducts(entry) {
  if (entry?.entity !== 'order_edit') return [];
  return (entry.payload?.items || [])
    .filter((item) => item.item_type !== 'accessory')
    .map((item) => item.name_snapshot || item.code_snapshot)
    .filter(Boolean);
}
