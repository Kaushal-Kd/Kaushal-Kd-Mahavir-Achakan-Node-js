import { GLOBAL_SEARCH_FIELDS, toggleGlobalSearchField } from '@wrs/shared';
import PropTypes from 'prop-types';

/** Checklist of fields for the top-bar search. An empty selection means every field. */
export default function SearchByPanel({ selected, onChange, onClose }) {
  const all = selected.length === 0;
  const rowClass =
    'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm text-gray-800 hover:bg-gray-50';

  return (
    <div
      role="dialog"
      aria-label="Search by"
      className="absolute right-0 top-[calc(100%+0.35rem)] z-40 w-56 rounded-md border border-gray-200 bg-surface p-1 shadow-pop"
    >
      <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Search by
      </p>
      <label className={`${rowClass} font-medium`}>
        <input type="checkbox" checked={all} onChange={() => onChange([])} />
        All
      </label>
      <div className="border-t border-gray-100 pt-1">
        {GLOBAL_SEARCH_FIELDS.map((field) => (
          <label key={field.key} className={rowClass}>
            <input
              type="checkbox"
              checked={all || selected.includes(field.key)}
              onChange={() => onChange(toggleGlobalSearchField(selected, field.key))}
            />
            {field.label}
          </label>
        ))}
      </div>
      <div className="mt-1 flex items-center justify-between border-t border-gray-100 px-2 py-1.5">
        <span className="text-[11px] text-gray-500">Pick one or more</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded bg-brand px-3 py-1 text-xs font-medium text-white"
        >
          Done
        </button>
      </div>
    </div>
  );
}

SearchByPanel.propTypes = {
  selected: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
