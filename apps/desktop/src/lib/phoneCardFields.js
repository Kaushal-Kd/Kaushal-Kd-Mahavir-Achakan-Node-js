const IMAGE_KEYS = ['main_image', 'product_image', 'image', 'image_url', 'photo', 'photo_url'];
const STATUS_KEYS = [
  'status',
  'order_status',
  'collect_status',
  'current_status',
  'item_status',
  'display_status',
  'stage',
];
const SKIPPED_KEYS = ['select', 'actions', 'action'];
/** Best first: what a row is called, then the numbers people look it up by. */
const ITEM_TITLE_KEYS = ['product_name', 'item_name', 'accessory_name'];
const PERSON_TITLE_KEYS = [
  'customer_name',
  'pickup_name',
  'customer',
  'name',
  'vendor_name',
  'vendor',
  'party_name',
  'account_name',
  'shop_name',
];
const SUBTITLE_KEYS = [
  'product_code',
  'code',
  'order_number',
  'bill_no',
  'sale_number',
  'purchase_number',
  'voucher_no',
  'voucher_number',
  'credit_note_number',
  'job_no',
  'jobNo',
  'entry_number',
  'bill_book_no',
];

/** Shown before the other details: who, when, and what is still to be paid. */
const FIRST_DETAIL_KEYS = [
  'customer_name',
  'delivery_datetime',
  'pickup_date',
  'return_datetime',
  'return_date',
  'balance',
  'customer_phone',
  'pickup_number',
  'phone1',
  'sales_person_name',
];

/** True when a cell shows nothing worth a line: empty, a dash, or a wrapper around one. */
export function isBlankCell(node) {
  if (node == null || node === false || node === true) return true;
  if (typeof node === 'number') return false;
  if (typeof node === 'string') return ['', '—', '-', '–'].includes(node.trim());
  if (Array.isArray(node)) return node.every(isBlankCell);
  const children = node.props?.children;
  return typeof node.type === 'string' && children !== undefined ? isBlankCell(children) : false;
}

/**
 * Sorts a table's columns into the parts of a phone card. Uses the columns the user has ticked,
 * in their order, so the card always follows the "Columns" picker.
 * @param {Array<{ key: string, render?: Function }>} columns
 */
export function phoneCardParts(columns) {
  const cells = (columns || []).filter(
    (c) => c?.key && typeof c.key === 'string' && !SKIPPED_KEYS.includes(c.key)
  );
  const byKeys = (keys) => keys.map((key) => cells.find((c) => c.key === key)).find(Boolean);
  const image = byKeys(IMAGE_KEYS) || null;
  const title = byKeys(ITEM_TITLE_KEYS) || byKeys(PERSON_TITLE_KEYS) || null;
  const statuses = cells.filter((c) => STATUS_KEYS.includes(c.key));
  const subtitles = cells.filter((c) => c !== title && SUBTITLE_KEYS.includes(c.key));
  const used = new Set([image, title, ...statuses, ...subtitles]);
  const rank = (c) => {
    const at = FIRST_DETAIL_KEYS.indexOf(c.key);
    return at < 0 ? FIRST_DETAIL_KEYS.length : at;
  };
  const details = cells.filter((c) => !used.has(c)).sort((a, b) => rank(a) - rank(b));
  return { image, title, statuses, subtitles, details };
}
