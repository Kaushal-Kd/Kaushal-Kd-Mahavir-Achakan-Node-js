import { useRef } from 'react';

import { isAwaitingFreshData } from '../lib/freshQueryData.js';

/**
 * Data of `query` only once it was fetched after the popup opened (or `key` changed),
 * so a reopened popup shows loading instead of the previous, possibly old, data.
 * Pair with `staleTime: 0` on the query so every open starts a fetch.
 * @param {import('@tanstack/react-query').UseQueryResult} query
 * @param {{ active: boolean, key?: unknown }} options
 * @returns {{ data: unknown, awaiting: boolean }}
 */
export default function useFreshQueryData(query, { active, key }) {
  const marker = active ? String(key ?? '') : null;
  const openRef = useRef({ marker: null, at: 0 });
  // Stamped during render so the very first render after opening already hides old data.
  if (openRef.current.marker !== marker) openRef.current = { marker, at: Date.now() };
  const awaiting = active && isAwaitingFreshData(query, openRef.current.at);
  return { data: awaiting ? undefined : query.data, awaiting };
}
