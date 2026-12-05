import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../../../services/api/client';
import { commerceApi, type CommerceOrder, type CommerceOrderSummary, type CommerceOrderItem } from '../../../services/api/commerce';
import { createProductReview, resolveProductImages } from '../../../services/api/catalog';
import { buyerApi, type BuyerProfileResponse } from '../../../services/api/buyer';
import { getSession } from '../../../services/api/auth';
import { notify } from '../../../shared/components/Toast';
import { appQueryClient, fetchAppQuery, invalidatePrivate, invalidatePublic, privateQueryKey } from '../../../services/query';

export const orderStatusLabels: Record<string, string> = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', SHIPPING: 'Đang giao', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy',
};
const productReviewKey = (orderId: string, productId: string) => `${orderId}:${productId}`;
export function useBuyerHub() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [sessionToken, setSessionToken] = useState(() => getSession()?.accessToken ?? null);
  const tokenRef = useRef(sessionToken);
  const mounted = useRef(true);
  const initialProfile = appQueryClient.getQueryData<BuyerProfileResponse>(privateQueryKey('buyer-profile', {}));
  const initialOrders = appQueryClient.getQueryData<Awaited<ReturnType<typeof commerceApi.orders>>>(privateQueryKey('buyer-orders', { page: 0, status: null, revision: 0 }));
  const [profile, setProfile] = useState<BuyerProfileResponse | null>(() => initialProfile ?? null);
  const [profileError, setProfileError] = useState('');
  const [orders, setOrders] = useState<CommerceOrderSummary[]>(() => initialOrders?.content ?? []);
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(() => initialOrders?.totalPages ?? 0);
  const [total, setTotal] = useState(() => initialOrders?.totalElements ?? 0);
  const [loading, setLoading] = useState(() => !initialOrders);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const listScope = JSON.stringify([page, status]);
  const previousListScope = useRef(listScope);
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('orderId'));
  const [orderDetail, setOrderDetail] = useState<CommerceOrder | null>(null);
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRevision, setDetailRevision] = useState(0);
  // productId -> catalog image URL (or null when the product is gone / has no image).
  const [detailImages, setDetailImages] = useState<Map<string, string | null>>(new Map());
  const [shipments, setShipments] = useState<Awaited<ReturnType<typeof buyerApi.shipments>>>([]);
  const [shipmentError, setShipmentError] = useState('');
  const [reviewOrder, setReviewOrder] = useState<CommerceOrderSummary | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(() => new Set());
  const [productReviewTarget, setProductReviewTarget] = useState<{ orderId: string; orderNumber: string; productId: string; productName: string } | null>(null);
  const [productReviewError, setProductReviewError] = useState('');
  const [reviewedProductKeys, setReviewedProductKeys] = useState<Set<string>>(() => new Set());
  const [payOrder, setPayOrder] = useState<{ id: string; orderNumber: string; amount: number } | null>(null);
  const queryOrderId = searchParams.get('orderId');
  useEffect(() => { setSelectedId(queryOrderId); }, [queryOrderId]);
  useEffect(() => {
    mounted.current = true;
    const syncSession = () => {
      const token = getSession()?.accessToken ?? null;
      if (token === tokenRef.current) return;
      tokenRef.current = token;
      setSessionToken(token);
      setProfile(null); setProfileError(''); setOrders([]); setTotal(0); setTotalPages(0);
      setPage(0); setStatus(''); setLoading(Boolean(token)); setRefreshing(false); setLoadError('');
      setSelectedId(null); setOrderDetail(null); setDetailError(''); setDetailLoading(false); setDetailImages(new Map());
      setShipments([]); setShipmentError(''); setReviewOrder(null); setReviewError(''); setReviewedIds(new Set());
      setProductReviewTarget(null); setProductReviewError(''); setReviewedProductKeys(new Set()); setPayOrder(null);
      actionLock.current = false; setBusy(false);
    };
    window.addEventListener('nexus:session-changed', syncSession);
    window.addEventListener('storage', syncSession);
    syncSession();
    return () => {
      mounted.current = false;
      window.removeEventListener('nexus:session-changed', syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, []);
  const isCurrentSession = useCallback(() => mounted.current && Boolean(sessionToken) && getSession()?.accessToken === sessionToken, [sessionToken]);
  useEffect(() => {
    if (!sessionToken) return;
    let active = true;
    fetchAppQuery('buyer-profile', {}, ({ signal }) => buyerApi.profile(signal), { private: true, staleTime: 60_000 })
      .then(value => { if (active && isCurrentSession()) setProfile(value); })
      .catch(error => { if (active && isCurrentSession()) setProfileError(apiErrorMessage(error)); });
    return () => { active = false; };
  }, [sessionToken, isCurrentSession]);
  useEffect(() => {
    if (!sessionToken) return;
    let active = true;
    const params = { page, status: status || null, revision };
    const existing = appQueryClient.getQueryData<Awaited<ReturnType<typeof commerceApi.orders>>>(privateQueryKey('buyer-orders', params));
    const sameListScope = previousListScope.current === listScope;
    previousListScope.current = listScope;
    const keepPrevious = sameListScope && ordersRef.current.length > 0;
    if (existing) { ordersRef.current = existing.content; setOrders(existing.content); setTotal(existing.totalElements); setTotalPages(existing.totalPages); }
    else if (!keepPrevious) { ordersRef.current = []; setOrders([]); setTotal(0); setTotalPages(0); }
    setLoading(!(existing || keepPrevious)); setRefreshing(Boolean(existing || keepPrevious)); setLoadError('');
    fetchAppQuery('buyer-orders', params, () => commerceApi.orders(page, status || undefined), { private: true, staleTime: 30_000 }).then(result => {
      if (!active || !isCurrentSession()) return;
      if (page > 0 && page >= result.totalPages) { setPage(Math.max(0, result.totalPages - 1)); return; }
      setOrders(result.content); setTotal(result.totalElements); setTotalPages(result.totalPages);
    }).catch(error => { if (active && isCurrentSession()) setLoadError(apiErrorMessage(error)); }).finally(() => { if (active && isCurrentSession()) { setLoading(false); setRefreshing(false); } });
    return () => { active = false; };
  }, [page, status, revision, sessionToken, isCurrentSession, listScope]);
  useEffect(() => {
    if (!selectedId || !sessionToken) return;
    let active = true;
    setOrderDetail(null); setDetailError(''); setDetailLoading(true); setShipments([]); setShipmentError(''); setDetailImages(new Map());
    Promise.all([
      fetchAppQuery('buyer-order', { orderId: selectedId }, () => commerceApi.order(selectedId), { private: true, staleTime: 30_000 }).then(async value => {
        if (!active || !isCurrentSession()) return;
        setOrderDetail(value);
        // Order DTOs carry no image; the only source is the public catalog, keyed by productId and
        // cached per product so repeated items or a reopened order do not refetch.
        const images = await resolveProductImages(value.items.map(item => item.productId));
        if (active && isCurrentSession()) setDetailImages(images);
      }).catch(error => { if (active && isCurrentSession()) setDetailError(apiErrorMessage(error)); }),
      fetchAppQuery('buyer-shipments', { orderId: selectedId }, ({ signal }) => buyerApi.shipments(selectedId, signal), { private: true, staleTime: 30_000 }).then(value => { if (active && isCurrentSession()) setShipments(value); }).catch(error => { if (active && isCurrentSession()) setShipmentError(apiErrorMessage(error)); }),
    ]).finally(() => { if (active && isCurrentSession()) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedId, sessionToken, isCurrentSession, detailRevision]);
  const run = async (action: () => Promise<void>) => {
    if (actionLock.current || !isCurrentSession()) return;
    actionLock.current = true; setBusy(true);
    try { await action(); } catch (error) { if (isCurrentSession()) notify.error(apiErrorMessage(error)); }
    finally { if (isCurrentSession()) { actionLock.current = false; setBusy(false); } }
  };
  const cancelOrder = (order: CommerceOrderSummary) => {
    if (['COMPLETED', 'CANCELLED'].includes(order.status) || actionLock.current) return;
    if (!window.confirm('Hủy đơn ' + order.orderNumber + '?')) return;
    void run(async () => {
      const cancelled = await commerceApi.cancel(order.id);
      if (!isCurrentSession()) return;
      await Promise.all([invalidatePrivate('buyer-orders'), invalidatePrivate('buyer-order')]);
      setOrders(current => current.map(item => item.id === cancelled.id ? { ...item, status: cancelled.status } : item));
      setOrderDetail(current => current?.id === cancelled.id ? cancelled : current);
      setRevision(value => value + 1); notify.success('Đã hủy đơn hàng.');
    });
  };
  const rebuy = (summary: CommerceOrderSummary) => void run(async () => {
    const order = await commerceApi.order(summary.id);
    if (!isCurrentSession()) return;
    let added = 0;
    try {
      for (const item of order.items) {
        if (item.skuId) throw new Error('Vui lòng mở sản phẩm để chọn lại biến thể theo giá hiện tại.');
        const product = await buyerApi.product(item.productId);
        if (!isCurrentSession()) return;
        if (product.status !== 'ACTIVE' || product.basePrice <= 0) throw new Error('Sản phẩm không còn được bán.');
        await commerceApi.add({ productId: product.id, sellerId: product.sellerId, productName: product.name, unitPrice: Number(product.basePrice), quantity: item.quantity });
        if (!isCurrentSession()) return;
        added++;
      }
      if (added) { notify.success('Đã thêm sản phẩm vào giỏ theo giá hiện tại.'); navigate('/cart'); }
    } catch (error) {
      if (added && isCurrentSession()) notify.info(added + ' sản phẩm đã được thêm; các sản phẩm còn lại chưa được thêm.');
      throw error;
    } finally { if (added && isCurrentSession()) window.dispatchEvent(new Event('nexus:cart-changed')); }
  });
  const submitReview = async (score: number, comment: string) => {
    if (!reviewOrder || reviewOrder.status !== 'COMPLETED' || actionLock.current || !isCurrentSession()) return;
    if (!Number.isInteger(score) || score < 1 || score > 5 || comment.length > 2000) { setReviewError('Chọn từ 1 đến 5 sao và nhận xét tối đa 2.000 ký tự.'); return; }
    actionLock.current = true; setBusy(true); setReviewError('');
    try {
      await commerceApi.rateSeller(reviewOrder.id, reviewOrder.sellerId, score, comment);
      if (!isCurrentSession()) return;
      setReviewedIds(current => new Set([...current, reviewOrder.id]));
      setReviewOrder(null); notify.success('Đã gửi đánh giá người bán.');
    } catch (error) { if (isCurrentSession()) setReviewError(apiErrorMessage(error)); }
    finally { if (isCurrentSession()) { actionLock.current = false; setBusy(false); } }
  };
  const openProductReview = (order: CommerceOrder, item: CommerceOrderItem) => {
    if (order.status !== 'COMPLETED' || actionLock.current
        || reviewedProductKeys.has(productReviewKey(order.id, item.productId))) return;
    setProductReviewError('');
    setProductReviewTarget({
      orderId: order.id,
      orderNumber: order.orderNumber,
      productId: item.productId,
      productName: item.productNameSnapshot,
    });
  };
  const submitProductReview = async (score: number, comment: string) => {
    const target = productReviewTarget;
    if (!target || !orderDetail || orderDetail.id !== target.orderId || orderDetail.status !== 'COMPLETED'
        || actionLock.current || !isCurrentSession()) return;
    if (!Number.isInteger(score) || score < 1 || score > 5 || comment.length > 2000) {
      setProductReviewError('Chọn từ 1 đến 5 sao và nhận xét tối đa 2.000 ký tự.');
      return;
    }
    actionLock.current = true; setBusy(true); setProductReviewError('');
    try {
      await createProductReview(target.productId, {
        orderId: target.orderId,
        score,
        comment: comment.trim() || null,
      });
      if (!isCurrentSession()) return;
      setReviewedProductKeys(current => new Set([...current, productReviewKey(target.orderId, target.productId)]));
      setProductReviewTarget(null);
      notify.success('Đã gửi đánh giá sản phẩm. Đánh giá sẽ hiển thị trên trang sản phẩm.');
    } catch (error) { if (isCurrentSession()) setProductReviewError(apiErrorMessage(error)); }
    finally { if (isCurrentSession()) { actionLock.current = false; setBusy(false); } }
  };
  const openPay = (order: { id: string; orderNumber: string; totalAmount: number }) => {
    setPayOrder({ id: order.id, orderNumber: order.orderNumber, amount: order.totalAmount });
  };
  const handlePaySuccess = () => {
    if (!isCurrentSession()) return;
    void invalidatePrivate('buyer-orders'); void invalidatePrivate('buyer-order');
    setDetailRevision(value => value + 1); setRevision(value => value + 1);
    window.dispatchEvent(new Event('nexus:notifications-changed'));
  };
  const closePay = () => setPayOrder(null);
  return {
    signedIn: Boolean(sessionToken), profile, profileError, orders, status, page, totalPages, total, loading, refreshing, loadError, busy,
    setPage, selectStatus: (value: string) => { setPage(0); setStatus(value); }, retry: () => setRevision(value => value + 1),
    selectedId, orderDetail, detailError, detailLoading, detailImages, shipments, shipmentError, openDetail: setSelectedId, closeDetail: () => setSelectedId(null), retryDetail: () => setDetailRevision(value => value + 1),
    productReviewTarget, productReviewError, submitProductReview, openProductReview, payOrder, openPay, handlePaySuccess, closePay,
    closeProductReview: () => { if (!actionLock.current) setProductReviewTarget(null); },
    isProductReviewed: (orderId: string, productId: string) => reviewedProductKeys.has(productReviewKey(orderId, productId)),
    cancelOrder, rebuy, reviewOrder, reviewError, reviewedIds, submitReview,
    openReview: (order: CommerceOrderSummary) => { setReviewError(''); setReviewOrder(order); },
    closeReview: () => { if (!actionLock.current) setReviewOrder(null); },
  };
}
export type UseBuyerHub = ReturnType<typeof useBuyerHub>;

