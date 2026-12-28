const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_RANGE_DAYS = 62;

const pad = (n) => String(n).padStart(2, '0');

/** First year of the April to March financial year a date falls in. */
export function financialYearStart(iso) {
  const [year, month] = String(iso).split('-').map(Number);
  return month >= 4 ? year : year - 1;
}

export function financialYearOptions(todayIso, count = 4) {
  const start = financialYearStart(todayIso);
  return Array.from({ length: count }, (_, i) => {
    const year = start - i;
    return { value: String(year), label: `${year}-${String(year + 1).slice(-2)} (Apr to Mar)` };
  });
}

export function monthLabel(monthKey) {
  const [year, month] = String(monthKey).split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

export function monthOptions(todayIso, count = 24) {
  const [year, month] = String(todayIso).split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const index = year * 12 + (month - 1) - i;
    const value = `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
    return { value, label: monthLabel(value) };
  });
}

/**
 * API params for the chosen view.
 * @param {{ view: 'year'|'month'|'date', year: string, month: string, from: string, to: string }} choice
 * @returns {{ from: string, to: string, group: 'day'|'month' } | null} null until both dates are valid
 */
export function bookingSummaryParams({ view, year, month, from, to }) {
  if (view === 'year') {
    return { from: `${year}-04-01`, to: `${Number(year) + 1}-03-31`, group: 'month' };
  }
  if (view === 'month') {
    const [y, m] = month.split('-').map(Number);
    return { from: `${month}-01`, to: `${month}-${pad(new Date(y, m, 0).getDate())}`, group: 'day' };
  }
  if (!from || !to || from > to) return null;
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return { from, to, group: days > LONG_RANGE_DAYS ? 'month' : 'day' };
}
