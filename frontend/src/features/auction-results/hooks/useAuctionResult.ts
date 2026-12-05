import { useEffect, useMemo, useState } from 'react';
import { getAuctionResult } from '../services/auctionResultService';
import type { AuctionResult, Outcome } from '../types/auctionResult';
import { appQueryClient, appQueryKeys, fetchAppQuery, sessionCacheScope } from '../../../services/query';
export function useAuctionResult(auctionId: string, outcome: Outcome) {
  const [revision, setRevision] = useState(0);
  const sessionScope = JSON.stringify(sessionCacheScope());
  const queryKey = useMemo(() => appQueryKeys.private('buyer-auction-result', { auctionId, outcome, revision }), [auctionId, outcome, revision, sessionScope]);
  const cached = appQueryClient.getQueryData<AuctionResult>(queryKey);
  const requestKey = JSON.stringify(queryKey);
  const [result, setResult] = useState<AuctionResult | null>(() => cached ?? null);
  const [settledKey, setSettledKey] = useState(requestKey);
  const [loading, setLoading] = useState(() => !cached);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const existing = appQueryClient.getQueryData<AuctionResult>(queryKey);
    setSettledKey(requestKey); setLoading(!existing); setError(''); setResult(existing ?? null);
    fetchAppQuery('buyer-auction-result', { auctionId, outcome, revision }, ({ signal }) => getAuctionResult(auctionId, outcome, signal ?? controller.signal), { private: true, staleTime: 60_000 }).then(data => { if (active) setResult(data); })
      .catch(error => { if (active) setError(error instanceof Error ? error.message : 'Không tải được kết quả. Vui lòng thử lại.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [auctionId, outcome, revision, queryKey, requestKey]);
  const isCurrent = settledKey === requestKey;
  return { result: isCurrent ? result : cached ?? null, loading: isCurrent ? loading : !cached, error: isCurrent ? error : '', retry: () => setRevision(value => value + 1) };
}

