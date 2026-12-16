import { formatCurrency, securityChargeOperationBodySchema, todayIndiaISODate } from '@wrs/shared';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';

import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Select from '../../components/ui/Select.jsx';
import { useSecurityChargeOperations } from '../../hooks/api/useSecurityChargeOperations.js';
import { toast } from '../../stores/uiStore.js';

const KINDS = [
  { value: 'collect', label: 'Collect now (held deposit)' },
  { value: 'retain', label: 'Retain existing booking security' },
  { value: 'refund', label: 'Refund held money' },
  { value: 'release', label: 'Release hold back to booking security' },
  { value: 'settle', label: 'Settle held money as income' },
];

function operationId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

export default function SecurityChargeFundsModal({
  charge,
  paymentAccounts,
  securityAccounts,
  onClose,
}) {
  const { detail, mutation, online } = useSecurityChargeOperations(charge.id, charge.order_id);
  const data = detail.data?.data;
  const [kind, setKind] = useState('collect');
  const [amount, setAmount] = useState('0');
  const [fundingId, setFundingId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [incomeId, setIncomeId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [operationKey, setOperationKey] = useState(operationId);
  // Missing item: 'income' = not found, keep the money; 'refund' = found, give it back.
  const [missingAction, setMissingAction] = useState('income');
  const cashBank = paymentAccounts.filter((row) =>
    ['cash accounts', 'bank accounts'].includes(String(row.account_group || '').toLowerCase())
  );
  const income = paymentAccounts.filter(
    (row) => String(row.account_group || '').toLowerCase() === 'income'
  );
  const missingIncomeFlow = useMemo(() => {
    const condition = String(data?.condition_kind || charge?.condition_kind || '').toLowerCase();
    if (condition === 'missing') return true;
    return /^missing\b/i.test(String(data?.remarks || charge?.remarks || '').trim());
  }, [data?.condition_kind, data?.remarks, charge?.condition_kind, charge?.remarks]);
  const missingRefund = missingIncomeFlow && missingAction === 'refund';
  const effectiveKind = missingIncomeFlow ? (missingRefund ? 'refund' : 'settle') : kind;
  const lots = (data?.funding_lots || []).filter(
    (lot) => Number(lot.available) > 0 && (effectiveKind !== 'release' || lot.kind === 'retain')
  );
  const needsLot = missingIncomeFlow
    ? missingRefund
    : ['refund', 'release', 'settle'].includes(kind);
  const onlyLotId = lots.length === 1 ? String(lots[0].id) : '';
  const onlyLotAvailable = lots.length === 1 ? Number(lots[0].available) : 0;

  useEffect(() => {
    if (!needsLot || fundingId || !onlyLotId) return;
    setFundingId(onlyLotId);
    if (kind === 'settle' && onlyLotAvailable > 0) {
      setAmount((prev) => (Number(prev) > 0 ? prev : String(onlyLotAvailable)));
    }
  }, [needsLot, fundingId, onlyLotId, onlyLotAvailable, kind]);

  useEffect(() => {
    if (!missingRefund || !onlyLotId) return;
    const lot = lots[0];
    setAmount(String(onlyLotAvailable));
    // Default the payout to the account the money came in; the user can change it.
    if (lot.payment_account_id) setAccountId(`payment:${lot.payment_account_id}`);
    else if (lot.security_account_id) setAccountId(`security:${lot.security_account_id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingRefund, onlyLotId, onlyLotAvailable]);

  useEffect(() => {
    if (!missingIncomeFlow || missingRefund) return;
    setKind('settle');
    const held = Number(data?.balances?.held || 0);
    const uncollected = Number(data?.balances?.uncollected || 0);
    const remaining = Math.max(
      0,
      Number(data?.balances?.assessed || charge?.amount || 0) - Number(data?.balances?.settled || 0)
    );
    const next = held + uncollected > 0 ? held + uncollected : remaining;
    if (next > 0) setAmount((prev) => (Number(prev) > 0 ? prev : String(next)));
  }, [missingIncomeFlow, missingRefund, data?.balances, charge?.amount]);

  useEffect(() => {
    if (cashBank.length === 1 && !bankAccountId) setBankAccountId(cashBank[0].id);
  }, [cashBank, bankAccountId]);

  useEffect(() => {
    if (income.length === 1 && !incomeId) setIncomeId(income[0].id);
  }, [income, incomeId]);
  const accountLabel = (lot) =>
    paymentAccounts.find((row) => row.id === lot.payment_account_id)?.name ||
    securityAccounts.find((row) => row.id === lot.security_account_id)?.name ||
    'Original account';
  const payoutOptions = useMemo(
    () => [
      ...cashBank.map((row) => ({ value: `payment:${row.id}`, label: row.name })),
      ...(effectiveKind === 'refund'
        ? securityAccounts.map((row) => ({
            value: `security:${row.id}`,
            label: `Security: ${row.name}`,
          }))
        : []),
    ],
    [cashBank, securityAccounts, effectiveKind]
  );
  const submit = async () => {
    const [family, selectedId] = accountId.split(':');
    const payload = {
      idempotency_key: operationKey,
      kind: effectiveKind,
      amount: Number(amount),
      payment_date: todayIndiaISODate(),
      ...(needsLot && fundingId ? { funding_operation_id: fundingId } : {}),
      ...(['collect', 'refund'].includes(effectiveKind) && selectedId
        ? { [family === 'security' ? 'security_account_id' : 'payment_account_id']: selectedId }
        : {}),
      ...(missingRefund ? { close_charge: true } : {}),
      ...(effectiveKind === 'settle'
        ? {
            income_account_id: incomeId,
            ...(bankAccountId ? { payment_account_id: bankAccountId } : {}),
          }
        : {}),
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
    };
    const parsed = securityChargeOperationBodySchema.safeParse(payload);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    try {
      const result = await mutation.mutateAsync(parsed.data);
      toast.success(
        result.queued
          ? 'Operation queued; balances change after server confirmation'
          : missingRefund
            ? 'Money refunded to the customer and the missing charge closed'
            : missingIncomeFlow
              ? 'Missing charge saved as income'
              : 'Condition funds updated'
      );
      onClose();
    } catch (error) {
      toast.error(
        error?.response?.data?.error?.message || error.message || 'Could not update funds'
      );
    }
  };
  const resetOperation = (value) => {
    setKind(value);
    setAmount('0');
    setFundingId('');
    setAccountId('');
    setIncomeId('');
    setOperationKey(operationId());
  };
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={missingIncomeFlow ? 'Missing item charge' : 'Manage condition funds'}
      size="lg"
      closeOnBackdrop={false}
      closeOnEscape={false}
      showCloseButton={false}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            loading={mutation.isPending}
            disabled={
              !data?.ledger_verified ||
              detail.isLoading ||
              (needsLot && !fundingId) ||
              (missingIncomeFlow && !missingRefund && (!incomeId || !bankAccountId)) ||
              (missingRefund && !accountId)
            }
          >
            {missingRefund ? 'Refund to customer' : missingIncomeFlow ? 'Save as income' : 'Confirm operation'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          {charge.remarks ||
            (charge.condition_kind === 'missing'
              ? 'Missing charge'
              : charge.condition_kind === 'damage'
                ? 'Damage charge'
                : 'Condition charge')}
        </p>
        {!online && (
          <p className="text-sm text-yellow-700">
            Offline: your explicit operation will be queued and validated before changing balances.
          </p>
        )}
        {detail.isError && (
          <p className="text-sm text-red-700">
            Could not load the verified balance. Retry when connected.
          </p>
        )}
        {data && !data.ledger_verified && (
          <p className="text-sm text-yellow-700">
            Legacy charge: collection is unverified. Reconcile it before recording money operations.
          </p>
        )}
        {data?.ledger_verified && data?.balances && (
          <div className="flex flex-wrap gap-4 text-sm">
            <span>Assessed: {formatCurrency(data.balances.assessed)}</span>
            <span>Held: {formatCurrency(data.balances.held)}</span>
            <span>Uncollected: {formatCurrency(data.balances.uncollected)}</span>
            <span>Recognized: {formatCurrency(data.balances.settled)}</span>
          </div>
        )}
        {missingIncomeFlow ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Missing item outcome">
            {[
              { value: 'income', title: 'Item not found', text: 'Keep the money as income' },
              { value: 'refund', title: 'Item found', text: 'Give the money back to the customer' },
            ].map((opt) => (
              <label
                key={opt.value}
                htmlFor={`missing-action-${opt.value}`}
                aria-label={`${opt.title}: ${opt.text}`}
                className={`flex cursor-pointer items-start gap-2 rounded border p-2 text-sm ${
                  missingAction === opt.value ? 'border-brand bg-brand/5' : 'border-gray-200'
                }`}
              >
                <input
                  id={`missing-action-${opt.value}`}
                  type="radio"
                  name="missing-action"
                  className="mt-0.5"
                  checked={missingAction === opt.value}
                  onChange={() => {
                    setMissingAction(opt.value);
                    setAmount('0');
                    setFundingId('');
                    setAccountId('');
                    setOperationKey(operationId());
                  }}
                />
                <span>
                  <span className="block font-medium text-gray-900">{opt.title}</span>
                  <span className="block text-xs text-gray-600">{opt.text}</span>
                </span>
              </label>
            ))}
          </div>
        ) : null}
        {missingRefund ? (
          <>
            <Select
              label="Held money to refund"
              required
              value={fundingId}
              onChange={(event) => {
                setFundingId(event.target.value);
                const lot = lots.find((row) => String(row.id) === event.target.value);
                if (lot) {
                  setAmount(String(lot.available));
                  if (lot.payment_account_id) setAccountId(`payment:${lot.payment_account_id}`);
                  else if (lot.security_account_id) setAccountId(`security:${lot.security_account_id}`);
                }
              }}
              hint={lots.length ? undefined : 'No held money is left on this charge to refund.'}
              options={[
                { value: '', label: 'Select held money' },
                ...lots.map((lot) => ({
                  value: lot.id,
                  label: `${lot.kind === 'retain' ? 'Retained' : 'Collected'} · ${accountLabel(lot)} · ${formatCurrency(lot.available)}`,
                })),
              ]}
            />
            <Input
              label="Refund amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              readOnly
            />
            <p className="-mt-2 text-xs text-gray-500">
              The full held amount is refunded so the charge can be closed.
            </p>
            <Select
              label="Refund from account"
              required
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              hint="Defaults to the account the money was taken in."
              options={[{ value: '', label: 'Select account' }, ...payoutOptions]}
            />
            <p className="text-xs text-gray-600">
              The money goes out of this account as a refund on the booking, and the missing charge
              is closed. Also set the item back to Normal in the booking checklist so it is no longer
              counted as missing.
            </p>
          </>
        ) : missingIncomeFlow ? (
          <>
            <p className="text-sm text-gray-700">
              This missing-item amount is already held. Save it as income if you want it on the
              Income list.
            </p>
            <Input
              label="Amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Select
              label="Bank / cash account"
              required
              value={bankAccountId}
              onChange={(event) => setBankAccountId(event.target.value)}
              options={[
                { value: '', label: 'Select bank or cash account' },
                ...cashBank.map((row) => ({ value: row.id, label: row.name })),
              ]}
            />
            <Select
              label="Income account"
              required
              value={incomeId}
              onChange={(event) => setIncomeId(event.target.value)}
              options={[
                { value: '', label: 'Select income account' },
                ...income.map((row) => ({ value: row.id, label: row.name })),
              ]}
            />
          </>
        ) : (
          <>
            <Select
              label="Operation"
              value={kind}
              onChange={(event) => resetOperation(event.target.value)}
              options={KINDS}
            />
            <Input
              label="Amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            {needsLot && (
              <Select
                label="Original held funds"
                required
                value={fundingId}
                onChange={(event) => setFundingId(event.target.value)}
                hint={
                  lots.length
                    ? undefined
                    : 'No held funds are available to settle. Collect or retain money first.'
                }
                options={[
                  { value: '', label: 'Select held funds' },
                  ...lots.map((lot) => ({
                    value: lot.id,
                    label: `${lot.kind === 'retain' ? 'Retained' : 'Collected'} · ${accountLabel(lot)} · ${formatCurrency(lot.available)}`,
                  })),
                ]}
              />
            )}
            {['collect', 'refund'].includes(kind) && (
              <Select
                label={kind === 'collect' ? 'Collection account' : 'Actual payout account'}
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                options={[{ value: '', label: 'Select account' }, ...payoutOptions]}
              />
            )}
            {kind === 'settle' && (
              <>
                <Select
                  label="Bank / cash account"
                  value={bankAccountId}
                  onChange={(event) => setBankAccountId(event.target.value)}
                  options={[
                    { value: '', label: 'Select bank or cash account' },
                    ...cashBank.map((row) => ({ value: row.id, label: row.name })),
                  ]}
                />
                <Select
                  label="Income account"
                  value={incomeId}
                  onChange={(event) => setIncomeId(event.target.value)}
                  options={[
                    { value: '', label: 'Select income account' },
                    ...income.map((row) => ({ value: row.id, label: row.name })),
                  ]}
                />
                <p className="text-sm text-yellow-700">
                  This recognizes existing held money as income. Already recognized income cannot be
                  refunded here.
                </p>
              </>
            )}
            {kind === 'refund' && (
              <p className="text-xs text-gray-600">
                Refunding returns held money only. Resolve the item condition separately if its
                assessed charge should be cleared.
              </p>
            )}
          </>
        )}
        <Input
          label="Remarks"
          value={remarks}
          maxLength={2000}
          onChange={(event) => setRemarks(event.target.value)}
        />
        <div className="max-h-48 overflow-auto rounded border border-gray-200 p-3 text-xs">
          <p className="mb-2 font-medium">Recorded operations</p>
          {(data?.operations || []).map((operation) => (
            <p key={operation.id}>
              {String(operation.payment_date).slice(0, 10)} · {operation.kind} ·{' '}
              {formatCurrency(operation.amount)}
            </p>
          ))}
          {!data?.operations?.length && (
            <p>
              {data?.ledger_verified
                ? 'No verified money operations recorded.'
                : 'Legacy collection history is unverified.'}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

SecurityChargeFundsModal.propTypes = {
  charge: PropTypes.object.isRequired,
  paymentAccounts: PropTypes.array.isRequired,
  securityAccounts: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
};
