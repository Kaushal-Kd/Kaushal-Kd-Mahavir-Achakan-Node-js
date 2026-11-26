let lastSeq = 0;

/**
 * Millisecond, strictly increasing stamp saved on each new cart line. Draft
 * `created_at` only has whole seconds, so lines picked in the same second (a
 * scanned product plus its related items) would otherwise come back shuffled.
 * @returns {number}
 */
export function nextCartSelectionSeq() {
  lastSeq = Math.max(Date.now(), lastSeq + 1);
  return lastSeq;
}

/** @param {object} line */
export function cartSelectionTime(line) {
  const seq = Number(line?.selected_seq);
  if (Number.isFinite(seq) && seq > 0) return seq;
  const v = new Date(line?.created_at || 0).getTime();
  return Number.isFinite(v) ? v : 0;
}

/**
 * Order in which the user put lines into the cart (oldest first). The cart UI shows
 * newest first, but a booking must keep the user's selection sequence.
 * @param {object[]} rows
 */
export function sortCartLinesBySelectionOrder(rows) {
  return (rows || [])
    .map((line, index) => ({ line, index }))
    .sort((a, b) => cartSelectionTime(a.line) - cartSelectionTime(b.line) || b.index - a.index)
    .map(({ line }) => line);
}
