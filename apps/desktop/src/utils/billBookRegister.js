import { formatDate, naturalSortKey, parseOrderTimeTo24 } from '@wrs/shared';
import { jsPDF } from 'jspdf';

import { addPdfPageNumbers } from './tablePdf.js';
import { pdfSafeText } from './pdfSafeText.js';

/** @typedef {{ id: string, bill_book_no: string, booking_date: string, pickup_date: string, delivery_time?: string, status?: string, customer_name?: string }} BillBookRow */

const byNumber = (a, b) => {
  const ka = naturalSortKey(a.bill_book_no);
  const kb = naturalSortKey(b.bill_book_no);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
};

const deliveryKey = (row) =>
  `${row.pickup_date || ''} ${parseOrderTimeTo24(row.delivery_time) || '99:99'}`;

const byDelivery = (a, b) => {
  const ka = deliveryKey(a);
  const kb = deliveryKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : byNumber(a, b);
};

/**
 * Bill-book numbers grouped the way the shop's register is kept: one line per date.
 * @param {BillBookRow[]} rows
 * @param {{ groupBy?: 'pickup_date'|'booking_date'|'none', order?: 'number'|'delivery' }} [opts]
 * @returns {Array<{ key: string, label: string, numbers: string[] }>}
 */
export function groupBillBookNumbers(rows, opts = {}) {
  const groupBy = opts.groupBy || 'pickup_date';
  const sorted = [...(rows || [])].sort(opts.order === 'delivery' ? byDelivery : byNumber);
  if (groupBy === 'none') {
    return sorted.length
      ? [{ key: 'all', label: 'All dates', numbers: sorted.map((r) => r.bill_book_no) }]
      : [];
  }
  const groups = new Map();
  for (const row of sorted) {
    const key = String(row[groupBy] || '').slice(0, 10);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row.bill_book_no);
  }
  return [...groups.keys()]
    .sort()
    .map((key) => ({ key, label: key ? formatDate(key) : 'No date', numbers: groups.get(key) }));
}

/**
 * One-page-per-as-needed PDF: a bold date heading and the comma-separated
 * numbers for that date underneath, like the paper register.
 * @param {Array<{ label: string, numbers: string[] }>} groups
 * @param {{ title?: string, subtitle?: string }} [opts]
 */
export function buildBillBookRegisterPdf(groups, opts = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 12;
  const pageW = doc.internal.pageSize.getWidth();
  const bottom = doc.internal.pageSize.getHeight() - 16;
  const width = pageW - margin * 2;
  let y = margin + 2;

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(pdfSafeText(opts.title || 'Bill book numbers'), margin, y);
  y += 6;
  if (opts.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(pdfSafeText(opts.subtitle), margin, y);
    y += 6;
  }

  for (const group of groups || []) {
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(group.numbers.join(', '), width);
    if (y + 12 > bottom) {
      doc.addPage();
      y = margin + 2;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafeText(`${group.label}  (${group.numbers.length})`), margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    for (const line of lines) {
      if (y > bottom) {
        doc.addPage();
        y = margin + 2;
      }
      doc.text(line, margin, y);
      y += 5;
    }
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 1.5, pageW - margin, y - 1.5);
    y += 4;
  }
  addPdfPageNumbers(doc);
  return doc;
}
