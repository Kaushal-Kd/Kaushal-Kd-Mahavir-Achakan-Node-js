import { MAX_ORDER_REFERENCES } from '@wrs/shared';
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
    <div className="space-y-2">
      {rows.map((row, index) => {
        const n = rows.length > 1 ? ` ${index + 1}` : '';
        return (
          <div key={index} className="flex items-end gap-2">
            <Input
              className="flex-1 min-w-0"
              label={`Reference Name${n}`}
              value={row.name}
              onChange={(e) => update(index, { name: e.target.value })}
            />
            <Input
              className="w-40 shrink-0"
              label={`Reference Number${n}`}
              type="tel"
              value={row.number}
              onChange={(e) => update(index, { number: e.target.value })}
            />
            {rows.length > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                iconOnly
                className="mb-0.5"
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
                className="mb-0.5"
                aria-label="Add another reference"
                title="Add another reference"
                onClick={add}
              />
            ) : null}
          </div>
        );
      })}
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
