import { getSession } from '../../../services/api/auth';
import { fetchAppQuery } from '../../../services/query';
import { useEffect, useRef, useState } from 'react';

import { getProductSkus, type CatalogProductSku, getReviews, getAuction, getBids, placeBid, type CatalogProductDetail, type Auction, type Review, type Bid } from '../../../services/api/catalog';
import { apiErrorMessage, type PageResponse } from '../../../services/api/client';
import { notify } from '../../../shared/components/Toast';
import useAddToCartAnimation from './useAddToCartAnimation';

export function useProductDetail(product: CatalogProductDetail, initialAuction: Auction | null) {
 const [auction, setAuction] = useState(initialAuction);
 const [quantity, setQuantity] = useState(1); const [image, setImage] = useState(0); const [bid, setBid] = useState(initialAuction?.currentPrice ?? product.basePrice);
 const bidLock = useRef(false);
 const [bidConfirmation, setBidConfirmation] = useState<{ amount: number; currentPrice: number } | null>(null);
 const [confirmationError, setConfirmationError] = useState('');
 const [pending, setPending] = useState(false); const [bidRefreshFailed, setBidRefreshFailed] = useState(false); const [notice, setNotice] = useState('');
 const { stageRef, imageRef, addToCart } = useAddToCartAnimation(() => setNotice('Đã thêm sản phẩm vào giỏ hàng.'));
 const [reviewPage, setReviewPage] = useState(0); const [reviews, setReviews] = useState<PageResponse<Review> | null>(null); const [reviewError, setReviewError] = useState('');
 const [bidPage, setBidPage] = useState(0); const [bids, setBids] = useState<PageResponse<Bid> | null>(null); const [bidError, setBidError] = useState(''); const [refresh, setRefresh] = useState(0);
 const [skuResource, setSkuResource] = useState<{ productId: string; items: CatalogProductSku[]; loading: boolean; error: string }>({ productId: product.id, items: [], loading: true, error: '' });
 const [selectedSkuId, setSelectedSkuId] = useState('');
 const [skuRevision, setSkuRevision] = useState(0);
 useEffect(() => {
  if (initialAuction) return;
  let active = true;
  setSelectedSkuId(''); setQuantity(1);
  setSkuResource({ productId: product.id, items: [], loading: true, error: '' });
  fetchAppQuery('product-skus', { productId: product.id }, ({ signal }) => getProductSkus(product.id, signal), { staleTime: skuRevision ? 0 : 10_000 }).then(items => {
   if (!active) return;
   setSkuResource({ productId: product.id, items, loading: false, error: '' });
   const available = items.filter(item => item.sellingEnabled !== false && item.availableQuantity > 0);
   if (available.length === 1) setSelectedSkuId(available[0].id);
  }).catch(error => { if (active) setSkuResource({ productId: product.id, items: [], loading: false, error: apiErrorMessage(error) }); });
  return () => { active = false; };
 }, [product.id, initialAuction, skuRevision]);
 const skus = skuResource.productId === product.id ? skuResource.items : [];
 const selectedSku = skus.find(sku => sku.id === selectedSkuId) ?? null;
 const skuLoading = skuResource.productId !== product.id || skuResource.loading;
 const selectSku = (id: string) => { setSelectedSkuId(id); setQuantity(1); };
 const [clock, setClock] = useState(() => Date.now());
 const images = product.images.length ? product.images : product.primaryImageUrl ? [product.primaryImageUrl] : [];
 useEffect(() => { if (!initialAuction) return; const timer = window.setInterval(() => setClock(Date.now()), 1000); return () => window.clearInterval(timer); }, [initialAuction]);
 useEffect(() => { const controller = new AbortController(); setReviewError(''); setReviews(null);
  getReviews(product.id, reviewPage, controller.signal).then(setReviews).catch(error => { if (!controller.signal.aborted) { setReviewError(apiErrorMessage(error)); notify.error(apiErrorMessage(error)); } }); return () => controller.abort();
 }, [product.id, reviewPage]);
 useEffect(() => { if (!initialAuction) return; if (!getSession()) { setBids(null); setBidError('Đăng nhập để xem lịch sử đấu giá.'); return; } const controller = new AbortController(); setBidError(''); setBids(null);
  getBids(initialAuction.id, bidPage, controller.signal).then(setBids).catch(error => { if (!controller.signal.aborted) { setBidError(apiErrorMessage(error)); notify.error(apiErrorMessage(error)); } }); return () => controller.abort();
 }, [initialAuction, bidPage, refresh]);
 function requestBidConfirmation() {
  if (!auction || bidLock.current || bidRefreshFailed) return;
  if (!Number.isFinite(bid) || bid <= auction.currentPrice) { notify.error('Giá đặt phải lớn hơn giá hiện tại.'); return; }
  setConfirmationError(''); setBidConfirmation({ amount: bid, currentPrice: auction.currentPrice });
 }
 function closeBidConfirmation() { if (!bidLock.current) { setBidConfirmation(null); setConfirmationError(''); } }
 async function submitBid() {
  if (!auction || !bidConfirmation || bidLock.current || bidRefreshFailed) return;
  bidLock.current = true; setPending(true);
  try {
   setConfirmationError('');
   const latest = await getAuction(auction.id);
   setAuction(latest);
   const now = Date.now();
   if (latest.status !== 'ACTIVE' || now < Date.parse(latest.startTime) || now >= Date.parse(latest.endTime)) {
    setConfirmationError('Phiên đấu giá hiện không nhận giá thầu.'); return;
   }
   if (latest.currentPrice !== bidConfirmation.currentPrice) {
    setBidConfirmation({ ...bidConfirmation, currentPrice: latest.currentPrice });
    setConfirmationError(bidConfirmation.amount <= latest.currentPrice ? 'Giá hiện tại đã thay đổi. Quay lại để nhập giá thầu cao hơn.' : 'Giá hiện tại đã thay đổi. Vui lòng kiểm tra và xác nhận lại.'); return;
   }
   if (bidConfirmation.amount <= latest.currentPrice) { setConfirmationError('Quay lại để nhập giá thầu lớn hơn giá hiện tại.'); return; }
   await placeBid(auction.id, bidConfirmation.amount);
   setBidConfirmation(null);
   setNotice('Giá thầu đã được máy chủ ghi nhận.'); notify.success('Đặt giá thành công.');
   setBidPage(0); setRefresh(value => value + 1);
   try { const updated = await getAuction(auction.id); setAuction(updated); setBid(updated.currentPrice); }
   catch { setBidRefreshFailed(true); const message = 'Giá thầu đã được ghi nhận nhưng tải lại phiên đấu giá thất bại. Vui lòng tải lại trang trước khi đặt tiếp.'; setNotice(message); notify.warning(message); }
  } catch (error) { setConfirmationError(apiErrorMessage(error)); setNotice(apiErrorMessage(error)); notify.error(apiErrorMessage(error)); }
  finally { bidLock.current = false; setPending(false); }
 }
 async function share() { try { await navigator.clipboard.writeText(window.location.href); notify.success('Đã sao chép liên kết sản phẩm.'); } catch { notify.error('Không thể sao chép liên kết.'); } }
 const remaining = auction ? Math.max(0, new Date(auction.endTime).getTime() - clock) : 0;
 const active = auction?.status === 'ACTIVE' && clock >= new Date(auction.startTime).getTime() && remaining > 0;
 return { skus, selectedSku, selectedSkuId, selectSku, skuLoading, skuError: skuResource.error, retrySkus: () => setSkuRevision(value => value + 1), auction, quantity, setQuantity, image, setImage, bid, setBid, pending, bidRefreshFailed, notice, stageRef, imageRef, addToCart, reviewPage, setReviewPage, reviews, reviewError, bidPage, setBidPage, bids, bidError, images, submitBid, requestBidConfirmation, closeBidConfirmation, bidConfirmation, confirmationError, share, remaining, active };
}
