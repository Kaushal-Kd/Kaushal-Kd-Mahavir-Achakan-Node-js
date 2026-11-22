// Built from strings so the invisible/space code points stay readable escapes.
const ZERO_WIDTH = new RegExp('[\\u200B-\\u200D\\u2060\\uFEFF]', 'g');
const DASHES = new RegExp('[\\u2010-\\u2015\\u2212\\uFE58\\uFE63\\uFF0D]', 'g');
const SPACES = new RegExp('[\\s\\u00A0]+', 'g');

/**
 * Clean a master-data label (category, etc.) typed by hand or pasted from Excel:
 * unify Unicode dashes, drop invisible zero-width characters, turn non-breaking
 * spaces into spaces and collapse repeated whitespace.
 * @param {unknown} value
 * @returns {string}
 */
export function cleanMasterLabel(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(ZERO_WIDTH, '')
    .replace(DASHES, '-')
    .replace(SPACES, ' ')
    .trim();
}

/**
 * Comparison key: two labels that look the same to a person get the same key
 * ("Indowestern - Sherwani" with an en dash === "INDOWESTERN-SHERWANI").
 * @param {unknown} value
 * @returns {string}
 */
export function masterLabelKey(value) {
  return cleanMasterLabel(value)
    .toLowerCase()
    .replace(/\s*-\s*/g, '-');
}
