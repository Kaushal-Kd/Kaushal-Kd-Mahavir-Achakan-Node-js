import {
  normalizeAccessoryStageFlagsFromParsed,
  normalizeProductStageFlagsFromParsed,
  parseStageFlagsJson,
} from '@wrs/shared';

function isRentChecklistLine(row) {
  return String(row?.type || 'rent').toLowerCase() !== 'sell';
}

const itemFlagsOf = (r) => normalizeProductStageFlagsFromParsed(parseStageFlagsJson(r.stage_flags));
const accessoryFlagsOf = (r) =>
  normalizeAccessoryStageFlagsFromParsed(parseStageFlagsJson(r.stage_flags));

/**
 * Order status from line checklist flags.
 * @param {Array<{ stage_flags: unknown, type?: string }>} items
 * @param {Array<{ stage_flags: unknown, type?: string }>} accessories
 * @param {{ hasProductIssue?: boolean }} [opts]
 * @returns {string|undefined} undefined when the order has no lines
 */
export function rollupOrderStatus(items, accessories, { hasProductIssue = false } = {}) {
  if (items.length + accessories.length === 0) return undefined;

  const rentItemFlags = items.filter(isRentChecklistLine).map(itemFlagsOf);
  const rentAccessoryFlags = accessories.filter(isRentChecklistLine).map(accessoryFlagsOf);

  // Sell lines have no checklist stages in the UI, so nobody can tick them: they must not
  // gate the rollup when the order has rent lines. Sell-only orders keep using every line.
  const hasRent = rentItemFlags.length + rentAccessoryFlags.length > 0;
  const itemFlags = hasRent ? rentItemFlags : items.map(itemFlagsOf);
  const all = hasRent
    ? [...rentItemFlags, ...rentAccessoryFlags]
    : [...itemFlags, ...accessories.map(accessoryFlagsOf)];

  // Missing/damaged product blocks Returned. Order becomes Returned when all rent products are
  // received (accessories may still be pending). Accessory-only orders use all rent accessories.
  const allProductsReceived =
    !hasProductIssue && rentItemFlags.length > 0 && rentItemFlags.every((f) => f.received);
  const allAccessoriesReceived =
    !hasProductIssue &&
    rentItemFlags.length === 0 &&
    rentAccessoryFlags.length > 0 &&
    rentAccessoryFlags.every((f) => f.received);

  if (allProductsReceived || allAccessoriesReceived) return 'returned';
  if (all.every((f) => f.delivered)) return 'delivered';
  if (all.every((f) => f.prepared)) return 'ready_for_delivery';
  if (itemFlags.length > 0 && itemFlags.every((f) => f.item_to_collect)) return 'item_to_collect';

  const incomplete = all.filter((f) => !f.delivered);
  const incompleteItemFlags = itemFlags.filter((f) => !f.delivered);
  if (incomplete.every((f) => f.prepared)) return 'ready_for_delivery';
  if (incompleteItemFlags.length > 0 && incompleteItemFlags.every((f) => f.item_to_collect)) {
    return 'item_to_collect';
  }
  if (incomplete.some((f) => f.prepared)) return 'in_preparation';
  return 'booked';
}
