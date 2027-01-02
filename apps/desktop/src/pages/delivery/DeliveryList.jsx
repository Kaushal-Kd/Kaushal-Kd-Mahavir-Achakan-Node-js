import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ACTIONS,
  deliveryListDefaultStatusesCsv,
  deliveryPendingStatusesCsv,
  formatCurrency,
  formatDate,
  formatOrderTime,
  MODULES,
  hasPermission,
  resolveOrderContactPhone1,
  toLocalISODate,
} from '@wrs/shared';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  FileText,
  Pencil,
  Printer,
  ScrollText,
  Search,
  Truck,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import BookingBillLink from '../../components/booking/BookingBillLink.jsx';
import DamageReplacementBadge from '../../components/booking/DamageReplacementBadge.jsx';
import NextBookingColumnCell from '../../components/booking/NextBookingColumnCell.jsx';
import BookingLogsModal from '../../components/booking/BookingLogsModal.jsx';
import HandoverTimesModal from '../../components/booking/HandoverTimesModal.jsx';
import CompactOrderFilters from '../../components/list/CompactOrderFilters.jsx';
import BillBookPrintModal from '../../components/reports/BillBookPrintModal.jsx';
import { buildDeliveryProductNotesColumn } from '../../components/reports/ItemStageNotesColumns.jsx';
import ListPdfToolbarButtons from '../../components/reports/ListPdfToolbarButtons.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import SmartImage from '../../components/ui/SmartImage.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import TableColumnPicker from '../../components/ui/TableColumnPicker.jsx';
import { useApplyDashboardListDateFilters } from '../../hooks/useDashboardListDateDefaults.js';
import { useDataTableColumns } from '../../hooks/useDataTableColumns.js';
import {
  buildAccessoryQtyColumn,
  buildCustomerAddressColumn,
  buildPendingAmountColumn,
  buildProductQtyColumn,
} from '../../lib/listOrderColumns.jsx';
import {
  buildBookingDateTimeColumn,
  buildDeliveredReturnedColumns,
} from '../../lib/listTimestampColumns.js';
import { ordersApi } from '../../lib/api/orders.js';
import { getRowStageSelectOptions, isCompletedHandoverStage, stageFromOrderStatus } from '../../lib/orderListStage.js';
import { buildOrdersListSortParam, ORDER_LIST_SORT_FIELDS } from '../../lib/listOrderSort.js';
import { DEFAULT_TABLE_PER_PAGE } from '../../lib/tablePerPage.js';
import { buildDeliveryPdfColumnsFromView } from '../../lib/deliveryPdfColumns.js';
import {
  expandOrdersToProductWiseRows,
  filterProductWiseRows,
} from '../../lib/listProductWiseRows.js';
import { bookingAlertRowClass } from '../../lib/damageReplacementAlert.js';
import { isDrillToday, syncDateParam } from '../../lib/orderListDrillDown.js';
import { useAuthStore } from '../../stores/authStore.js';
import { toast } from '../../stores/uiStore.js';
import { downloadBill, printBill } from '../../utils/printBill.js';
import CancelSummaryModal from '../booking/CancelSummaryModal.jsx';
import { BookingListNextBookingAlert } from '../booking/ChecklistNextBookingAlert.jsx';
import {
  checklistRowWarningClass,
  orderHasNextBookingAlert,
} from '../booking/checklistNextBookingAlertUtils.js';
import DeliverySettlementModal from '../booking/DeliverySettlementModal.jsx';
import ItemsChecklistModal from '../booking/ItemsChecklistModal.jsx';
import LineTypeTag from '../booking/LineTypeTag.jsx';
import ReturnSettlementModal from '../booking/ReturnSettlementModal.jsx';
import SettlementModal from '../booking/SettlementModal.jsx';
import TransactionsModal from '../booking/TransactionsModal.jsx';
import { buildBillBookNoColumn } from '../../lib/billBookNoColumn.js';

const CHECKLIST_STAGE_OPTIONS = [
  { value: 'booked', label: 'Booked' },
  { value: 'item_to_collect', label: 'Item to collect' },
  { value: 'prepared', label: 'In Preparation' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'received', label: 'Received' },
];
const CHECKLIST_CANCEL_OPTION = { value: 'cancel', label: 'Cancel' };
const CANCELLED_ROW_STAGE_OPTION = { value: 'cancelled', label: 'Cancelled' };

/** Subtle tint for delivered (and later) rows so pending handovers stay visually primary. */
function completedHandoverRowClass(row) {
  if (!isCompletedHandoverStage(row?.status)) return '';
  return 'completed-handover-row';
}

/** Delivery list "All": every stage from booked through received (cancelled stays out). */
const DELIVERY_LIST_ELIGIBLE_STATUSES = `${deliveryListDefaultStatusesCsv()},partially_returned,returned,closed`;

const DELIVERY_STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'pending_delivery', label: 'Pending delivery' },
  { value: 'booked', label: 'Booked' },
  { value: 'item_to_collect', label: 'Item to collect' },
  { value: 'prepared', label: 'In Preparation' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'received', label: 'Received' },
];
const STATUS_QUERY_MAP = {
  booked: { statuses: 'booked,pending,confirmed,draft' },
  item_to_collect: { status: 'item_to_collect' },
  prepared: { statuses: 'in_preparation,ready_for_delivery' },
  delivered: { status: 'delivered' },
  received: { statuses: 'received,partially_returned,returned,closed' },
  /** Not handed over yet; same statuses the dashboard counts. */
  pending_delivery: { statuses: deliveryPendingStatusesCsv() },
};

const DELIVERY_STATUS_FILTER_KEYS = new Set([
  '',
  'booked',
  'item_to_collect',
  'prepared',
  'delivered',
  'received',
  'pending_delivery',
]);

const DELIVERY_LIST_DEFAULT_HIDDEN = [
  'pickup_number',
  'customer_whatsapp',
  'delivery_time',
  'return_time',
];

const BUCKET_QUERY_KEYS = new Set(['today', 'upcoming', 'overdue']);

const DeliveryList = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const todayIso = toLocalISODate();
  const drillToday = isDrillToday(searchParams);
  const bucket = BUCKET_QUERY_KEYS.has(searchParams.get('bucket') || '')
    ? searchParams.get('bucket')
    : '';
  const initStatusRaw = searchParams.get('status') || '';
  const initStatus = DELIVERY_STATUS_FILTER_KEYS.has(initStatusRaw) ? initStatusRaw : '';
  const [pickupFrom, setPickupFrom] = useState(() => {
    const from = searchParams.get('from');
    if (from) return from;
    if (bucket === 'today') return todayIso;
    return '';
  });
  const [pickupTo, setPickupTo] = useState(() => {
    const to = searchParams.get('to');
    if (to) return to;
    if (bucket === 'today') return todayIso;
    return '';
  });
  const [statusSel, setStatusSel] = useState(initStatus);
  const initSortBy = searchParams.get('sort_by') || 'pickup_date';
  const [sortBy, setSortBy] = useState(
    ORDER_LIST_SORT_FIELDS.has(initSortBy) ? initSortBy : 'pickup_date'
  );

  useApplyDashboardListDateFilters({
    preset: 'pending_delivery',
    setDateFrom: setPickupFrom,
    setDateTo: setPickupTo,
    syncUrl: true,
  });
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [checklistOrderId, setChecklistOrderId] = useState(null);
  const [cancelOrderId, setCancelOrderId] = useState(null);
  const [handoverTarget, setHandoverTarget] = useState(null);
  const [settlementOrderId, setSettlementOrderId] = useState(null);
  const [deliverySettlementOrderId, setDeliverySettlementOrderId] = useState(null);
  const [deliveryStageUpdates, setDeliveryStageUpdates] = useState(null);
  const [deliveryStageDraftAfter, setDeliveryStageDraftAfter] = useState(null);
  const [returnSettlementOrderId, setReturnSettlementOrderId] = useState(null);
  const [returnStageUpdates, setReturnStageUpdates] = useState(null);
  const [returnStageDraftAfter, setReturnStageDraftAfter] = useState(null);
  const [returnConditionUpdates, setReturnConditionUpdates] = useState(null);
  const [transactionsOrderId, setTransactionsOrderId] = useState(null);
  const [logsTarget, setLogsTarget] = useState(null);
  const [printLoadingId, setPrintLoadingId] = useState(null);
  const [productWise, setProductWise] = useState(false);
  const [printSlip, setPrintSlip] = useState(false);
  const [billBookPrintOpen, setBillBookPrintOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_TABLE_PER_PAGE);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const canEditBooking = hasPermission(user, MODULES.BOOKING, ACTIONS.EDIT);
  const canViewLogs = hasPermission(user, MODULES.AUDIT_LOGS, ACTIONS.VIEW);

  useEffect(() => {
    const hasUrlFilters =
      searchParams.has('from') ||
      searchParams.has('to') ||
      searchParams.has('status') ||
      searchParams.has('drill') ||
      searchParams.has('bucket');
    if (!hasUrlFilters) return;

    const from = searchParams.get('from') || '';
    const to = searchParams.get('to') || '';
    setPickupFrom(from);
    setPickupTo(to);
    const statusRaw = searchParams.get('status') || '';
    if (DELIVERY_STATUS_FILTER_KEYS.has(statusRaw)) {
      setStatusSel(statusRaw);
    }
  }, [searchParams]);

  const handlePickupFromChange = (value) => {
    setPage(1);
    setPickupFrom(value);
    setSearchParams(syncDateParam(searchParams, 'from', value), { replace: true });
  };

  const handlePickupToChange = (value) => {
    setPage(1);
    setPickupTo(value);
    setSearchParams(syncDateParam(searchParams, 'to', value), { replace: true });
  };

  const listParams = useMemo(() => {
    const hasExplicitDates = Boolean(pickupFrom || pickupTo);
    const p = {
      date_field: 'pickup_date',
      page,
      per_page: perPage,
      lean: 1,
      with_product_notes: 1,
      sort: buildOrdersListSortParam(sortBy, 'pickup_date'),
      sort_by: sortBy,
      ...(search ? { search } : {}),
      ...(!hasExplicitDates && bucket ? { bucket } : {}),
      ...(pickupFrom ? { from: pickupFrom } : {}),
      ...(pickupTo ? { to: pickupTo } : {}),
      ...(productWise || printSlip ? { with_items: 1 } : {}),
    };
    if (statusSel && STATUS_QUERY_MAP[statusSel]) {
      Object.assign(p, STATUS_QUERY_MAP[statusSel]);
    } else if (!drillToday) {
      Object.assign(p, { statuses: DELIVERY_LIST_ELIGIBLE_STATUSES });
    }
    return p;
  }, [
    bucket,
    drillToday,
    pickupFrom,
    pickupTo,
    search,
    statusSel,
    productWise,
    printSlip,
    page,
    perPage,
    sortBy,
  ]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['delivery', listParams],
    queryFn: () => ordersApi.list(listParams),
  });

  const sortedRows = useMemo(() => {
    const rows = Array.isArray(data?.data) ? data.data : [];
    if (!productWise) return rows;
    return filterProductWiseRows(expandOrdersToProductWiseRows(rows), search);
  }, [data?.data, productWise, search]);

  const productLineCount = useMemo(() => {
    if (!productWise) return null;
    return sortedRows.length;
  }, [productWise, sortedRows.length]);

  const refineClear = !pickupFrom && !pickupTo && !statusSel && sortBy === 'pickup_date';
  const clearRefine = () => {
    setPickupFrom('');
    setPickupTo('');
    setStatusSel('');
    setSortBy('pickup_date');
    setPage(1);
  };

  const listMeta = data?.meta;

  useEffect(() => {
    setPage(1);
  }, [pickupFrom, pickupTo, statusSel, search, bucket, sortBy, productWise]);

  const allColumns = [
    {
      key: 'status',
      header: 'Status',
      className: 'text-xs',
      render: (r) => {
        const selectedStage = stageFromOrderStatus(r.status);
        const isCancelled = r.status === 'cancelled';
        const stageClass = isCancelled
          ? 'border-red-300 bg-red-50 text-red-700'
          : selectedStage === 'delivered'
            ? 'border-green-500 bg-green-100 text-green-900'
            : selectedStage === 'received'
              ? 'border-gray-300 bg-gray-50 text-gray-700'
              : selectedStage === 'booked'
                ? 'border-yellow-300 bg-yellow-50 text-yellow-800'
                : 'border-brand/40 bg-brand-light/40 text-brand';
        const rowOptions = getRowStageSelectOptions(selectedStage, {
          stageOptions: CHECKLIST_STAGE_OPTIONS,
          cancelOption: CHECKLIST_CANCEL_OPTION,
          cancelledOption: CANCELLED_ROW_STAGE_OPTION,
        });
        return (
          <div className="flex items-center gap-1.5">
            <select
              className={`rounded px-1 py-0.5 h-7 text-[11px] ${stageClass}`}
              value={selectedStage}
              disabled={isCancelled}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const next = e.target.value;
                if (!next) return;
                const orderId = r.order_id || r.id;
                if (next === 'cancel') {
                  setCancelOrderId(orderId);
                  return;
                }
                setChecklistOrderId(orderId);
              }}
            >
              {rowOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        );
      },
    },
    {
      key: 'order_number',
      header: 'Booking No',
      className: 'text-xs whitespace-nowrap',
      render: (r) => (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-gray-900">
          <BookingBillLink orderId={r.order_id || r.id}>{r.order_number || '—'}</BookingBillLink>
          <DamageReplacementBadge row={r} />
          {orderHasNextBookingAlert(r) ? (
            <BookingListNextBookingAlert
              alerts={r.next_booking_alerts}
              returnTo="/delivery"
              returnLabel="Delivery"
            />
          ) : null}
        </span>
      ),
    },
    buildBillBookNoColumn(),
    ...(productWise
      ? [
          {
            key: 'product_image',
            header: '',
            columnPickerLabel: 'Image',
            locked: true,
            width: 52,
            className: 'text-xs',
            render: (r) => (
              <SmartImage
                src={r.product_image}
                alt={r.product_name || 'Product'}
                className="w-10 h-10 rounded border border-gray-200 bg-white object-contain shrink-0"
              />
            ),
          },
          {
            key: 'product_code',
            header: 'Code',
            locked: true,
            className: 'text-xs whitespace-nowrap',
            render: (r) => (
              <span className="font-mono text-xs text-gray-800">{r.product_code || '—'}</span>
            ),
          },
          {
            key: 'product_name',
            header: 'Product',
            columnPickerLabel: 'Product Name',
            locked: true,
            className: 'text-xs',
            render: (r) => <span className="text-xs text-gray-900">{r.product_name || '—'}</span>,
          },
          {
            key: 'product_type',
            header: 'Type',
            locked: true,
            className: 'text-xs whitespace-nowrap',
            render: (r) => <LineTypeTag type={r.product_type} compact />,
          },
          {
            key: 'product_qty',
            header: 'Qty',
            align: 'right',
            className: 'text-xs',
            render: (r) => <span className="tabular-nums">{Number(r.product_qty || 0)}</span>,
          },
        ]
      : []),
    {
      key: 'nearest_next_booking',
      header: 'next booking',
      columnPickerLabel: 'next booking',
      className: 'text-xs whitespace-nowrap',
      render: (r) => (
        <NextBookingColumnCell
          alerts={r.next_booking_alerts}
          returnTo="/delivery"
          returnLabel="Delivery"
        />
      ),
    },
    {
      key: 'pickup_name',
      header: 'Name',
      className: 'text-xs',
      render: (r) => (
        <span className="text-xs text-gray-900">{r.customer_name || r.pickup_name || '—'}</span>
      ),
    },
    {
      key: 'reference_name',
      header: 'Reference Name',
      columnPickerLabel: 'Reference Name',
      className: 'text-xs',
      render: (r) => <span className="text-xs text-gray-900">{r.reference_name || '—'}</span>,
    },
    {
      key: 'pickup_number',
      header: 'Customer No',
      columnPickerLabel: 'Customer No.',
      render: (r) => (
        <span className="font-mono text-xs">{resolveOrderContactPhone1(r) || '—'}</span>
      ),
    },
    buildCustomerAddressColumn(),
    {
      key: 'customer_whatsapp',
      header: 'WhatsApp',
      columnPickerLabel: 'WhatsApp Number',
      render: (r) => <span className="font-mono text-xs">{r.customer_whatsapp || '—'}</span>,
    },
    {
      key: 'rent_total',
      header: 'Rent',
      align: 'right',
      className: 'text-xs',
      render: (r) => {
        const subtotal = Number(r.subtotal ?? 0);
        const discount = Number(r.discount_total ?? 0);
        return formatCurrency(Math.max(0, subtotal - discount));
      },
    },
    {
      key: 'paid_amount',
      header: 'Advanced',
      align: 'right',
      className: 'text-xs',
      render: (r) => formatCurrency(r.paid_amount),
    },
    buildPendingAmountColumn(),
    {
      key: 'security',
      header: 'Security',
      className: 'text-xs',
      render: (r) => {
        const expected = Number(r.deposit_amount || 0);
        const isReturned = !!r.deposit_returned;
        const isPaid = !!r.paid_security_amt || !!r.deposit_received;
        if (expected <= 0) return <span className="text-gray-500">No deposit</span>;
        return (
          <div className="flex items-center gap-1">
            <span className="font-medium">{formatCurrency(expected)}</span>
            <Badge tone={isReturned ? 'gray' : isPaid ? 'green' : 'yellow'}>
              {isReturned ? 'Returned' : isPaid ? 'Paid' : 'Unpaid'}
            </Badge>
          </div>
        );
      },
    },
    {
      key: 'delivery_remark',
      header: 'Delivery Remark',
      className: 'text-xs',
      render: (r) => {
        const t = String(r.delivery_remark || '').trim();
        return <span className="text-xs text-gray-700">{t || '—'}</span>;
      },
    },
    buildProductQtyColumn(),
    buildAccessoryQtyColumn(),
    buildDeliveryProductNotesColumn(),
    buildBookingDateTimeColumn(),
    {
      key: 'pickup_date',
      header: 'Pickup Date',
      className: 'text-xs',
      render: (r) => formatDate(r.pickup_date),
    },
    {
      key: 'return_date',
      header: 'Return Date',
      columnPickerLabel: 'Return Date',
      className: 'text-xs',
      render: (r) => formatDate(r.return_date),
    },
    {
      key: 'delivery_time',
      header: 'Delivery Time',
      columnPickerLabel: 'Delivery Time',
      className: 'text-xs whitespace-nowrap',
      render: (r) => formatOrderTime(r.delivery_time),
    },
    {
      key: 'return_time',
      header: 'Return Time',
      columnPickerLabel: 'Return Time',
      className: 'text-xs whitespace-nowrap',
      render: (r) => formatOrderTime(r.return_time),
    },
    ...buildDeliveredReturnedColumns({
      onEdit: canEditBooking
        ? (r) =>
            setHandoverTarget({
              id: r.order_id || r.id,
              order_number: r.order_number,
              delivered_at: r.delivered_at ?? null,
              returned_at: r.returned_at ?? null,
            })
        : undefined,
    }),
    {
      key: 'actions',
      header: 'Action',
      locked: true,
      width: 210,
      className: 'whitespace-nowrap text-xs',
      render: (r) => {
        const cancelled = r.status === 'cancelled';
        const orderId = r.order_id || r.id;
        const orderLabel = r.order_number || r.bill_no || '';
        const busy = printLoadingId === orderId;
        return (
          <div
            className="inline-flex items-stretch gap-0 whitespace-nowrap [&>*]:m-0"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
          >
            {canEditBooking ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={Pencil}
                iconOnly
                className="rounded-none bg-brand-light/60 text-brand hover:bg-brand-light"
                title="Edit"
                aria-label="Edit booking"
                onClick={() => navigate(`/booking/${orderId}/edit`)}
              />
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ClipboardCheck}
              iconOnly
              className="rounded-none bg-yellow-50 text-yellow-700 hover:bg-yellow-100"
              title="Items checklist"
              aria-label="Items checklist"
              disabled={cancelled}
              onClick={() => setChecklistOrderId(orderId)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Printer}
              iconOnly
              className="rounded-none bg-green-50 text-green-700 hover:bg-green-100"
              title="Print invoice"
              aria-label="Print invoice"
              loading={busy}
              disabled={busy}
              onClick={async () => {
                setPrintLoadingId(orderId);
                try {
                  const { data: order } = await ordersApi.get(orderId);
                  await printBill(order);
                } catch (err) {
                  toast.error(
                    err?.response?.data?.message || err?.message || 'Could not print invoice'
                  );
                } finally {
                  setPrintLoadingId(null);
                }
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Download}
              iconOnly
              className="rounded-none bg-gray-100 text-gray-700 hover:bg-gray-200"
              title="Download invoice"
              aria-label="Download invoice"
              loading={busy}
              disabled={busy}
              onClick={async () => {
                setPrintLoadingId(orderId);
                try {
                  const { data: order } = await ordersApi.get(orderId);
                  await downloadBill(order);
                  toast.success('Invoice downloaded');
                } catch (err) {
                  toast.error(
                    err?.response?.data?.message || err?.message || 'Could not download invoice'
                  );
                } finally {
                  setPrintLoadingId(null);
                }
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={FileText}
              iconOnly
              className="rounded-none bg-gray-50 text-gray-700 hover:bg-gray-100"
              title="Transactions"
              aria-label="Transactions"
              onClick={() => setTransactionsOrderId(orderId)}
            />
            {canViewLogs ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ScrollText}
                iconOnly
                className="rounded-none bg-brand-light/50 text-brand hover:bg-brand-light"
                title="View change logs"
                aria-label="View booking logs"
                onClick={() => setLogsTarget({ id: orderId, order_number: orderLabel })}
              />
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Wallet}
              iconOnly
              className="rounded-none bg-red-50 text-red-700 hover:bg-red-100"
              title="Settlement"
              aria-label="Settlement"
              disabled={cancelled}
              onClick={() => setSettlementOrderId(orderId)}
            />
          </div>
        );
      },
    },
  ];

  const { visibleColumns, pickerProps } = useDataTableColumns('delivery', allColumns, {
    defaultHidden: DELIVERY_LIST_DEFAULT_HIDDEN,
  });

  // The PDF prints exactly the columns ticked on screen (same order).
  const deliveryPdfLayout = useMemo(
    () => buildDeliveryPdfColumnsFromView(visibleColumns),
    [visibleColumns]
  );
  const pdfExportColumns = deliveryPdfLayout.columns;

  const buildListTablePdfMeta = (rowCount) => {
    const statusLabel =
      statusSel === 'pending_delivery'
        ? 'Pending delivery'
        : DELIVERY_STATUS_OPTIONS.find((o) => o.value === statusSel)?.label || 'All statuses';
    return {
      pdfColumns: pdfExportColumns,
      pdfOptions: {
        orientation: deliveryPdfLayout.orientation,
        title: 'Delivery / Handover',
        subtitle: `Pickup ${pickupFrom || '—'} to ${pickupTo || '—'} · ${statusLabel} · ${
          productWise ? (productLineCount ?? rowCount) : rowCount
        } row(s)${productWise ? ' · Product wise' : ''}`,
      },
      stamp: `${pickupFrom || 'all'}_${pickupTo || 'all'}`,
    };
  };

  const loadDeliveryPdfRows = async () => {
    const wantsLines = pdfExportColumns.some((c) => c.key === 'line_details');
    if (!wantsLines) return sortedRows;
    if (
      sortedRows.every(
        (row) => Array.isArray(row.items) || row._row_kind === 'product'
      )
    ) {
      return sortedRows;
    }
    const resp = await ordersApi.list({ ...listParams, with_items: 1 });
    const rows = Array.isArray(resp?.data) ? resp.data : [];
    if (!productWise) return rows.length ? rows : sortedRows;
    const expanded = filterProductWiseRows(expandOrdersToProductWiseRows(rows), search);
    return expanded.length ? expanded : sortedRows;
  };

  const runTableListPdf = async (mode) => {
    if (!sortedRows.length) {
      toast.warning(mode === 'print' ? 'No rows to print' : 'No rows to export');
      return;
    }
    if (!pdfExportColumns.length) {
      toast.warning('Select at least one printable column under Columns');
      return;
    }
    setExportBusy(true);
    try {
      const rows = await loadDeliveryPdfRows();
      const { pdfColumns, pdfOptions, stamp } = buildListTablePdfMeta(rows.length);
      if (mode === 'print') {
        const { printTablePdf } = await import('../../utils/tablePdf.js');
        printTablePdf(pdfColumns, rows, pdfOptions);
      } else {
        const { downloadTablePdf } = await import('../../utils/tablePdf.js');
        downloadTablePdf(`delivery_${stamp}.pdf`, pdfColumns, rows, pdfOptions);
        toast.success('PDF downloaded');
      }
    } catch (err) {
      toast.error(err?.message || (mode === 'print' ? 'Could not print' : 'Could not export PDF'));
    } finally {
      setExportBusy(false);
    }
  };

  const runProductWiseSlips = async (mode = 'download') => {
    if (!sortedRows.length) {
      toast.warning(mode === 'print' ? 'No rows to print' : 'No rows to export');
      return;
    }
    const stamp = `${pickupFrom || 'all'}_${pickupTo || 'all'}`;

    setExportBusy(true);
    try {
      const { buildProductTokenSlipTargets } = await import('../../lib/deliverySlipFormat.js');
      const slipTargets = buildProductTokenSlipTargets(sortedRows);
      if (!slipTargets.length) {
        toast.warning('No slips to export');
        return;
      }
      if (slipTargets.some((o) => !Array.isArray(o.items) || !o.items.length)) {
        toast.warning('Loading booking lines… Try again in a moment.');
        return;
      }
      if (mode === 'print') {
        const { printDeliverySlipPdf } = await import('../../utils/deliverySlipPdf.js');
        await printDeliverySlipPdf(slipTargets, 'Delivery — Print slips');
        toast.success('Opening product-wise print slips…');
      } else {
        const { downloadDeliverySlipPdf } = await import('../../utils/deliverySlipPdf.js');
        await downloadDeliverySlipPdf(`delivery_slips_${stamp}_product_wise.pdf`, slipTargets);
        toast.success('Product-wise print slips downloaded');
      }
    } catch (err) {
      toast.error(
        err?.message || (mode === 'print' ? 'Could not print slips' : 'Could not export PDF')
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handlePrint = () => {
    if (printSlip) {
      runProductWiseSlips('print');
      return;
    }
    runTableListPdf('print');
  };

  const exportPdf = async () => {
    if (!sortedRows.length) {
      toast.warning('No rows to export');
      return;
    }

    if (printSlip) {
      runProductWiseSlips('download');
      return;
    }

    await runTableListPdf('download');
  };

  return (
    <>
      <PageHeader
        title="Delivery / Handover"
        description="Orders waiting to be handed over, shown earliest first. Delivered and later stages use a light green row so pending handovers stay easy to scan."
      />

      <div className="card p-1.5 mb-2 flex flex-wrap items-center gap-1.5">
        <Search size={14} className="text-gray-400 shrink-0" />
        <input
          className="flex-1 min-w-[8rem] outline-none text-xs phone:h-9 phone:basis-[calc(100%-2rem)] phone-wide:basis-40"
          placeholder={
            productWise
              ? 'Search order #, name, phone, product name, code…'
              : 'Search order #, name, phone, whatsapp…'
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-gray-200 bg-white text-[11px] text-gray-700 cursor-pointer hover:bg-gray-50 select-none">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-brand"
            checked={productWise}
            onChange={(e) => {
              setProductWise(e.target.checked);
              setPage(1);
            }}
          />
          Product wise
        </label>
        <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-gray-200 bg-white text-[11px] text-gray-700 cursor-pointer hover:bg-gray-50 select-none">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-brand"
            checked={printSlip}
            onChange={(e) => setPrintSlip(e.target.checked)}
          />
          Print slip
        </label>
        <TableColumnPicker {...pickerProps} />
        <Button
          variant="secondary"
          size="sm"
          icon={BookOpen}
          onClick={() => setBillBookPrintOpen(true)}
          title="Date-wise bill book numbers — print or PDF"
        >
          Bill book
        </Button>
        <ListPdfToolbarButtons
          busy={exportBusy}
          disabled={isLoading || sortedRows.length === 0}
          onPrint={handlePrint}
          onExport={exportPdf}
        />
      </div>

      <CompactOrderFilters
        variant="delivery"
        sortBy={sortBy}
        onSortByChange={(v) => {
          setSortBy(v);
          setPage(1);
        }}
        dateFrom={pickupFrom}
        dateTo={pickupTo}
        onDateFromChange={handlePickupFromChange}
        onDateToChange={handlePickupToChange}
        status={statusSel}
        onStatusChange={setStatusSel}
        statusOptions={DELIVERY_STATUS_OPTIONS}
        onClear={clearRefine}
        disabledClear={refineClear}
      />

      <DataTable
        columns={visibleColumns}
        rows={sortedRows}
        loading={isLoading || (productWise && isFetching)}
        rowKey="id"
        getRowClassName={(row) =>
          [
            completedHandoverRowClass(row),
            bookingAlertRowClass(row, checklistRowWarningClass(orderHasNextBookingAlert(row))),
          ]
            .filter(Boolean)
            .join(' ')
        }
        onRowClick={(r) => navigate(`/booking/${r.order_id || r.id}`)}
        emptyTitle="Nothing scheduled"
        emptyMessage="Nothing to deliver for the selected filters."
        visibleCount={productWise ? productLineCount : sortedRows.length}
        totalCount={productWise ? productLineCount : (listMeta?.total ?? 0)}
        page={listMeta?.page ?? page}
        totalPages={listMeta?.total_pages ?? 1}
        countLabel={productWise ? 'products' : 'deliveries'}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
        disablePrevious={page <= 1}
        disableNext={page >= (listMeta?.total_pages ?? 1)}
        perPage={perPage}
        onPerPageChange={(n) => {
          setPage(1);
          setPerPage(n);
        }}
      />
      <SettlementModal
        isOpen={Boolean(settlementOrderId)}
        orderId={settlementOrderId}
        onClose={() => {
          setSettlementOrderId(null);
          setChecklistOrderId(null);
        }}
      />
      <DeliverySettlementModal
        isOpen={Boolean(deliverySettlementOrderId)}
        orderId={deliverySettlementOrderId}
        stageUpdates={deliveryStageUpdates}
        stageDraftAfter={deliveryStageDraftAfter}
        onClose={() => {
          setDeliverySettlementOrderId(null);
          setDeliveryStageUpdates(null);
          setDeliveryStageDraftAfter(null);
          setChecklistOrderId(null);
        }}
      />
      <ReturnSettlementModal
        isOpen={Boolean(returnSettlementOrderId)}
        orderId={returnSettlementOrderId}
        stageUpdates={returnStageUpdates}
        stageDraftAfter={returnStageDraftAfter}
        conditionUpdates={returnConditionUpdates}
        onClose={() => {
          setReturnSettlementOrderId(null);
          setReturnStageUpdates(null);
          setReturnStageDraftAfter(null);
          setReturnConditionUpdates(null);
        }}
        onSuccess={() => {
          setReturnSettlementOrderId(null);
          setReturnStageUpdates(null);
          setReturnStageDraftAfter(null);
          setReturnConditionUpdates(null);
          setChecklistOrderId(null);
        }}
      />
      <ItemsChecklistModal
        isOpen={Boolean(checklistOrderId)}
        orderId={checklistOrderId}
        onClose={() => setChecklistOrderId(null)}
        onRequireSettlement={(orderId, meta) => {
          if (meta?.settlementKind === 'delivery') {
            setDeliverySettlementOrderId(orderId);
            setDeliveryStageUpdates(meta?.stageUpdates ?? null);
            setDeliveryStageDraftAfter(meta?.stageDraftAfter ?? null);
          } else if (meta?.settlementKind === 'return') {
            setReturnSettlementOrderId(orderId);
            setReturnStageUpdates(meta?.stageUpdates ?? null);
            setReturnStageDraftAfter(meta?.stageDraftAfter ?? null);
            setReturnConditionUpdates(meta?.conditionUpdates ?? null);
          } else {
            setSettlementOrderId(orderId);
          }
        }}
      />
      <BillBookPrintModal
        isOpen={billBookPrintOpen}
        onClose={() => setBillBookPrintOpen(false)}
        defaultFrom={pickupFrom || ''}
        defaultTo={pickupTo || ''}
      />
      <TransactionsModal
        isOpen={Boolean(transactionsOrderId)}
        orderId={transactionsOrderId}
        onClose={() => setTransactionsOrderId(null)}
      />

      <BookingLogsModal
        isOpen={Boolean(logsTarget)}
        orderId={logsTarget?.id}
        billNo={logsTarget?.order_number}
        onClose={() => setLogsTarget(null)}
      />

      <CancelSummaryModal
        isOpen={Boolean(cancelOrderId)}
        orderId={cancelOrderId}
        onClose={() => setCancelOrderId(null)}
      />

      <HandoverTimesModal order={handoverTarget} onClose={() => setHandoverTarget(null)} />
    </>
  );
};

export default DeliveryList;
