import clsx from 'clsx';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import PropTypes from 'prop-types';
import { useState } from 'react';

import { useIsPhone } from '../../hooks/useIsPhone.js';

/**
 * Folds a filter block behind one button on a phone, so the list starts on the first screen.
 * On tablet and desktop the children render exactly as they are.
 */
const PhoneFilters = ({
  children,
  label = 'Filters',
  activeCount = 0,
  className = '',
  panelClassName = '',
}) => {
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);

  if (!isPhone) return children;

  return (
    <div className={clsx('mb-2', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={clsx(
          'flex h-11 w-full phone-wide:h-9 items-center gap-2 rounded-lg border bg-surface px-3 text-sm font-semibold',
          activeCount > 0 ? 'border-brand text-brand' : 'border-gray-200 text-gray-800'
        )}
      >
        <SlidersHorizontal size={16} aria-hidden />
        {label}
        {activeCount > 0 ? (
          <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-white">
            {activeCount}
          </span>
        ) : null}
        <ChevronDown
          size={16}
          aria-hidden
          className={clsx('ml-auto transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? <div className={clsx('mt-2', panelClassName)}>{children}</div> : null}
    </div>
  );
};

PhoneFilters.propTypes = {
  children: PropTypes.node.isRequired,
  label: PropTypes.string,
  activeCount: PropTypes.number,
  className: PropTypes.string,
  panelClassName: PropTypes.string,
};

export default PhoneFilters;
