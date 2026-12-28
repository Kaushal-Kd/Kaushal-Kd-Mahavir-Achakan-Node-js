import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import {
  drawPdfRichCell,
  pdfRichCharStyles,
  pdfRichPlainText,
} from './pdfRichText.js';
import { hasPdfUnsupportedText } from './pdfScriptText.js';
import { pdfSafeText } from './pdfSafeText.js';

export { pdfSafeText };

const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];
const PAGE_NUMBER_OFFSET_MM = 8;
const TABLE_BOTTOM_MARGIN_MM = 16;

/**
 * @param {Array<{ width?: number, fontSize?: number, richGet?: (row: object) => unknown }>} columns
 * @returns {Record<number, { cellWidth?: number, fontSize?: number, fontStyle?: string }>}
 */
function buildColumnStyles(columns) {
  /** @type {Record<number, { cellWidth?: number, fontSize?: number, fontStyle?: string }>} */
  const columnStyles = {};
  columns.forEach((c, i) => {
    const style = {};
    const w = Number(c.width);
    if (Number.isFinite(w) && w > 0) style.cellWidth = w;
    const fs = Number(c.fontSize);
    if (Number.isFinite(fs) && fs > 0) style.fontSize = fs;
    // Wrap rich cells as if all bold, so the mixed text drawn over them always fits.
    if (typeof c.richGet === 'function') style.fontStyle = 'bold';
    if (Object.keys(style).length) columnStyles[i] = style;
  });
  return columnStyles;
}

/**
 * @param {Array<{ key: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown }>} columns
 * @param {Set<number>} richColIndexes
 * @param {object} row
 * @param {number} colIndex
 * @returns {string}
 */
function cellBodyText(columns, richColIndexes, row, colIndex) {
  // autoTable wraps/splits this text; didDrawCell redraws the same lines in their real style.
  const richLines = cellRichLines(columns, richColIndexes, row, colIndex);
  if (richLines) return pdfRichPlainText(richLines);
  return pdfSafeText(cellRawValue(columns[colIndex], row) ?? '');
}

function cellRawValue(column, row) {
  return column.get ? column.get(row) : row[column.key];
}

/** Lines we draw ourselves: rich columns, and any cell with letters the PDF font lacks. */
function cellRichLines(columns, richColIndexes, row, colIndex) {
  const c = columns[colIndex];
  if (richColIndexes.has(colIndex)) {
    const richLines = c.richGet(row);
    if (Array.isArray(richLines) && richLines.length) return richLines;
  }
  const text = pdfSafeText(cellRawValue(c, row) ?? '');
  if (!hasPdfUnsupportedText(text)) return null;
  return text.split('\n').map((line) => ({ segments: [{ text: line }] }));
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {object[]} rows
 * @param {Set<number>} richColIndexes
 * @returns {string[][]}
 */
function buildTableBody(columns, rows, richColIndexes) {
  return (rows || []).map((row) =>
    columns.map((_, colIndex) => cellBodyText(columns, richColIndexes, row, colIndex))
  );
}

/**
 * @param {import('jspdf').jsPDF} doc
 * @param {object} params
 */
function strokePdfCell(doc, cell) {
  if (!cell) return;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.2);
  doc.rect(cell.x, cell.y, cell.width, cell.height, 'S');
}

/** Draws the cells autoTable cannot style, in place of autoTable's own text. */
function richCellHooks(doc, params) {
  const { columns, richColIndexes, rows, body } = params;
  // autoTable numbers the part of a row continued on the next page -1, but keeps its source array.
  const rowBySource = new Map(body.map((source, i) => [source, (rows || [])[i]]));
  // A tall row can continue on the next page; remember how far each cell got.
  const progress = new Map();
  const stateOf = (data) => {
    if (data.section !== 'body') return null;
    const row = rowBySource.get(data.row.raw);
    if (!row) return null;
    const colIndex = data.column.index;
    let states = progress.get(row);
    if (!states) progress.set(row, (states = new Map()));
    if (!states.has(colIndex)) {
      const richLines = cellRichLines(columns, richColIndexes, row, colIndex);
      states.set(
        colIndex,
        richLines ? { styles: pdfRichCharStyles(richLines), cursor: { pos: 0 } } : null
      );
    }
    return states.get(colIndex);
  };

  let heldText = null;
  return {
    willDrawCell: (data) => {
      heldText = null;
      if (!stateOf(data)) return;
      heldText = data.cell.text;
      data.cell.text = [];
    },
    didDrawCell: (data) => {
      const state = heldText ? stateOf(data) : null;
      if (state) {
        data.cell.text = heldText;
        heldText = null;
        drawPdfRichCell(doc, data.cell, state.styles, state.cursor);
      }
      // White fills and empty cells drop autoTable grid lines — stroke every cell after draw.
      strokePdfCell(doc, data.cell);
    },
  };
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @returns {Set<number>}
 */
function richColumnIndexes(columns) {
  return new Set(
    columns.map((c, i) => (typeof c.richGet === 'function' ? i : -1)).filter((i) => i >= 0)
  );
}

function pdfOrientation(columns) {
  return columns.length > 7 ? 'landscape' : 'portrait';
}

/**
 * @param {import('jspdf').jsPDF} doc
 * @param {{ title?: string, subtitle?: string }} options
 * @param {number} margin
 * @returns {number}
 */
function drawPdfHeader(doc, options, margin) {
  let startY = margin;
  doc.setTextColor(...BLACK);
  if (options.title) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafeText(options.title), margin, startY);
    startY += 6;
  }
  if (options.subtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(pdfSafeText(options.subtitle), margin, startY);
    startY += 5;
  }
  return startY;
}

/**
 * Align last-page column totals to the visible table columns.
 * @param {Array<{ key: string }>} columns
 * @param {Record<string, string|number>|null|undefined} footerTotals
 * @returns {string[]|null}
 */
export function buildPdfFooterRow(columns, footerTotals) {
  if (!footerTotals || typeof footerTotals !== 'object') return null;
  const list = columns || [];
  const hasAny = list.some((c) => Object.prototype.hasOwnProperty.call(footerTotals, c.key));
  if (!hasAny) return null;
  let placedLabel = false;
  return list.map((c) => {
    if (Object.prototype.hasOwnProperty.call(footerTotals, c.key)) {
      return pdfSafeText(footerTotals[c.key] ?? '');
    }
    if (!placedLabel) {
      placedLabel = true;
      return 'Total';
    }
    return '';
  });
}

/**
 * @param {import('jspdf').jsPDF} doc
 */
export function addPdfPageNumbers(doc) {
  const pageCount = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...BLACK);
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.text(`Page ${i} of ${pageCount}`, pageW / 2, pageH - PAGE_NUMBER_OFFSET_MM, { align: 'center' });
  }
}

/**
 * Draw labeled grand totals after the table (adds a page if the last page is full).
 * @param {import('jspdf').jsPDF} doc
 * @param {Array<{ label?: string, value?: string|number }>|undefined} summaryLines
 * @param {number} margin
 */
export function drawPdfSummary(doc, summaryLines, margin = 10) {
  const lines = Array.isArray(summaryLines)
    ? summaryLines.filter((line) => line && (line.label || line.value != null))
    : [];
  if (!lines.length) return;

  const pageH = doc.internal.pageSize.getHeight();
  const pageW = doc.internal.pageSize.getWidth();
  const usableBottom = pageH - TABLE_BOTTOM_MARGIN_MM;
  let y = (doc.lastAutoTable?.finalY ?? margin) + 8;
  const blockHeight = 8 + lines.length * 6;
  if (y + blockHeight > usableBottom) {
    doc.addPage();
    y = margin;
  }

  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Totals', margin, y);
  y += 6;

  const valueX = pageW - margin;
  for (const line of lines) {
    const label = pdfSafeText(line.label || '');
    const value = pdfSafeText(line.value ?? '');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.text(value, valueX, y, { align: 'right' });
    y += 6;
  }
}

function finalizePdfDecorations(doc, options, margin) {
  drawPdfSummary(doc, options?.summary, margin);
  addPdfPageNumbers(doc);
}

function autoTableFootOptions(columns, options) {
  const footerRow = Array.isArray(options.footerRow)
    ? options.footerRow.map((cell) => pdfSafeText(cell ?? ''))
    : buildPdfFooterRow(columns, options.footerTotals);
  if (!footerRow) return {};
  return {
    foot: [footerRow],
    showFoot: 'lastPage',
    footStyles: {
      fillColor: WHITE,
      textColor: BLACK,
      fontStyle: 'bold',
      halign: 'left',
      lineWidth: 0.2,
      lineColor: BLACK,
    },
  };
}

/**
 * Draw a grid table onto an existing jsPDF document.
 * @param {import('jspdf').jsPDF} doc
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {object[]} rows
 * @param {{ startY?: number, margin?: number, rowPageBreak?: string, footerRow?: string[], footerTotals?: Record<string, string|number> }} [options]
 * @returns {number} Y position after the table
 */
export function appendTableToPdfDoc(doc, columns, rows, options = {}) {
  const margin = options.margin ?? 10;
  const startY = options.startY ?? 10;
  const list = rows || [];
  const richColIndexes = richColumnIndexes(columns);
  const columnStyles = buildColumnStyles(columns);
  const line = { lineWidth: 0.2, lineColor: BLACK };
  const body = buildTableBody(columns, list, richColIndexes);

  autoTable(doc, {
    startY,
    ...(options.rowPageBreak === 'avoid' ? { rowPageBreak: 'avoid' } : {}),
    head: [columns.map((c) => pdfSafeText(c.header || c.key))],
    body,
    theme: 'grid',
    margin: { left: margin, right: margin, bottom: TABLE_BOTTOM_MARGIN_MM },
    ...(Object.keys(columnStyles).length ? { columnStyles } : {}),
    ...autoTableFootOptions(columns, options),
    styles: {
      fontSize: 8,
      textColor: BLACK,
      fillColor: WHITE,
      cellPadding: 2,
      overflow: 'linebreak',
      valign: 'top',
      ...line,
    },
    headStyles: {
      fillColor: WHITE,
      textColor: BLACK,
      fontStyle: 'bold',
      halign: 'left',
      ...line,
    },
    bodyStyles: {
      fillColor: WHITE,
      textColor: BLACK,
      ...line,
    },
    alternateRowStyles: {},
    ...richCellHooks(doc, {
      columns,
      richColIndexes,
      rows: list,
      body,
    }),
  });

  return doc.lastAutoTable?.finalY ?? startY;
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {object[]} rows
 * @param {{ title?: string, subtitle?: string, summary?: Array<{ label?: string, value?: string|number }>, footerTotals?: Record<string, string|number>, footerRow?: string[] }} [options]
 * @returns {import('jspdf').jsPDF}
 */
export function buildTablePdfDoc(columns, rows, options = {}) {
  const doc = new jsPDF({
    orientation: options.orientation || pdfOrientation(columns),
    unit: 'mm',
    format: 'a4',
  });

  const margin = 10;
  const startY = drawPdfHeader(doc, options, margin);
  appendTableToPdfDoc(doc, columns, rows, {
    startY,
    margin,
    rowPageBreak: options.rowPageBreak,
    footerTotals: options.footerTotals,
    footerRow: options.footerRow,
  });
  finalizePdfDecorations(doc, options, margin);
  return doc;
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {Array<{ label?: string|null, rows: object[] }>} groups
 * @param {{ title?: string, subtitle?: string, summary?: Array<{ label?: string, value?: string|number }> }} [options]
 * @returns {import('jspdf').jsPDF}
 */
export function buildGroupedTablePdfDoc(columns, groups, options = {}) {
  const doc = new jsPDF({
    orientation: pdfOrientation(columns),
    unit: 'mm',
    format: 'a4',
  });

  const margin = 10;
  const pageH = doc.internal.pageSize.getHeight();
  let startY = drawPdfHeader(doc, options, margin);

  const head = [columns.map((c) => pdfSafeText(c.header || c.key))];
  const richColIndexes = richColumnIndexes(columns);
  const columnStyles = buildColumnStyles(columns);
  const line = { lineWidth: 0.2, lineColor: BLACK };
  const list = groups || [];

  for (let gi = 0; gi < list.length; gi += 1) {
    const { label, rows: groupRows } = list[gi];
    if (label) {
      if (gi > 0 && startY > pageH - 40) {
        doc.addPage();
        startY = margin;
      }
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(pdfSafeText(`Salesman: ${label}`), margin, startY);
      startY += 5;
    }

    const body = buildTableBody(columns, groupRows || [], richColIndexes);

    autoTable(doc, {
      startY,
      ...(options.rowPageBreak === 'avoid' ? { rowPageBreak: 'avoid' } : {}),
      head,
      body,
      theme: 'grid',
      margin: { left: margin, right: margin, bottom: TABLE_BOTTOM_MARGIN_MM },
      ...(Object.keys(columnStyles).length ? { columnStyles } : {}),
      styles: {
        fontSize: 8,
        textColor: BLACK,
        fillColor: WHITE,
        cellPadding: 2,
        overflow: 'linebreak',
        valign: 'top',
        ...line,
      },
      headStyles: {
        fillColor: WHITE,
        textColor: BLACK,
        fontStyle: 'bold',
        halign: 'left',
        ...line,
      },
      bodyStyles: {
        fillColor: WHITE,
        textColor: BLACK,
        ...line,
      },
      alternateRowStyles: {},
      ...richCellHooks(doc, {
        columns,
        richColIndexes,
        rows: groupRows,
        body,
      }),
    });

    startY = (doc.lastAutoTable?.finalY ?? startY) + 8;
  }

  finalizePdfDecorations(doc, options, margin);
  return doc;
}

/**
 * Open the system print dialog for a jsPDF document.
 * @param {import('jspdf').jsPDF} doc
 * @param {string} [title]
 */
export function printJsPdfDoc(doc, title = 'Report') {
  doc.autoPrint();
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText =
    'position:fixed;left:-10000px;top:0;width:0;height:0;border:0;visibility:hidden;pointer-events:none';
  iframe.src = url;
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
        document.body.removeChild(iframe);
      } catch {
        /* noop */
      }
    }, 800);
  };

  let printed = false;
  const triggerPrintOnce = () => {
    if (printed) return;
    printed = true;
    try {
      const win = iframe.contentWindow;
      if (win) {
        try {
          win.document.title = title;
        } catch {
          /* noop */
        }
        win.focus();
        win.print();
      }
    } catch {
      cleanup();
    }
  };

  if (typeof iframe.contentWindow?.addEventListener === 'function') {
    iframe.contentWindow.addEventListener('afterprint', cleanup, { once: true });
  } else {
    setTimeout(cleanup, 2000);
  }

  const schedulePrint = () => setTimeout(triggerPrintOnce, 200);
  iframe.addEventListener('load', schedulePrint, { once: true });
  setTimeout(schedulePrint, 600);
}

/**
 * @param {string} filename
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {object[]} rows
 * @param {{ title?: string, subtitle?: string, summary?: Array<{ label?: string, value?: string|number }>, footerTotals?: Record<string, string|number> }} [options]
 */
export function downloadTablePdf(filename, columns, rows, options = {}) {
  const doc = buildTablePdfDoc(columns, rows, options);
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  doc.save(safeName);
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {object[]} rows
 * @param {{ title?: string, subtitle?: string, summary?: Array<{ label?: string, value?: string|number }>, footerTotals?: Record<string, string|number> }} [options]
 */
export function printTablePdf(columns, rows, options = {}) {
  const doc = buildTablePdfDoc(columns, rows, options);
  printJsPdfDoc(doc, options.title || 'Report');
}

/**
 * @param {string} filename
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {Array<{ label?: string|null, rows: object[] }>} groups
 * @param {{ title?: string, subtitle?: string }} [options]
 */
export function downloadGroupedTablePdf(filename, columns, groups, options = {}) {
  const doc = buildGroupedTablePdfDoc(columns, groups, options);
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  doc.save(safeName);
}

/**
 * @param {Array<{ key: string, header?: string, get?: (row: object) => unknown, richGet?: (row: object) => unknown, width?: number }>} columns
 * @param {Array<{ label?: string|null, rows: object[] }>} groups
 * @param {{ title?: string, subtitle?: string }} [options]
 */
export function printGroupedTablePdf(columns, groups, options = {}) {
  const doc = buildGroupedTablePdfDoc(columns, groups, options);
  printJsPdfDoc(doc, options.title || 'Report');
}
