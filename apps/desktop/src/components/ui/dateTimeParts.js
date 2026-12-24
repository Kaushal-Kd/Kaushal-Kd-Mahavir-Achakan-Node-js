/** `YYYY-MM-DDTHH:mm` → parts with a 12-hour clock. */
export function splitDateTimeLocal(value) {
  const m = String(value || '').match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return { date: '', hour: '', minute: '', period: 'AM' };
  if (m[2] == null) return { date: m[1], hour: '', minute: '', period: 'AM' };
  const h24 = Number(m[2]);
  return {
    date: m[1],
    hour: String(h24 % 12 === 0 ? 12 : h24 % 12),
    minute: m[3],
    period: h24 >= 12 ? 'PM' : 'AM',
  };
}

/** Parts with a 12-hour clock → `YYYY-MM-DDTHH:mm` (time defaults to 12:00 AM). */
export function joinDateTimeLocal({ date, hour, minute, period }) {
  if (!date) return '';
  const h12 = Number(hour) || 12;
  const h24 = (h12 % 12) + (period === 'PM' ? 12 : 0);
  return `${date}T${String(h24).padStart(2, '0')}:${minute || '00'}`;
}

/** `2026-12-24T22:05` → `24-12-2026 10:05 PM` */
export function formatDateTimeDisplay(value) {
  const { date, hour, minute, period } = splitDateTimeLocal(value);
  if (!date) return '';
  const day = date.split('-').reverse().join('-');
  return hour ? `${day} ${hour.padStart(2, '0')}:${minute} ${period}` : day;
}
