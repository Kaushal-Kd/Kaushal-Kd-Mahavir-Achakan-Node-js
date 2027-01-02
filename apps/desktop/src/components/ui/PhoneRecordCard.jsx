import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import PropTypes from 'prop-types';
import { useState } from 'react';

import { isBlankCell, phoneCardParts } from '../../lib/phoneCardFields.js';

const FIRST_DETAILS = 6;
const NEXT_BOOKING_KEY = 'nearest_next_booking';

function cellOf(column, row) {
  return column.render ? column.render(row) : row[column.key];
}

function labelOf(column) {
  const label =
    typeof column.header === 'string' && column.header.trim()
      ? column.header
      : column.columnPickerLabel;
  const text = String(label || '').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

/** One table row as a phone card: picture, name, numbers and status first, the rest in a grid. */
const PhoneRecordCard = ({ row, columns, leading = null }) => {
  const [open, setOpen] = useState(false);
  const { image, title, statuses, subtitles, details } = phoneCardParts(columns);
  const filled = (list) =>
    list
      .filter((c) => c.key !== NEXT_BOOKING_KEY || row.next_booking_alerts?.length)
      .map((c) => ({ column: c, cell: cellOf(c, row) }))
      .filter(({ cell }) => !isBlankCell(cell));

  const titleCell = title ? cellOf(title, row) : null;
  const titleShown = title && !isBlankCell(titleCell);
  const subs = filled(subtitles);
  const fields = filled(details);
  const shown = open ? fields : fields.slice(0, FIRST_DETAILS);
  const hiddenCount = fields.length - FIRST_DETAILS;

  return (
    <div className="phone-record min-w-0">
      <div className="flex min-w-0 items-start gap-3">
        {leading}
        {image ? <div className="shrink-0">{cellOf(image, row)}</div> : null}
        <div className="min-w-0 flex-1 phone-wide:flex phone-wide:items-start phone-wide:justify-between phone-wide:gap-3">
          <div className="min-w-0">
            {titleShown ? (
              <div className="break-words text-[15px] font-semibold leading-snug text-gray-900 [&_*]:!text-[15px] [&_*]:!font-semibold">
                {titleCell}
              </div>
            ) : null}
            {subs.length ? (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-gray-600 [&_*]:!text-[13px]">
                {subs.map(({ column, cell }) => (
                  <span key={column.key} className="inline-flex items-center gap-1">
                    {column.key === 'bill_book_no' ? (
                      <span className="text-gray-500">Book</span>
                    ) : null}
                    {cell}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          {statuses.length ? (
            <div className="mt-1.5 phone-wide:mt-0 flex flex-wrap items-center gap-1.5">
              {filled(statuses).map(({ column, cell }) => (
                <span key={column.key}>{cell}</span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {shown.length ? (
        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-gray-100 pt-2.5 phone-wide:grid-cols-4">
          {shown.map(({ column, cell }) => (
            <div key={column.key} className="min-w-0">
              <dt className="text-[11px] leading-4 text-gray-500">{labelOf(column)}</dt>
              <dd className="break-words text-[13px] font-medium leading-5 text-gray-900 [&_*]:!max-w-full [&_*]:!whitespace-normal [&_*]:!text-[13px]">
                {cell}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {hiddenCount > 0 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          className="mt-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-brand"
        >
          {open ? 'Show less' : `${hiddenCount} more`}
          <ChevronDown
            size={14}
            aria-hidden
            className={clsx('transition-transform', open && 'rotate-180')}
          />
        </button>
      ) : null}
    </div>
  );
};

PhoneRecordCard.propTypes = {
  row: PropTypes.object.isRequired,
  columns: PropTypes.array.isRequired,
  leading: PropTypes.node,
};

export default PhoneRecordCard;
