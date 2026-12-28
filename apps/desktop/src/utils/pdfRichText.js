import { drawPdfScriptText, hasPdfUnsupportedText, splitPdfGlyphs } from './pdfScriptText.js';
import { pdfSafeText } from './pdfSafeText.js';

/**
 * @typedef {{ text: string, bold?: boolean }} PdfTextSegment
 * @typedef {{ segments?: PdfTextSegment[], rule?: boolean }} PdfRichLine
 * @typedef {{ ch: string, bold: boolean, rule: boolean, glyph?: string }} PdfRichChar
 * `glyph` is a letter the PDF font lacks; `ch` holds its place while the text is wrapped.
 */

// Whitespace plus what pdfSafeText removes; never printed as a visible character.
const DROPPED_CHAR = new RegExp('[\\s\\u00A0\\u20B9\\u200B-\\u200D\\uFEFF]');

/** Placeholder text for a divider line; autoTable reserves one text line for it. */
export const PDF_RICH_RULE_MARK = '----';

/**
 * Plain text that autoTable lays out for a rich cell: one paragraph per rich line.
 * The column is measured in bold, so the row is always tall enough for the mixed
 * bold/normal text drawn over it and autoTable can split it across pages itself.
 * @param {PdfRichLine[]} lines
 * @returns {string}
 */
export function pdfRichPlainText(lines) {
  return (Array.isArray(lines) ? lines : [])
    .map((line) => {
      if (line?.rule) return PDF_RICH_RULE_MARK;
      const segments = Array.isArray(line?.segments) ? line.segments : [];
      const text = pdfSafeText(segments.map((seg) => String(seg?.text ?? '')).join(''));
      if (!hasPdfUnsupportedText(text)) return text;
      return splitPdfGlyphs(text)
        .map((part) => part.ch)
        .join('');
    })
    .join('\n');
}

/**
 * Per-character style of `pdfRichPlainText(lines)`, whitespace dropped, so wrapped
 * lines (which lose spaces at the break) can be matched back to their segments.
 * @param {PdfRichLine[]} lines
 * @returns {PdfRichChar[]}
 */
export function pdfRichCharStyles(lines) {
  /** @type {PdfRichChar[]} */
  const out = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    if (line?.rule) {
      for (const ch of PDF_RICH_RULE_MARK) out.push({ ch, bold: false, rule: true });
      continue;
    }
    for (const seg of Array.isArray(line?.segments) ? line.segments : []) {
      for (const { ch, glyph } of splitPdfGlyphs(String(seg?.text ?? ''))) {
        if (!glyph && DROPPED_CHAR.test(ch)) continue;
        out.push({ ch, bold: !!seg?.bold, rule: false, ...(glyph ? { glyph } : {}) });
      }
    }
  }
  return out;
}

/**
 * Split one printed line into bold/normal runs, consuming styles from `cursor.pos`.
 * @param {string} text printed line as wrapped by autoTable
 * @param {PdfRichChar[]} styles
 * @param {{ pos: number }} cursor advanced past the characters used
 * @returns {{ rule: boolean, runs: Array<{ text: string, bold: boolean, glyphs?: string }> }}
 */
export function pdfRichLineRuns(text, styles, cursor) {
  const runs = [];
  let bold = false;
  let sawChar = false;
  let allRule = true;
  for (const ch of String(text ?? '')) {
    let glyph = '';
    if (!/\s/.test(ch)) {
      const style = styles[cursor.pos];
      if (style) {
        cursor.pos += 1;
        bold = style.bold;
        glyph = style.glyph || '';
        if (!style.rule) allRule = false;
      } else {
        allRule = false;
      }
      sawChar = true;
    }
    const last = runs[runs.length - 1];
    if (last && last.bold === bold && Boolean(last.glyphs) === Boolean(glyph)) {
      last.text += ch;
      if (glyph) last.glyphs += glyph;
    } else runs.push({ text: ch, bold, ...(glyph ? { glyphs: glyph } : {}) });
  }
  return { rule: sawChar && allRule, runs };
}

/**
 * Redraw the lines autoTable placed in this cell (this page's part of the row)
 * with their bold/normal styling. `cursor` carries over to the next page part.
 * @param {import('jspdf').jsPDF} doc
 * @param {object} cell autoTable cell (text already wrapped, height final)
 * @param {PdfRichChar[]} styles
 * @param {{ pos: number }} cursor
 */
export function drawPdfRichCell(doc, cell, styles, cursor) {
  const printed = Array.isArray(cell?.text) ? cell.text : [String(cell?.text ?? '')];
  const fontSize = Number(cell?.styles?.fontSize) || 8;
  const k = doc.internal.scaleFactor;
  const sizeMm = fontSize / k;
  const lineH = sizeMm * (doc.getLineHeightFactor ? doc.getLineHeightFactor() : 1.15);
  const pos = typeof cell.getTextPos === 'function' ? cell.getTextPos() : { x: cell.x + 2, y: cell.y + 2 };
  const right = cell.x + cell.width - (typeof cell.padding === 'function' ? cell.padding('right') : 2);
  // Same top offset autoTable uses for its own text, so lines land in its slots.
  let y = pos.y + sizeMm * (2 - 1.15);

  doc.setFontSize(fontSize);
  doc.setTextColor(0, 0, 0);
  for (const text of printed) {
    const { rule, runs } = pdfRichLineRuns(text, styles, cursor);
    if (rule) {
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.line(pos.x, y - sizeMm * 0.35, right, y - sizeMm * 0.35);
    } else {
      let x = pos.x;
      for (const run of runs) {
        doc.setFont('helvetica', run.bold ? 'bold' : 'normal');
        const width = doc.getTextWidth(run.text);
        if (run.glyphs) x += drawPdfScriptText(doc, run.glyphs, { x, y, width, sizeMm, bold: run.bold });
        else {
          doc.text(run.text, x, y);
          x += width;
        }
      }
    }
    y += lineH;
  }
  doc.setFont('helvetica', 'normal');
}
