import { MAX_ORDER_REFERENCES, phoneInputDigits } from '@wrs/shared';
import { Plus, X } from 'lucide-react';
import PropTypes from 'prop-types';

import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';

export const EMPTY_REFERENCE = Object.freeze({ name: '', number: '' });

/**
 * Booking references: each row is a name + number; "+" adds another row.
 */
const ReferenceListEditor = ({ value, onChange }) => {
  const rows = Array.isArray(value) && value.length ? value : [EMPTY_REFERENCE];

  const update = (index, patch) => {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };
  const remove = (index) => {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length ? next : [{ ...EMPTY_REFERENCE }]);
  };
  const add = () => onChange([...rows, { ...EMPTY_REFERENCE }]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="label mb-0 w-52 phone:w-auto phone:flex-1">Reference Name</span>
        <span className="label mb-0 w-36 phone:w-auto phone:flex-1">Reference Number</span>
      </div>
      {rows.map((row, index) => {
        const n = rows.length > 1 ? ` ${index + 1}` : '';
        return (
          <div key={index} className="flex items-center gap-2">
            <div className="w-52 shrink-0 phone:w-auto phone:min-w-0 phone:flex-1">
              <Input
                aria-label={`Reference name${n}`}
                placeholder="Name"
                value={row.name}
                onChange={(e) => update(index, { name: e.target.value })}
              />
            </div>
            <div className="w-36 shrink-0 phone:w-auto phone:min-w-0 phone:flex-1">
              <Input
                aria-label={`Reference number${n}`}
                placeholder="10-digit mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={row.number}
                inputClassName={
                  row.number && row.number.length !== 10
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-400'
                    : undefined
                }
                title={row.number && row.number.length !== 10 ? 'Mobile number must be 10 digits' : undefined}
                onChange={(e) => update(index, { number: phoneInputDigits(e.target.value) })}
              />
            </div>
            {rows.length > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                iconOnly
                aria-label={`Remove reference${n}`}
                title="Remove"
                onClick={() => remove(index)}
              />
            ) : null}
            {index === rows.length - 1 && rows.length < MAX_ORDER_REFERENCES ? (
              <Button
                variant="secondary"
                size="sm"
                icon={Plus}
                iconOnly
                aria-label="Add another reference"
                title="Add another reference"
                onClick={add}
              />
            ) : null}
          </div>
        );
      })}
      {rows.some((r) => r.number && r.number.length !== 10) ? (
        <p className="text-xs text-red-600">Reference number must be 10 digits.</p>
      ) : null}
    </div>
  );
};

ReferenceListEditor.propTypes = {
  value: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string,
      number: PropTypes.string,
    })
  ),
  onChange: PropTypes.func.isRequired,
};

export default ReferenceListEditor;
