/** Most references one booking can carry. */
export const MAX_ORDER_REFERENCES = 10;

/**
 * @typedef {{ name: string, number: string }} OrderReference
 */

/**
 * Clean a reference list: trims, drops empty rows, caps the count.
 * @param {unknown} list
 * @returns {OrderReference[]}
 */
export function normalizeOrderReferences(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const row of list) {
    const name = String(row?.name ?? '').trim();
    const number = String(row?.number ?? '').trim();
    if (!name && !number) continue;
    out.push({ name, number });
    if (out.length >= MAX_ORDER_REFERENCES) break;
  }
  return out;
}

/**
 * One-line text for lists, prints and search: "PAVAN (98250 11111), RAVI".
 * Stored in `orders.reference_name` (200 chars) so every existing screen shows it.
 * @param {OrderReference[]} list
 * @returns {string}
 */
export function summarizeOrderReferences(list) {
  return normalizeOrderReferences(list)
    .map((r) => (r.name && r.number ? `${r.name} (${r.number})` : r.name || r.number))
    .join(', ')
    .slice(0, 200);
}

/**
 * References of a saved order. Older bookings only have `reference_name`.
 * @param {{ reference_details?: unknown, reference_name?: string|null }} order
 * @returns {OrderReference[]}
 */
export function orderReferencesFromRow(order) {
  let raw = order?.reference_details;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  const list = normalizeOrderReferences(raw);
  if (list.length) return list;
  const legacy = String(order?.reference_name ?? '').trim();
  return legacy ? [{ name: legacy, number: '' }] : [];
}
