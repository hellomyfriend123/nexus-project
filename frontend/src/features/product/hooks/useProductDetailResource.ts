import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { getCatalogProduct, getAuction, type CatalogProductDetail, type Auction } from '../../../services/api/catalog';
import { apiErrorMessage } from '../../../services/api/client';
import { notify } from '../../../shared/components/Toast';
import { appQueryClient, appQueryKeys, fetchAppQuery } from '../../../services/query';

export function useProductDetailResource() {
 const { productId } = useParams(); const [params] = useSearchParams(); const auctionId = params.get('auctionId');
 const productKey = useMemo(() => appQueryKeys.public('catalog-product', { productId }), [productId]);
 const auctionKey = useMemo(() => appQueryKeys.public('auction-detail', { auctionId }), [auctionId]);
 const cachedProduct = productId ? appQueryClient.getQueryData<CatalogProductDetail>(productKey) : undefined;
 const cachedAuction = auctionId ? appQueryClient.getQueryData<Auction>(auctionKey) : undefined;
 const cachedReady = Boolean(cachedProduct && (!auctionId || cachedAuction));
 const [product, setProduct] = useState<CatalogProductDetail | null>(() => cachedProduct ?? null);
 const [auction, setAuction] = useState<Auction | null>(() => cachedAuction ?? null);
 const [error, setError] = useState(''); const [loading, setLoading] = useState(() => !cachedReady); const [retry, setRetry] = useState(0);
 const requestKey = JSON.stringify([productId, auctionId]);
 const [settledKey, setSettledKey] = useState(requestKey);
 useEffect(() => { const controller = new AbortController(); setSettledKey(requestKey); setError('');
  const existingProductEarly = appQueryClient.getQueryData<CatalogProductDetail>(productKey);
  const existingAuctionEarly = auctionId ? appQueryClient.getQueryData<Auction>(auctionKey) : null;
  const existingReadyEarly = Boolean(existingProductEarly && (!auctionId || existingAuctionEarly));
  if (!existingReadyEarly) { setLoading(true); setProduct(null); setAuction(null); }
  if (!productId) { setError('Không tìm thấy sản phẩm.'); setLoading(false); return; }
  const existingProduct = appQueryClient.getQueryData<CatalogProductDetail>(productKey);
  const existingAuction = auctionId ? appQueryClient.getQueryData<Auction>(auctionKey) : null;
  const existingReady = Boolean(existingProduct && (!auctionId || existingAuction));
  setProduct(existingProduct ?? null); setAuction(existingAuction ?? null); setLoading(!existingReady);
  Promise.all([
   fetchAppQuery('catalog-product', { productId }, ({ signal }) => getCatalogProduct(productId, signal), { staleTime: 30_000 }),
   auctionId ? fetchAppQuery('auction-detail', { auctionId }, ({ signal }) => getAuction(auctionId, signal), { staleTime: 15_000 }) : Promise.resolve(null),
  ]).then(([item, sale]) => {
   if (controller.signal.aborted) return;
   if (sale && sale.productId !== item.id) throw new Error('Phiên đấu giá không thuộc sản phẩm này.'); setProduct(item); setAuction(sale);
  }).catch(error => { if (!controller.signal.aborted) { if (error instanceof Error && error.message === 'Phiên đấu giá không thuộc sản phẩm này.') { setProduct(null); setAuction(null); } setError(apiErrorMessage(error)); notify.error(apiErrorMessage(error)); } }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
  return () => controller.abort();
 }, [productId, auctionId, retry, requestKey, productKey, auctionKey]);
 const isCurrentRequest = settledKey === requestKey;
 const visibleProduct = isCurrentRequest ? product : cachedProduct ?? null;
 const visibleAuction = isCurrentRequest ? auction : cachedAuction ?? null;
 return { product: visibleProduct, auction: visibleAuction, auctionRequired: Boolean(auctionId), error: isCurrentRequest ? error : '', loading: isCurrentRequest ? loading : !cachedReady, setRetry };
}
