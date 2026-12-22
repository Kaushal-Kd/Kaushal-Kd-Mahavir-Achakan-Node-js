import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatDate } from '@wrs/shared';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';

import { accessoriesApi } from '../../lib/api/accessories.js';
import { productsApi } from '../../lib/api/products.js';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';
import SmartImage from '../ui/SmartImage.jsx';

function productRowAvailable(row, qty) {
  if (row.can_book === false) return false;
  if (row.free_qty != null && Number(row.free_qty || 0) < Math.max(1, Number(qty) || 1))
    return false;
  return true;
}

function productRowMeta(row) {
  if (row.free_qty == null) return '';
  const free = Number(row.free_qty || 0);
  if (free > 0) return `${free} available for these dates`;
  return row.next_available_date
    ? `Not available (next: ${formatDate(row.next_available_date) || '-'})`
    : 'Not available for these dates';
}

function accessoryRowMeta(row, type) {
  if (type === 'sell') return `Stock ${Math.max(0, Number(row.qty || 0))}`;
  if (row.free_qty == null) return '';
  return `${Math.max(0, Number(row.free_qty || 0))} available for these dates`;
}

/**
 * Pick the product or accessory that takes the place of an existing booking line.
 * The caller checks availability again and swaps the line.
 */
export default function BookingLineReplaceModal({
  open,
  mode,
  currentLabel,
  lineType,
  qty,
  pickupDate,
  returnDate,
  excludeOrderId,
  excludeIds,
  busy,
  onClose,
  onPick,
}) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (open) setSearch('');
  }, [open, mode, currentLabel]);

  const term = search.trim();
  const isProduct = mode === 'product';
  const query = useQuery({
    queryKey: [
      'booking-line-replace',
      mode,
      term,
      pickupDate,
      returnDate,
      qty,
      excludeOrderId || '',
    ],
    queryFn: () =>
      isProduct
        ? productsApi.bookingAvailability({
            search: term,
            from: pickupDate,
            to: returnDate,
            qty: Math.max(1, Number(qty) || 1),
            per_page: 20,
            ...(excludeOrderId ? { exclude_order_id: excludeOrderId } : {}),
          })
        : accessoriesApi.list({
            search: term,
            per_page: 30,
            include_active_count: '1',
            from: pickupDate,
            to: returnDate,
            ...(excludeOrderId ? { exclude_order_id: excludeOrderId } : {}),
          }),
    enabled: open && term.length >= 1 && Boolean(pickupDate && returnDate),
    keepPreviousData: true,
  });

  const skip = new Set((excludeIds || []).map(String));
  const rows = (query.data?.data || []).filter((row) => !skip.has(String(row.id)));
  const priceType = lineType === 'sell' ? 'sell' : 'rent';

  return (
    <Modal
      isOpen={open}
      onClose={busy ? undefined : onClose}
      title={isProduct ? 'Replace product' : 'Replace accessory'}
      size="md"
    >
      <div className="space-y-3">
        <p className="text-xs text-gray-600">
          Replacing <span className="font-semibold text-gray-900">{currentLabel || '—'}</span>.{' '}
          {isProduct
            ? 'Its accessories, qty, salesman and note stay on the new product.'
            : 'Qty, Rent/Sale and given status stay the same.'}
        </p>
        <Input
          placeholder={isProduct ? 'Search product code or name' : 'Search accessory code or name'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="max-h-80 overflow-y-auto rounded border border-gray-200 divide-y divide-gray-100">
          {!term ? (
            <div className="px-3 py-2 text-xs text-gray-500">Type to search.</div>
          ) : query.isLoading ? (
            <div className="px-3 py-2 text-xs text-gray-500">Searching…</div>
          ) : rows.length === 0 ? (
            <div className="px-3 py-2 text-xs text-gray-500">{`Nothing found for “${term}”`}</div>
          ) : (
            rows.map((row) => {
              const available = isProduct ? productRowAvailable(row, qty) : true;
              const rowType = isProduct
                ? String(row.type || '').toLowerCase() === 'sell'
                  ? 'sell'
                  : 'rent'
                : priceType;
              const price =
                Number(
                  rowType === 'sell'
                    ? (row.catalog_price_sell ?? row.price_sell)
                    : (row.catalog_price_rent ?? row.price_rent)
                ) || 0;
              return (
                <button
                  key={row.id}
                  type="button"
                  disabled={busy || !available}
                  onClick={() => onPick(row)}
                  className={`w-full px-3 py-2 text-left flex items-start gap-2 ${
                    available ? 'hover:bg-gray-50' : 'bg-gray-50 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <SmartImage
                    src={isProduct ? row.main_image : row.image_url}
                    alt={row.name}
                    className="w-8 h-8 rounded border border-gray-100 bg-gray-50 object-contain shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-gray-800 truncate">{row.name}</div>
                    <div className="text-[11px] text-gray-500">
                      {[row.code, formatCurrency(price)].filter(Boolean).join(' · ')}
                    </div>
                    <div className={`text-[11px] ${available ? 'text-gray-500' : 'text-red-600'}`}>
                      {isProduct ? productRowMeta(row) : accessoryRowMeta(row, priceType)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

BookingLineReplaceModal.propTypes = {
  open: PropTypes.bool.isRequired,
  mode: PropTypes.oneOf(['product', 'accessory']).isRequired,
  currentLabel: PropTypes.string,
  lineType: PropTypes.string,
  qty: PropTypes.number,
  pickupDate: PropTypes.string,
  returnDate: PropTypes.string,
  excludeOrderId: PropTypes.string,
  excludeIds: PropTypes.arrayOf(PropTypes.string),
  busy: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onPick: PropTypes.func.isRequired,
};
