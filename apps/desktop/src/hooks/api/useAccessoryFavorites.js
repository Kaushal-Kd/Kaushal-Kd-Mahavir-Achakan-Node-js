import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  applyPendingFavorites,
  clearPendingFavorite,
  queuePendingFavorite,
  readPendingFavorites,
} from '../../lib/accessoryFavorites.js';
import { accessoriesApi } from '../../lib/api/accessories.js';
import { useShopStore } from '../../stores/shopStore.js';
import { toast } from '../../stores/uiStore.js';

const EMPTY = [];
/** Picker lists arrive with favourites first, so a star change alters their order. */
const PICKER_QUERY_KEYS = [['accessory-search-booking'], ['accessory-search-availability-cart']];

function isNetworkError(err) {
  return !err?.response;
}

async function sendFavorite(entry) {
  try {
    await accessoriesApi.setFavorite(entry.id, entry.favorite);
    clearPendingFavorite(entry);
    return 'ok';
  } catch (err) {
    if (isNetworkError(err)) return 'retry';
    clearPendingFavorite(entry);
    return 'failed';
  }
}

/**
 * Shop-wide starred accessories. One small id list per shop, cached for the session;
 * starring updates the screen at once and is sent in the background (kept and re-sent
 * when the device is offline).
 */
export function useAccessoryFavorites() {
  const shopId = useShopStore((state) => state.selectedShopId);
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['accessories', 'favorites', shopId], [shopId]);
  const [pendingTick, setPendingTick] = useState(0);

  const query = useQuery({
    queryKey,
    queryFn: () => accessoriesApi.favorites().then((res) => res?.data || []),
    enabled: Boolean(shopId),
    staleTime: 5 * 60_000,
  });

  const flushPending = useCallback(async () => {
    const pending = readPendingFavorites().filter((p) => p.shopId === shopId);
    if (!pending.length) return;
    for (const entry of pending) {
      if ((await sendFavorite(entry)) === 'retry') break;
    }
    setPendingTick((t) => t + 1);
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey, shopId]);

  useEffect(() => {
    if (!shopId) return undefined;
    void flushPending();
    const onOnline = () => void flushPending();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushPending, shopId]);

  const favoriteIds = useMemo(
    () => applyPendingFavorites(query.data || EMPTY, shopId, readPendingFavorites()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pendingTick re-reads storage
    [query.data, shopId, pendingTick]
  );

  const toggleFavorite = useCallback(
    async (accessoryId) => {
      const id = String(accessoryId || '').trim();
      if (!id || !shopId) return;
      const entry = { shopId, id, favorite: !favoriteIds.has(id) };
      queuePendingFavorite(entry);
      setPendingTick((t) => t + 1);
      const result = await sendFavorite(entry);
      if (result === 'failed') {
        toast.error('Could not update the favourite. Try again.');
      }
      setPendingTick((t) => t + 1);
      if (result === 'ok') {
        queryClient.setQueryData(queryKey, (prev) => {
          const set = new Set((prev || []).map(String));
          if (entry.favorite) set.add(id);
          else set.delete(id);
          return [...set];
        });
        for (const key of PICKER_QUERY_KEYS) void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    [favoriteIds, queryClient, queryKey, shopId]
  );

  return { favoriteIds, toggleFavorite };
}
