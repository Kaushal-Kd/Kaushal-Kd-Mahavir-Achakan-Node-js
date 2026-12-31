import { earliestNextBookingPickupIsoFromAlerts, formatDate, formatOrderTime } from '@wrs/shared';

import { DELIVERY_PDF_EXPORT_COLUMNS, withoutProductNotes } from './crmListPdfExportColumns.js';
import { formatDeliveryProductNotesForPdf } from './deliveryProductNotes.js';
import { formatOrderBookingDateTime } from './listTimestampColumns.js';

const PDF_BY_KEY = new Map(DELIVERY_PDF_EXPORT_COLUMNS.map((col) => [col.key, col]));

/** On-screen Delivery column → the PDF column that prints it. */
const VIEW_TO_PDF_KEY = {
  order_number: 'order_number',
  bill_book_no: 'bill_book_no',
  customer_address: 'customer_address',
  pickup_name: 'customer_name',
  pickup_number: 'customer_phone',
  pickup_date: 'pickup_date',
  return_date: 'return_date',
  delivered_datetime: 'delivery_datetime',
  returned_datetime: 'return_datetime',
  rent_total: 'rent_total',
  paid_amount: 'paid_amount',
  balance: 'balance',
  security: 'security_reference',
  // Product/accessory counts on screen become the full item list on paper.
  product_qty: 'line_details',
  accessory_qty: 'line_details',
  product_name: 'line_details',
};

const text = (value) => {
  const s = String(value ?? '').trim();
  return s || '—';
};

/** View columns with no dedicated PDF layout print as plain text. */
const PLAIN_PDF_COLUMNS = {
  reference_name: { width: 18, get: (r) => text(r.reference_name) },
  customer_whatsapp: { width: 20, get: (r) => text(r.customer_whatsapp) },
  product_notes: { width: 34, get: (r) => text(formatDeliveryProductNotesForPdf(r)) },
  delivery_remark: { width: 22, get: (r) => text(r.delivery_remark) },
  delivery_time: { width: 14, get: (r) => text(formatOrderTime(r.delivery_time)) },
  return_time: { width: 14, get: (r) => text(formatOrderTime(r.return_time)) },
  booking_datetime: { width: 18, get: (r) => text(formatOrderBookingDateTime(r)) },
  product_code: { width: 16, get: (r) => text(r.product_code) },
  product_type: { width: 12, get: (r) => text(r.product_type) },
  nearest_next_booking: {
    width: 18,
    get: (r) => {
      const iso = earliestNextBookingPickupIsoFromAlerts(r.next_booking_alerts);
      return iso ? formatDate(iso) : '—';
    },
  },
};

/** Screen-only columns (controls, images) that have no meaning on paper. */
const SCREEN_ONLY = new Set(['status', 'actions', 'product_image']);

const LANDSCAPE_WIDTH_MM = 297 - 20;
const PORTRAIT_WIDTH_MM = 210 - 20;
const MIN_OTHER_WIDTH_MM = 11;
const MIN_DETAILS_SHARE = 0.38;

/**
 * Size PDF columns to the page: every other column keeps its readable width
 * (shrunk evenly only when there are too many), and "Product & accessories"
 * takes all the remaining room so it is always the widest column.
 * @param {object[]} columns
 * @param {number} pageWidthMm usable width between the margins
 * @param {{ minDetailsWidth?: number, detailsShare?: number }} [widths] room kept for the items
 * @returns {object[]}
 */
export function fitDeliveryPdfColumnWidths(
  columns,
  pageWidthMm,
  { minDetailsWidth = 62, detailsShare = MIN_DETAILS_SHARE } = {}
) {
  const details = columns.find((c) => c.key === 'line_details');
  const others = columns.filter((c) => c.key !== 'line_details');
  const otherTotal = others.reduce((sum, c) => sum + (Number(c.width) || 16), 0);
  if (!details) {
    const scale = otherTotal > pageWidthMm ? pageWidthMm / otherTotal : 1;
    return columns.map((c) => ({ ...c, width: (Number(c.width) || 16) * scale }));
  }
  const minDetails = Math.max(minDetailsWidth, pageWidthMm * detailsShare);
  const roomForOthers = Math.max(0, pageWidthMm - minDetails);
  const scale = otherTotal > roomForOthers ? roomForOthers / otherTotal : 1;
  const sized = new Map(
    others.map((c) => [c.key, Math.max(MIN_OTHER_WIDTH_MM, (Number(c.width) || 16) * scale)])
  );
  const usedByOthers = [...sized.values()].reduce((sum, w) => sum + w, 0);
  const detailsWidth = Math.max(
    Math.min(minDetails, pageWidthMm * 0.3),
    pageWidthMm - usedByOthers
  );
  return columns.map((c) =>
    c.key === 'line_details' ? { ...c, width: detailsWidth } : { ...c, width: sized.get(c.key) }
  );
}

/**
 * PDF columns for exactly what is ticked in the Delivery "Columns" picker, in the
 * same order.
 * @param {Array<{ key: string, header?: string }>} visibleColumns
 * @param {Record<string, { width: number, get: (row: object) => string }>} [extraColumns]
 *   plain-text columns only the calling list has
 * @param {{ minDetailsWidth?: number, detailsShare?: number }} [widths]
 * @returns {{ columns: object[], orientation: 'landscape'|'portrait' }}
 */
export function buildDeliveryPdfColumnsFromView(visibleColumns, extraColumns = {}, widths = {}) {
  const out = [];
  const used = new Set();
  const notesHaveColumn = (visibleColumns || []).some((col) => col?.key === 'product_notes');
  for (const col of visibleColumns || []) {
    if (!col?.key || (SCREEN_ONLY.has(col.key) && !extraColumns[col.key])) continue;
    const pdfKey = VIEW_TO_PDF_KEY[col.key];
    if (pdfKey) {
      if (used.has(pdfKey)) continue;
      used.add(pdfKey);
      const column = PDF_BY_KEY.get(pdfKey);
      out.push(
        pdfKey === 'line_details' && notesHaveColumn ? withoutProductNotes(column) : { ...column }
      );
      continue;
    }
    const plain = extraColumns[col.key] || PLAIN_PDF_COLUMNS[col.key];
    if (plain && !used.has(col.key)) {
      used.add(col.key);
      out.push({ key: col.key, header: col.header || col.columnPickerLabel || col.key, ...plain });
    }
  }
  const orientation = out.length > 4 ? 'landscape' : 'portrait';
  const pageWidth = orientation === 'landscape' ? LANDSCAPE_WIDTH_MM : PORTRAIT_WIDTH_MM;
  return { columns: fitDeliveryPdfColumnWidths(out, pageWidth, widths), orientation };
}
