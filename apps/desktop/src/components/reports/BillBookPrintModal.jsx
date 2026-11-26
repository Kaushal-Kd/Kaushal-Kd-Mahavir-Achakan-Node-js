import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';

import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';
import Select from '../ui/Select.jsx';
import { reportsApi } from '../../lib/api/reports.js';
import { toast } from '../../stores/uiStore.js';
import { buildBillBookRegisterPdf, groupBillBookNumbers } from '../../utils/billBookRegister.js';

const GROUP_OPTIONS = [
  { value: 'pickup_date', label: 'Delivery date' },
  { value: 'booking_date', label: 'Booking date' },
];

const ORDER_OPTIONS = [
  { value: 'number', label: 'Bill book no (ascending)' },
  { value: 'delivery', label: 'Delivery date & time' },
];

const LAYOUT_OPTIONS = [
  { value: 'by_date', label: 'Date-wise' },
  { value: 'none', label: 'One list' },
];

/**
 * Date-wise list of paper bill-book numbers (like the shop's register), with print/PDF.
 */
const BillBookPrintModal = ({ isOpen, onClose, defaultFrom = '', defaultTo = '' }) => {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [dateField, setDateField] = useState('pickup_date');
  const [order, setOrder] = useState('number');
  const [layout, setLayout] = useState('by_date');
  const [includeCancelled, setIncludeCancelled] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFrom(defaultFrom);
    setTo(defaultTo);
  }, [isOpen, defaultFrom, defaultTo]);

  const ready = isOpen && !!from && !!to && from <= to;
  const query = useQuery({
    queryKey: ['reports', 'bill-book-numbers', from, to, dateField, includeCancelled],
    queryFn: () =>
      reportsApi.billBookNumbers({
        from,
        to,
        date_field: dateField,
        ...(includeCancelled ? { include_cancelled: '1' } : {}),
      }),
    enabled: ready,
  });

  const rows = useMemo(() => query.data?.data?.rows || query.data?.rows || [], [query.data]);
  const groups = useMemo(
    () =>
      groupBillBookNumbers(rows, {
        groupBy: layout === 'none' ? 'none' : dateField,
        order,
      }),
    [rows, layout, dateField, order]
  );

  const pdfOptions = () => ({
    title: 'Bill book numbers',
    subtitle: `${GROUP_OPTIONS.find((o) => o.value === dateField)?.label} ${from} to ${to} · ${
      rows.length
    } bill(s) · ${ORDER_OPTIONS.find((o) => o.value === order)?.label}`,
  });

  const run = async (mode) => {
    if (!groups.length) {
      toast.warning('No bill book numbers for these dates');
      return;
    }
    const doc = buildBillBookRegisterPdf(groups, pdfOptions());
    if (mode === 'print') {
      const { printJsPdfDoc } = await import('../../utils/tablePdf.js');
      printJsPdfDoc(doc, 'Bill book numbers');
      return;
    }
    doc.save(`bill_book_numbers_${from}_${to}.pdf`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      title="Bill book numbers"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="secondary" icon={Download} disabled={!groups.length} onClick={() => run('download')}>
            Export PDF
          </Button>
          <Button icon={Printer} disabled={!groups.length} onClick={() => run('print')}>
            Print
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input
          label="To"
          type="date"
          panelAlign="end"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
        <Select
          label="Date"
          value={dateField}
          onChange={(e) => setDateField(e.target.value)}
          options={GROUP_OPTIONS}
        />
        <Select
          label="Order"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          options={ORDER_OPTIONS}
        />
        <Select
          label="Layout"
          value={layout}
          onChange={(e) => setLayout(e.target.value)}
          options={LAYOUT_OPTIONS}
        />
      </div>
      <label className="mt-2 inline-flex items-center gap-1.5 text-xs text-gray-700 select-none">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-brand"
          checked={includeCancelled}
          onChange={(e) => setIncludeCancelled(e.target.checked)}
        />
        Include cancelled bookings
      </label>

      <div className="mt-3 max-h-[50vh] overflow-auto rounded-md border border-gray-200">
        {!ready ? (
          <div className="px-3 py-6 text-center text-xs text-gray-500">Pick a from and to date.</div>
        ) : query.isLoading ? (
          <div className="px-3 py-6 text-center text-xs text-gray-500">Loading…</div>
        ) : query.isError ? (
          <div className="px-3 py-6 text-center text-xs text-red-600">
            {query.error?.response?.data?.error?.message || 'Could not load bill book numbers'}
          </div>
        ) : groups.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-gray-500">
            No bookings with a bill book number in these dates.
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.key} className="border-b border-gray-100 px-3 py-2 last:border-b-0">
              <div className="text-xs font-bold text-gray-900">
                {g.label} <span className="font-normal text-gray-500">({g.numbers.length})</span>
              </div>
              <div className="mt-0.5 break-words font-mono text-sm text-gray-800">
                {g.numbers.join(', ')}
              </div>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
};

BillBookPrintModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  defaultFrom: PropTypes.string,
  defaultTo: PropTypes.string,
};

export default BillBookPrintModal;
