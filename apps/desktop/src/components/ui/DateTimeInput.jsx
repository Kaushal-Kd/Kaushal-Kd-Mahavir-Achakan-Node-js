import clsx from 'clsx';
import PropTypes from 'prop-types';

import DatePicker from './DatePicker.jsx';
import { joinDateTimeLocal, splitDateTimeLocal } from './dateTimeParts.js';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/**
 * Date + time field that always shows a 12-hour clock with AM/PM. The browser's own
 * datetime-local input follows the PC's clock setting and shows 24-hour time on many PCs.
 * Value and onChange keep the datetime-local format (`YYYY-MM-DDTHH:mm`).
 */
export default function DateTimeInput({
  id,
  label,
  hint,
  error,
  className,
  required = false,
  disabled = false,
  value = '',
  onChange,
  onBlur,
  min,
  max,
  panelAlign,
}) {
  const parts = splitDateTimeLocal(value);
  const emit = (patch) => {
    const next = { ...parts, ...patch };
    if (!next.date) return;
    const v = joinDateTimeLocal(next);
    onChange?.({ target: { value: v }, currentTarget: { value: v } });
  };
  const selectClass = clsx(
    'input w-auto px-1.5',
    error && 'border-red-400 focus:border-red-500 focus:ring-red-400'
  );
  const timeDisabled = disabled || !parts.date;

  return (
    <div className={clsx('w-full min-w-0', className)} onBlur={onBlur}>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
          {required ? <span className="text-red-500 ml-0.5">*</span> : null}
        </label>
      ) : null}
      <div className="flex items-center gap-1">
        <DatePicker
          id={id}
          className="flex-1 min-w-[7.5rem]"
          required={required}
          disabled={disabled}
          value={parts.date}
          min={min ? String(min).slice(0, 10) : undefined}
          max={max ? String(max).slice(0, 10) : undefined}
          panelAlign={panelAlign}
          onChange={(e) => {
            const date = e.target.value;
            if (!date) {
              onChange?.({ target: { value: '' }, currentTarget: { value: '' } });
              return;
            }
            emit({ date, hour: parts.hour || '12', minute: parts.minute || '00' });
          }}
        />
        <select
          aria-label="Hour"
          className={selectClass}
          disabled={timeDisabled}
          value={parts.hour || '12'}
          onChange={(e) => emit({ hour: e.target.value })}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="text-gray-500">:</span>
        <select
          aria-label="Minute"
          className={selectClass}
          disabled={timeDisabled}
          value={parts.minute || '00'}
          onChange={(e) => emit({ minute: e.target.value })}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          aria-label="AM or PM"
          className={selectClass}
          disabled={timeDisabled}
          value={parts.period}
          onChange={(e) => emit({ period: e.target.value })}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
}

DateTimeInput.propTypes = {
  id: PropTypes.string,
  label: PropTypes.string,
  hint: PropTypes.string,
  error: PropTypes.string,
  className: PropTypes.string,
  required: PropTypes.bool,
  disabled: PropTypes.bool,
  value: PropTypes.string,
  onChange: PropTypes.func,
  onBlur: PropTypes.func,
  min: PropTypes.string,
  max: PropTypes.string,
  panelAlign: PropTypes.string,
};
