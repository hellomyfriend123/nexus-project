import { useCallback, useEffect, useRef, useState } from 'react';
import type { Listing } from '../../../services/api/catalog';
import { loadHomeProducts } from '../services/homeProducts';
import { AUCTION_REFRESH_MS } from '../../../services/api/discovery';
import { apiErrorMessage } from '../../../services/api/client';
import { getSession } from '../../../services/api/auth';
import { appQueryClient, appQueryKeys, fetchAppQuery } from '../../../services/query';
import { HOME_AUCTION_LIMIT, HOME_PRODUCT_LIMIT } from '../constants/homeContent';
import { notify } from '../../../shared/components/Toast';
export function useHomeProducts(auction = false) {
 const [sessionKey, setSessionKey] = useState(() => getSession()?.accessToken ?? '');
 useEffect(() => { const changed = () => setSessionKey(getSession()?.accessToken ?? ''); window.addEventListener('nexus:session-changed', changed); window.addEventListener('storage', changed); return () => { window.removeEventListener('nexus:session-changed', changed); window.removeEventListener('storage', changed); }; }, []);
 const resource = auction ? 'home-auctions' : 'home-products';
 const limit = auction ? HOME_AUCTION_LIMIT : HOME_PRODUCT_LIMIT;
 const queryParams = { limit };
 const queryKey = auction ? appQueryKeys.private(resource, queryParams) : appQueryKeys.public(resource, queryParams);
 const cached = appQueryClient.getQueryData<Listing[]>(queryKey);
 const scopeSignature = JSON.stringify(queryKey);
 const [products, setProducts] = useState<Listing[]>(() => cached ?? []);
 const productsRef = useRef(products);
 const previousScope = useRef(scopeSignature);
 const [loading, setLoading] = useState(() => !cached); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState(''); const [retry, setRetry] = useState(0);
 useEffect(() => {
  let controller: AbortController | undefined; let disposed = false;
  const sameScope = previousScope.current === scopeSignature;
  previousScope.current = scopeSignature;
  const existing = appQueryClient.getQueryData<Listing[]>(queryKey);
  const keepExisting = sameScope && productsRef.current.length > 0;
  if (existing) { productsRef.current = existing; setProducts(existing); }
  else if (!keepExisting) { productsRef.current = []; setProducts([]); }
  setLoading(!(existing || keepExisting)); setRefreshing(Boolean(existing || keepExisting)); setError('');
  if (auction && !sessionKey) { setLoading(false); setRefreshing(false); setError('Đăng nhập để xem các phiên đấu giá.'); return; }
  async function load(background = false, initial = false) {
   if (disposed || (background && controller && !controller.signal.aborted)) return;
   const current = new AbortController(); controller = current;
   if (background) setRefreshing(true);
   try {
    const result = await fetchAppQuery(resource, { limit }, ({ signal }) => loadHomeProducts(auction, signal), { private: auction, staleTime: auction ? initial ? 5000 : 0 : 30_000 });
    if (!disposed && !current.signal.aborted) {
     productsRef.current = result; setProducts(result); setError('');
    }
   } catch (error) { if (!disposed && !current.signal.aborted) { setError(apiErrorMessage(error)); if (!background) notify.error(apiErrorMessage(error)); } }
   finally { if (!disposed && !current.signal.aborted) { setLoading(false); setRefreshing(false); } if (controller === current) controller = undefined; }
  }
  void load(Boolean(existing || keepExisting), true);
  const refresh = () => { if (document.visibilityState !== 'hidden') void load(true); };
  const timer = auction ? window.setInterval(refresh, AUCTION_REFRESH_MS) : undefined;
  if (auction) window.addEventListener('focus', refresh);
  return () => { disposed = true; controller?.abort(); if (timer !== undefined) window.clearInterval(timer); window.removeEventListener('focus', refresh); };
 }, [auction, sessionKey, retry, scopeSignature]);
 const retryLoad = useCallback(() => setRetry(value => value + 1), []);
 return { products, loading, refreshing, error, retry: retryLoad, requiresLogin: auction && !sessionKey };
}
