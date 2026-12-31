import { TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

import { unsavedChangesSummary } from '../lib/unsavedChanges.js';
import { syncService } from '../services/syncService.js';
import { useUIStore } from '../stores/uiStore.js';

/** Shown on every page while a change made on this computer is not on the server. */
const UnsavedChangesBanner = () => {
  const [state, setState] = useState(() => syncService.getState());
  const openDetails = useUIStore((s) => s.openSyncDetails);

  useEffect(() => syncService.subscribe(setState), []);

  const summary = unsavedChangesSummary(state);
  if (!summary) return null;

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-sm ${
        summary.failed ? 'bg-red-600 text-white' : 'bg-yellow-100 text-yellow-900'
      }`}
    >
      <TriangleAlert size={16} className="shrink-0" />
      <span className="min-w-0 break-words">
        <strong className="font-bold">{summary.title}</strong> {summary.detail}
      </span>
      <button
        type="button"
        onClick={openDetails}
        className="shrink-0 rounded border border-current px-2 py-0.5 text-xs font-semibold hover:underline"
      >
        See and fix
      </button>
    </div>
  );
};

export default UnsavedChangesBanner;
