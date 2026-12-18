const PREVIEW_LINE_KEYS = ['line_id', 'product_id', 'name_snapshot', 'code_snapshot', 'product_code', 'code', 'name'];

/**
 * Small copy of a booking draft snapshot for draft lists: everything except each line's
 * accessory options and other heavy line fields. Enough to show, search and match
 * drafts; the full snapshot is fetched when a draft is opened.
 * @param {object|null|undefined} snapshot
 * @returns {object|null}
 */
export function bookingDraftPreviewSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const lines = Array.isArray(snapshot.lines) ? snapshot.lines : [];
  return {
    ...snapshot,
    lines: lines.map((line) => {
      const out = {};
      for (const key of PREVIEW_LINE_KEYS) {
        if (line && line[key] != null) out[key] = line[key];
      }
      return out;
    }),
  };
}
