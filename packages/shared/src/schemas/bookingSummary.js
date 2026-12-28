import { z } from 'zod';

const isoDate = z.string().date();

/** GET /reports/booking-summary — totals of the bookings made between two dates. */
export const bookingSummaryQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
    group: z.enum(['day', 'month']).optional().default('month'),
  })
  .refine((q) => q.from <= q.to, { message: 'From date must be before To date', path: ['to'] })
  .refine((q) => Date.parse(q.to) - Date.parse(q.from) <= 366 * 5 * 86_400_000, {
    message: 'Select at most five years',
    path: ['to'],
  });
