/** Fields the top-bar search can be limited to. */
export const GLOBAL_SEARCH_FIELDS = [
  { key: 'bill_no', label: 'Bill No.' },
  { key: 'product_code', label: 'Product Code' },
  { key: 'name', label: 'Name' },
  { key: 'mobile', label: 'Mobile No.' },
  { key: 'address', label: 'Address' },
  { key: 'bill_book_no', label: 'Bill Book No.' },
];

const FIELD_KEYS = GLOBAL_SEARCH_FIELDS.map((field) => field.key);

/**
 * @param {unknown} value comma-separated field keys or an array of them
 * @returns {string[]} chosen keys, or [] when the search covers every field
 */
export function parseGlobalSearchFields(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(',');
  const wanted = new Set(raw.map((key) => String(key).trim()));
  const chosen = FIELD_KEYS.filter((key) => wanted.has(key));
  return chosen.length === FIELD_KEYS.length ? [] : chosen;
}

/** Picking a field while all are on narrows to it; removing the last one goes back to all. */
export function toggleGlobalSearchField(selected, key) {
  const next = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
  return parseGlobalSearchFields(next);
}

export function globalSearchFieldsLabel(selected) {
  if (!selected.length) return 'All';
  if (selected.length > 1) return `${selected.length} fields`;
  return GLOBAL_SEARCH_FIELDS.find((field) => field.key === selected[0])?.label || 'All';
}
