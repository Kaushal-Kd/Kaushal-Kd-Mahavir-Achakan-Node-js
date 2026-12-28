const clean = (value) => String(value ?? '').trim();

/**
 * Notes typed or photographed against the products of a delivery row.
 * A product-wise row carries its own note; a booking row lists one entry per product with a note.
 * @param {object} row
 * @returns {{ code: string, note: string, image: string }[]}
 */
export function deliveryProductNotes(row) {
  const lines =
    row?._row_kind === 'product'
      ? [{ note: row.tailor_notes, image: row.tailor_note_image }]
      : (row?.product_notes || []).map((line) => ({
          code: line.code,
          note: line.tailor_notes,
          image: line.tailor_note_image,
        }));
  return lines
    .map((line) => ({ code: clean(line.code), note: clean(line.note), image: clean(line.image) }))
    .filter((line) => line.note || line.image);
}

/** Paper cannot show the photo, so a note that is only a photo says so. */
export function formatDeliveryProductNotesForPdf(row) {
  return deliveryProductNotes(row)
    .map(({ code, note, image }) => {
      const text = [note, image ? '(Photo note)' : ''].filter(Boolean).join(' ');
      return code ? `${code}: ${text}` : text;
    })
    .join('\n');
}
