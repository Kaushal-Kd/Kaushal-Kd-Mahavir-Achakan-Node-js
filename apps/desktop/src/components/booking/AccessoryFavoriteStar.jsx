import { Star } from 'lucide-react';
import PropTypes from 'prop-types';

/**
 * Star toggle inside a picker row. Rows are <label>s wrapping a checkbox, so the click
 * must not reach the label or it would also tick the accessory.
 */
export default function AccessoryFavoriteStar({ active, name, onToggle }) {
  const label = active
    ? `Remove ${name || 'accessory'} from favourites`
    : `Add ${name || 'accessory'} to favourites`;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={active ? 'Favourite (shown on top)' : 'Add to favourites'}
      className={`shrink-0 rounded p-0.5 leading-none hover:bg-gray-100 ${
        active ? 'text-brand' : 'text-gray-300 hover:text-gray-500'
      }`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
    >
      <Star size={13} fill={active ? 'currentColor' : 'none'} strokeWidth={2} />
    </button>
  );
}

AccessoryFavoriteStar.propTypes = {
  active: PropTypes.bool.isRequired,
  name: PropTypes.string,
  onToggle: PropTypes.func.isRequired,
};
