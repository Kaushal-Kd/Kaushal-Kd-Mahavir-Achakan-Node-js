const SEARCH_KEYS = ['order_number', 'bill_book_no', 'customer_address', 'customer_name', 'pickup_name'];

/**
 * Keep only the calendar events whose bill no., bill book no., address or name contains the term.
 * @param {Record<string, object[]>} eventsByDay
 * @param {string} term
 * @returns {Record<string, object[]>} same shape; the input itself when there is no term
 */
export function filterCalendarEvents(eventsByDay, term) {
  const needle = String(term || '').trim().toLowerCase();
  if (!needle) return eventsByDay;
  const out = {};
  for (const [day, events] of Object.entries(eventsByDay || {})) {
    const hits = events.filter((event) =>
      SEARCH_KEYS.some((key) => String(event?.[key] ?? '').toLowerCase().includes(needle))
    );
    if (hits.length) out[day] = hits;
  }
  return out;
}

/** Every event of the month in date order. */
export function calendarEventsInOrder(eventsByDay) {
  return Object.keys(eventsByDay || {})
    .sort()
    .flatMap((day) => eventsByDay[day]);
}
