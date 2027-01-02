import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatDate, todayIndiaISODate } from '@wrs/shared';
import clsx from 'clsx';
import PropTypes from 'prop-types';
import { useMemo, useState } from 'react';

import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Select from '../../components/ui/Select.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { reportsApi } from '../../lib/api/reports.js';
import { getApiErrorMessage } from '../../lib/apiError.js';
import {
  bookingSummaryParams,
  financialYearOptions,
  monthLabel,
  monthOptions,
} from '../../lib/bookingSummaryPeriod.js';

const VIEWS = [
  { value: 'year', label: 'Year' },
  { value: 'month', label: 'Month' },
  { value: 'date', label: 'Date' },
];

const bookingsText = (n) => `${n} ${n === 1 ? 'booking' : 'bookings'}`;

const Figure = ({ label, value, note, tone }) => (
  <Card padded className="border border-gray-200">
    <div className="text-xs font-medium text-gray-600">{label}</div>
    <div className={clsx('mt-1 text-xl font-semibold tabular-nums', tone || 'text-gray-900')}>
      {value}
    </div>
    <div className="mt-1 text-[11px] text-gray-500">{note}</div>
  </Card>
);

Figure.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  note: PropTypes.string.isRequired,
  tone: PropTypes.string,
};

const BookingSummary = () => {
  const today = todayIndiaISODate();
  const years = useMemo(() => financialYearOptions(today), [today]);
  const months = useMemo(() => monthOptions(today), [today]);
  const [view, setView] = useState('year');
  const [year, setYear] = useState(years[0].value);
  const [month, setMonth] = useState(months[0].value);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  const params = bookingSummaryParams({ view, year, month, from, to });
  const query = useQuery({
    queryKey: ['reports', 'booking-summary', params],
    queryFn: () => reportsApi.bookingSummary(params).then((r) => r.data),
    enabled: Boolean(params),
    refetchOnMount: 'always',
  });
  const totals = query.data?.totals;
  const periods = query.data?.periods || [];
  const byMonth = query.data?.group === 'month';

  const openMonth = (key) => {
    setMonth(key);
    setView('month');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Booking Summary"
        description="Counted by booking date. Sale bills and security deposits are not included."
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-gray-200" role="group">
          {VIEWS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={view === option.value}
              onClick={() => setView(option.value)}
              className={clsx(
                'px-4 py-2 text-sm font-medium',
                view === option.value ? 'bg-brand text-white' : 'bg-surface text-gray-700 hover:bg-gray-50'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {view === 'year' ? (
          <Select
            className="!w-52"
            label="Financial year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            options={years}
          />
        ) : null}
        {view === 'month' ? (
          <Select
            className="!w-52"
            label="Month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            options={months}
          />
        ) : null}
        {view === 'date' ? (
          <>
            <Input
              className="!w-44"
              label="From"
              type="date"
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <Input
              className="!w-44"
              label="To"
              type="date"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </>
        ) : null}
      </div>

      {!params ? (
        <p className="text-sm text-red-600">From date must be before To date.</p>
      ) : query.isError ? (
        <p className="text-sm text-red-600">
          {getApiErrorMessage(query.error, 'Could not load the booking summary')}
        </p>
      ) : !totals ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Figure
              label="Total Booking"
              value={formatCurrency(totals.booking_total)}
              note={`${bookingsText(totals.bookings)}, after discount`}
            />
            <Figure
              label="Total Advance (received)"
              value={formatCurrency(totals.received)}
              note={`At booking ${formatCurrency(totals.advance_at_booking)}, later ${formatCurrency(totals.received_later)}`}
              tone="text-green-700"
            />
            <Figure
              label="Total Pending"
              value={formatCurrency(totals.pending)}
              note="Still to be received"
              tone="text-red-600"
            />
            <Figure
              label="Total Cancelled"
              value={formatCurrency(totals.cancelled_total)}
              note={`${bookingsText(totals.cancelled)}, refund ${formatCurrency(totals.cancelled_refund)}, credit note ${formatCurrency(totals.cancelled_credit_note)}`}
            />
            <Figure
              label="Total Discount"
              value={formatCurrency(totals.discount)}
              note={`On ${bookingsText(totals.discount_bookings)}`}
            />
          </div>
          <p className="text-xs text-gray-500">
            Total Booking = Received + Pending
            {totals.extra_received > 0
              ? ` − ${formatCurrency(totals.extra_received)} received above the bill amount`
              : ''}
            . Cancelled bookings are counted only under Total Cancelled.
          </p>

          <Card className="overflow-x-auto border border-gray-200">
            <table className="table phone-cards min-w-[640px] text-sm">
              <thead>
                <tr>
                  <th className="text-left">{byMonth ? 'Month' : 'Date'}</th>
                  <th className="text-right">Bookings</th>
                  <th className="text-right">Total Booking</th>
                  <th className="text-right">Received</th>
                  <th className="text-right">Pending</th>
                  <th className="text-right">Cancelled</th>
                  <th className="text-right">Discount</th>
                </tr>
              </thead>
              <tbody>
                {periods.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-gray-500">
                      No bookings in this period.
                    </td>
                  </tr>
                ) : (
                  periods.map((row) => (
                    <tr key={row.period} className="tabular-nums">
                      <td className="font-medium">
                        {byMonth ? (
                          <button
                            type="button"
                            className="text-brand hover:underline"
                            onClick={() => openMonth(row.period)}
                          >
                            {monthLabel(row.period)}
                          </button>
                        ) : (
                          formatDate(row.period)
                        )}
                      </td>
                      <td className="text-right">{row.bookings}</td>
                      <td className="text-right">{formatCurrency(row.booking_total)}</td>
                      <td className="text-right">{formatCurrency(row.received)}</td>
                      <td className="text-right text-red-600">{formatCurrency(row.pending)}</td>
                      <td className="text-right">
                        {row.cancelled ? `${row.cancelled} · ${formatCurrency(row.cancelled_total)}` : '—'}
                      </td>
                      <td className="text-right">{formatCurrency(row.discount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
};

export default BookingSummary;
