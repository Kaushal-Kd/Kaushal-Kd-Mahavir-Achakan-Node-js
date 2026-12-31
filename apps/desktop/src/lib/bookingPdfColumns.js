import { formatDate, ORDER_STATUS_LABELS } from '@wrs/shared';

import { buildDeliveryPdfColumnsFromView } from './deliveryPdfColumns.js';

function linkedCustomOrderNumbers(row) {
  const linked = Array.isArray(row?.linked_custom_orders) ? row.linked_custom_orders : [];
  const numbers = linked.map((order) => order?.order_number).filter(Boolean);
  return numbers.join(', ') || row?.linked_custom_order_number || '—';
}

const BOOKING_ONLY_COLUMNS = {
  status: { width: 20, get: (r) => ORDER_STATUS_LABELS[r.status] || r.status || '—' },
  linked_custom_order_number: { width: 17, get: linkedCustomOrderNumbers },
};

/** PDF columns for what is ticked under "Columns" on the Bookings page, in the same order. */
export function buildBookingPdfColumnsFromView(visibleColumns) {
  // Bookings shows more columns than Delivery, so the item list gives up some of its width.
  return buildDeliveryPdfColumnsFromView(visibleColumns, BOOKING_ONLY_COLUMNS, {
    minDetailsWidth: 50,
    detailsShare: 0.2,
  });
}

const DATE_FIELD_LABELS = {
  booking_date: 'Booking date',
  pickup_date: 'Pickup',
  return_date: 'Return',
};

/** One line under the PDF title saying which bookings are in it. */
export function bookingPdfFilterText({
  dateField,
  dateFrom,
  dateTo,
  statusLabel,
  damageOnly,
  search,
  count,
}) {
  const dates = [dateFrom ? `from ${formatDate(dateFrom)}` : '', dateTo ? `to ${formatDate(dateTo)}` : '']
    .filter(Boolean)
    .join(' ');
  const term = String(search || '').trim();
  return [
    dates ? `${DATE_FIELD_LABELS[dateField] || 'Date'} ${dates}` : 'All dates',
    statusLabel || 'All statuses',
    damageOnly ? 'Damaged products' : '',
    term ? `Search: ${term}` : '',
    `${count} booking(s)`,
  ]
    .filter(Boolean)
    .join(' · ');
}
