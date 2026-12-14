import { getIndiaDateTimeParts } from '@wrs/shared';

/** Instant → `YYYY-MM-DDTHH:mm` in India time, for a datetime-local input. */
export function instantToIndiaLocal(value) {
  if (!value) return '';
  const p = getIndiaDateTimeParts(value);
  return p ? `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` : '';
}

/** datetime-local value read as India time → ISO instant (null when empty/invalid). */
export function indiaLocalToIso(value) {
  if (!value) return null;
  const ms = Date.parse(`${value}:00+05:30`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}
