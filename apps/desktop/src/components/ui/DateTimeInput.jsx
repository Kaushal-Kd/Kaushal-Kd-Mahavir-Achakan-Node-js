import PropTypes from 'prop-types';

import DatePicker from './DatePicker.jsx';
import { formatDateTimeDisplay, joinDateTimeLocal, splitDateTimeLocal } from './dateTimeParts.js';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/**
 * One field for date and time, always shown with AM/PM; clicking it opens the calendar and time. The browser's own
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
  const timeControls = (
    <div className="mt-2 flex items-center gap-2 border-t border-gray-100 pt-2">
      <span className="text-sm font-medium text-gray-700">Time</span>
      <select
        aria-label="Hour"
        className="input ml-auto w-16 px-2"
        disabled={!parts.date}
        value={parts.hour || '12'}
        onChange={(e) => emit({ hour: e.target.value })}
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <select
        aria-label="Minute"
        className="input w-16 px-2"
        disabled={!parts.date}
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
        className="input w-[4.5rem] px-2"
        disabled={!parts.date}
        value={parts.period}
        onChange={(e) => emit({ period: e.target.value })}
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );

  return (
    <DatePicker
      id={id}
      label={label}
      hint={hint}
      error={error}
      className={className}
      inputClassName="pl-2 pr-7 tracking-tight"
      required={required}
      disabled={disabled}
      value={parts.date}
      displayValue={formatDateTimeDisplay(value)}
      placeholder="DD-MM-YYYY hh:mm AM"
      min={min ? String(min).slice(0, 10) : undefined}
      max={max ? String(max).slice(0, 10) : undefined}
      panelAlign={panelAlign}
      panelExtra={timeControls}
      onBlur={onBlur}
      onChange={(e) => {
        const date = e.target.value;
        if (!date) {
          onChange?.({ target: { value: '' }, currentTarget: { value: '' } });
          return;
        }
        emit({ date, hour: parts.hour || '12', minute: parts.minute || '00' });
      }}
    />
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
  panelAlign: PropTypes.oneOf(['start', 'end']),
};
