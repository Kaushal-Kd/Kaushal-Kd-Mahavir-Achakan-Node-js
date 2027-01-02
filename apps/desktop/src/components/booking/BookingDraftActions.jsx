import { formatDateTime } from '@wrs/shared';
import { ClipboardList, FilePlus2, Save, Trash2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import Modal from '../ui/Modal.jsx';
import {
  filterDraftsBySearch,
  getActiveDraftId,
  readDraftList,
  removeBookingDraft,
  setActiveDraftId,
} from '../../lib/bookingDraftStorage.js';
import { BOOKING_DRAFTS_CHANGED_EVENT, pullBookingDrafts } from '../../lib/bookingDraftSync.js';
import { clearCustomOrderBookingHandoff } from '../../lib/customOrderBookingHandoff.js';
import { toast } from '../../stores/uiStore.js';

function formatDraftSavedTime(updatedAt) {
  if (!updatedAt) return '';
  return formatDateTime(updatedAt) || '';
}

function BookingDraftAutosaveStatus({ status, savedTimeLabel }) {
  if (status === 'saved') {
    return (
      <span
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-gray-200 bg-white text-gray-600 text-[11px] font-medium"
        aria-live="polite"
      >
        Auto saved
        {savedTimeLabel ? <span className="text-gray-500 tabular-nums">· {savedTimeLabel}</span> : null}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-gray-200 bg-white text-gray-500 text-[11px] font-medium">
      Auto save
    </span>
  );
}

BookingDraftAutosaveStatus.propTypes = {
  status: PropTypes.oneOf(['idle', 'saved']).isRequired,
  savedTimeLabel: PropTypes.string,
};

BookingDraftAutosaveStatus.defaultProps = {
  savedTimeLabel: '',
};

const BookingDraftActions = ({
  mode,
  activeDraftId,
  draftSavedTimeLabel,
  autosaveStatus,
  onSaveDraft,
  onNewDraft,
  onResumeDraft,
  onDeleteDraft,
}) => {
  const navigate = useNavigate();
  const [draftsModalOpen, setDraftsModalOpen] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [draftListTick, setDraftListTick] = useState(0);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftSearch, setDraftSearch] = useState('');

  useEffect(() => {
    const onChanged = () => setDraftListTick((t) => t + 1);
    window.addEventListener(BOOKING_DRAFTS_CHANGED_EVENT, onChanged);
    void pullBookingDrafts();
    return () => window.removeEventListener(BOOKING_DRAFTS_CHANGED_EVENT, onChanged);
  }, []);

  useEffect(() => {
    if (!draftsModalOpen) return undefined;
    setDraftSearch('');
    let cancelled = false;
    setDraftsLoading(true);
    pullBookingDrafts({ force: true }).finally(() => {
      if (!cancelled) setDraftsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [draftsModalOpen]);

  const navigateActiveDraftId = mode === 'navigate' ? getActiveDraftId() : null;

  const navigateSavedTimeLabel = useMemo(() => {
    if (mode !== 'navigate') return '';
    const activeId = getActiveDraftId();
    if (!activeId) return '';
    const row = readDraftList().find((d) => d.id === activeId);
    return formatDraftSavedTime(row?.updatedAt);
  }, [mode, draftListTick, draftsModalOpen]);

  const storedDraftsSorted = useMemo(() => {
    const rows = readDraftList();
    return [...rows].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  }, [draftListTick, draftsModalOpen]);

  const visibleDrafts = useMemo(
    () => filterDraftsBySearch(storedDraftsSorted, draftSearch),
    [storedDraftsSorted, draftSearch]
  );

  const displayActiveDraftId = mode === 'embedded' ? activeDraftId : navigateActiveDraftId;
  const displaySavedTimeLabel =
    mode === 'embedded' ? draftSavedTimeLabel : navigateSavedTimeLabel;

  const handleSaveDraft = useCallback(() => {
    if (mode === 'embedded') {
      onSaveDraft?.();
      return;
    }
    navigate('/booking/new', { state: { manualSaveDraft: Date.now() } });
  }, [mode, navigate, onSaveDraft]);

  const handleNewDraft = useCallback(() => {
    if (mode === 'embedded') {
      onNewDraft?.();
      return;
    }
    navigate('/booking/new', { state: { startNewDraft: Date.now() } });
  }, [mode, navigate, onNewDraft]);

  const handleResumeDraft = useCallback(
    (row) => {
      if (!row?.id) return;
      if (mode === 'embedded') {
        onResumeDraft?.(row);
        setDraftsModalOpen(false);
        setDraftListTick((t) => t + 1);
        return;
      }
      // A pending Quick Bill or custom-order handoff in this tab would otherwise load its own
      // customer on Create Booking instead of the draft that was clicked.
      try {
        sessionStorage.removeItem('wrs.quickBillDraft');
      } catch {
        /* ignore */
      }
      clearCustomOrderBookingHandoff();
      setActiveDraftId(row.id);
      setDraftsModalOpen(false);
      setDraftListTick((t) => t + 1);
      navigate('/booking/new', { state: { resumeDraftId: row.id } });
    },
    [mode, navigate, onResumeDraft]
  );

  const handleDeleteDraft = useCallback(
    (id) => {
      const sid = String(id || '').trim();
      if (!sid) return;
      if (mode === 'embedded') {
        onDeleteDraft?.(sid);
        setDraftListTick((t) => t + 1);
        return;
      }
      removeBookingDraft(sid);
      setDraftListTick((t) => t + 1);
      toast.success('Draft removed');
    },
    [mode, onDeleteDraft]
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {mode === 'embedded' ? (
          <BookingDraftAutosaveStatus status={autosaveStatus} savedTimeLabel={displaySavedTimeLabel} />
        ) : displaySavedTimeLabel ? (
          <span className="text-[11px] text-gray-500 tabular-nums hidden sm:inline">
            Auto saved · {displaySavedTimeLabel}
          </span>
        ) : (
          <span className="text-[11px] text-gray-500 hidden sm:inline">Auto save</span>
        )}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className={mode === 'navigate' ? 'h-8 phone:hidden' : 'h-8'}
          icon={Save}
          onClick={handleSaveDraft}
        >
          Save draft
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8"
          icon={ClipboardList}
          onClick={() => setDraftsModalOpen(true)}
        >
          Drafts
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className={mode === 'navigate' ? 'h-8 phone:hidden' : 'h-8'}
          icon={FilePlus2}
          onClick={handleNewDraft}
        >
          New draft
        </Button>
      </div>

      <Modal
        isOpen={draftsModalOpen}
        onClose={() => setDraftsModalOpen(false)}
        title="Booking drafts"
        size="md"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setDraftsModalOpen(false)}>
            Close
          </Button>
        }
      >
        <p className="text-xs text-gray-600 mb-2 leading-snug">
          Drafts are shared with everyone in this shop and open on any computer. Creating the booking
          removes its draft.{draftsLoading ? ' Refreshing…' : ''} Use{' '}
          <span className="font-medium text-gray-800">New draft</span> to save what you have here and start another
          booking from scratch.
        </p>
        {storedDraftsSorted.length > 0 ? (
          <div className="mb-2">
            <Input
              type="search"
              aria-label="Search drafts"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Search customer, mobile, item, bill book no or who saved it"
            />
            {draftSearch.trim() ? (
              <p className="mt-1 text-[11px] text-gray-500">
                {visibleDrafts.length} of {storedDraftsSorted.length} drafts
              </p>
            ) : null}
          </div>
        ) : null}
        {storedDraftsSorted.length === 0 ? (
          <div className="text-sm text-gray-500 border border-dashed border-gray-200 rounded-md px-3 py-4 text-center">
            No saved drafts yet.
          </div>
        ) : visibleDrafts.length === 0 ? (
          <div className="text-sm text-gray-500 border border-dashed border-gray-200 rounded-md px-3 py-4 text-center">
            No drafts match &quot;{draftSearch.trim()}&quot;.
          </div>
        ) : (
          <div className="max-h-72 overflow-auto divide-y divide-gray-100 border border-gray-200 rounded-md">
            {visibleDrafts.map((d) => (
              <div key={d.id} className="flex items-start justify-between gap-2 px-2 py-2 bg-white">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-gray-900 truncate">{d.title || 'Draft'}</div>
                  <div className="text-[11px] text-gray-500 tabular-nums">
                    {formatDraftSavedTime(d.updatedAt) || '—'}
                    {d.userName ? <span className="ml-1.5">· by {d.userName}</span> : null}
                    {d.dirty ? <span className="ml-1.5 text-yellow-700">· Not synced yet</span> : null}
                    {displayActiveDraftId === d.id ? (
                      <span className="ml-1.5 text-brand font-semibold">· Active</span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button type="button" size="sm" variant="secondary" onClick={() => handleResumeDraft(d)}>
                    Continue
                  </Button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftToDelete({ id: d.id, title: String(d.title || 'Draft').trim() || 'Draft' })
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded border border-gray-200 text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    aria-label="Delete draft"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!draftToDelete}
        onClose={() => setDraftToDelete(null)}
        onConfirm={() => {
          if (draftToDelete?.id) handleDeleteDraft(draftToDelete.id);
          setDraftToDelete(null);
        }}
        title="Delete this draft?"
        message={
          draftToDelete
            ? `Remove "${draftToDelete.title}" from this device? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        danger
      />
    </>
  );
};

BookingDraftActions.propTypes = {
  mode: PropTypes.oneOf(['embedded', 'navigate']).isRequired,
  activeDraftId: PropTypes.string,
  draftSavedTimeLabel: PropTypes.string,
  autosaveStatus: PropTypes.oneOf(['idle', 'saved']),
  onSaveDraft: PropTypes.func,
  onNewDraft: PropTypes.func,
  onResumeDraft: PropTypes.func,
  onDeleteDraft: PropTypes.func,
};

BookingDraftActions.defaultProps = {
  activeDraftId: null,
  draftSavedTimeLabel: '',
  autosaveStatus: 'idle',
  onSaveDraft: undefined,
  onNewDraft: undefined,
  onResumeDraft: undefined,
  onDeleteDraft: undefined,
};

export default BookingDraftActions;
