import { pdfSafeText } from './pdfSafeText.js';

/**
 * jsPDF's built-in font only has Latin letters, so Gujarati or Hindi prints as random symbols.
 * Such letters are drawn by the browser (which has the fonts and joins vowel signs correctly)
 * and placed on the page as a small picture.
 */
const UNSUPPORTED = /[^\n\t\r -\xFF\u20AC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20B9\u200B-\u200D\uFEFF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2122]/;
/** Wide Latin letter that reserves room for one unsupported letter while text is wrapped. */
const PLACEHOLDER = 'm';
const PIXELS_PER_MM = 16;

const segmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

export function hasPdfUnsupportedText(value) {
  return UNSUPPORTED.test(pdfSafeText(value));
}

/**
 * Split text into printed letters; a letter with its vowel signs stays together.
 * @param {string} text
 * @returns {{ ch: string, glyph?: string }[]}
 */
export function splitPdfGlyphs(text) {
  if (!UNSUPPORTED.test(text)) return [...text].map((ch) => ({ ch }));
  const letters = segmenter
    ? [...segmenter.segment(text)].map((part) => part.segment)
    : text.match(/\P{M}\p{M}*|\p{M}+/gu) || [];
  return letters.flatMap((letter) =>
    UNSUPPORTED.test(letter) ? [{ ch: PLACEHOLDER, glyph: letter }] : [...letter].map((ch) => ({ ch }))
  );
}

/**
 * @param {import('jspdf').jsPDF} doc
 * @param {string} text
 * @param {{ x: number, y: number, width: number, sizeMm: number, bold?: boolean }} box baseline
 *   position, the most width it may use, and the font size, all in mm
 * @returns {number} width used in mm
 */
export function drawPdfScriptText(doc, text, { x, y, width, sizeMm, bold = false }) {
  if (typeof document === 'undefined') return width;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return width;
  const px = sizeMm * PIXELS_PER_MM;
  const font = `${bold ? '700' : '400'} ${px}px "Noto Sans Gujarati", "Nirmala UI", "Shruti", "Noto Sans Devanagari", "Gujarati Sangam MN", sans-serif`;
  ctx.font = font;
  const textPx = Math.max(1, ctx.measureText(text).width);
  const pad = px * 0.1;
  const ascent = px * 1.1;
  canvas.width = Math.ceil(textPx + pad * 2);
  canvas.height = Math.ceil(px * 1.65);
  ctx.font = font;
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, pad, ascent);
  const scale = Math.min(1, (width * PIXELS_PER_MM) / textPx) / PIXELS_PER_MM;
  doc.addImage(
    canvas.toDataURL('image/png'),
    'PNG',
    x - pad * scale,
    y - ascent * scale,
    canvas.width * scale,
    canvas.height * scale
  );
  return textPx * scale;
}
