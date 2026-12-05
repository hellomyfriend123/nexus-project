import { appQueryClient, privateQueryKey, fetchAppQuery, invalidatePrivate, sessionCacheScope } from '../../../services/query';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { sellerApi, messageOf, isUuid, nextOrderStatus, createShipment, updateShipment, listSellerShipments } from '../../../services/api/seller';
import type { Order, Shipment } from '../../../services/api/seller';
import { notify } from '../../../shared/components/Toast';

type Confirmation = 'order-next' | 'order-cancel' | 'shipment-create' | 'shipment-next';
export function useOrderSuccess() {
 const [params] = useSearchParams(); const id = params.get('orderId') ?? '';
 const [order, setOrder] = useState<Order | null>(() => appQueryClient.getQueryData<Order>(privateQueryKey('seller-order-detail', { id })) ?? null);
 const [loading, setLoading] = useState(() => !order);
 const [error, setError] = useState(''); const [revision, setRevision] = useState(0);
 const [shipments, setShipments] = useState<Shipment[]>([]);
 const [selectedShipmentId, setSelectedShipmentId] = useState('');
 const shipment = shipments.find(row => row.id === selectedShipmentId) ?? shipments[0] ?? null;
 const [shipmentLoading, setShipmentLoading] = useState(true);
 const [shipmentError, setShipmentError] = useState('');
 const [shipmentRevision, setShipmentRevision] = useState(0);
 const [checked, setChecked] = useState(false); const [busy, setBusy] = useState(false);
 const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
 const [actionError, setActionError] = useState('');
 const [shipmentAcknowledged, setShipmentAcknowledged] = useState(false);
 const idRef = useRef(id); idRef.current = id;
 const lock = useRef(false); const active = useRef(false);
 useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
 useEffect(() => {
  const controller = new AbortController(); const scope = sessionCacheScope();
  const current = () => !controller.signal.aborted && scope === sessionCacheScope();
  const cached = appQueryClient.getQueryData<Order>(privateQueryKey('seller-order-detail', { id }));
  setOrder(cached ?? null); setChecked(false); setError(''); setConfirmation(null); setActionError('');
  if (!isUuid(id)) { setError('Chọn một đơn hàng hợp lệ từ Seller Hub.'); setLoading(false); return; }
  setLoading(!cached);
  fetchAppQuery('seller-order-detail', { id }, ({ signal }) => sellerApi.order(id, signal), { private: true, staleTime: revision ? 0 : 30_000 })
   .then(value => { if (current()) setOrder(value); })
   .catch(error => { if (current()) setError(messageOf(error)); })
   .finally(() => { if (current()) setLoading(false); });
  return () => controller.abort();
 }, [id, revision]);
 useEffect(() => {
  const controller = new AbortController(); const scope = sessionCacheScope();
  setShipments([]); setShipmentLoading(true); setShipmentError('');
  listSellerShipments(id, controller.signal).then(rows => {
   if (!controller.signal.aborted && scope === sessionCacheScope()) setShipments(rows);
  }).catch(error => { if (!controller.signal.aborted && scope === sessionCacheScope()) setShipmentError(messageOf(error)); })
   .finally(() => { if (!controller.signal.aborted && scope === sessionCacheScope()) setShipmentLoading(false); });
  return () => controller.abort();
 }, [id, shipmentRevision]);
 function storeOrder(updated: Order) {
  setOrder(updated);
  appQueryClient.setQueryData(privateQueryKey('seller-order-detail', { id: updated.id }), updated);
  appQueryClient.setQueryData<Order[]>(privateQueryKey('seller-orders'), rows => rows?.map(row => row.id === updated.id ? { ...row, ...updated } : row));
  void invalidatePrivate('seller-orders');
  void invalidatePrivate('seller-revenue-orders');
 }
 function requestAction(action: Confirmation, shipmentId?: string) {
  if (!order || busy || lock.current) return;
  if ((action === 'order-next' || action === 'order-cancel') && !nextOrderStatus[order.status]) return;
  if (action === 'order-next' && !checked) return;
  if (action.startsWith('shipment-') && (shipmentLoading || shipmentError)) return;
  if (action === 'shipment-create' && (shipments.length || order.orderType === 'AUCTION')) return;
  if (shipmentId) setSelectedShipmentId(shipmentId);
  setActionError(''); setShipmentAcknowledged(false); setConfirmation(action);
 }
 async function confirmAction() {
  if (!order || !confirmation || lock.current) return;
  if (confirmation === 'order-next' && !checked) return;
  if (confirmation === 'shipment-create' && !shipmentAcknowledged) { setActionError('Vui lòng xác nhận tạo vận đơn.'); return; }
  const scope = sessionCacheScope();
  const current = () => active.current && idRef.current === id && scope !== null && scope === sessionCacheScope();
  if (!current()) return;
  lock.current = true; setBusy(true); setActionError('');
  try {
   const latest = await sellerApi.order(order.id);
   if (!current()) return;
   if (latest.status !== order.status) { storeOrder(latest); setChecked(false); setConfirmation(null); notify.warning('Trạng thái đơn đã thay đổi. Vui lòng kiểm tra lại.'); return; }
   if (confirmation === 'order-next' || confirmation === 'order-cancel') {
    if (!nextOrderStatus[latest.status]) { setActionError('Đơn hàng không còn hỗ trợ thao tác này.'); return; }
    const updated = confirmation === 'order-cancel' ? await sellerApi.cancelOrder(order.id) : await sellerApi.updateOrder(order.id, nextOrderStatus[latest.status]);
    if (!current()) return;
    storeOrder(updated); setChecked(false); notify.success('Đã cập nhật trạng thái đơn hàng.');
   } else {
    if (confirmation === 'shipment-create' && (latest.status === 'CANCELLED' || latest.status === 'COMPLETED')) { setActionError('Đơn hàng đã kết thúc, không thể tạo vận đơn mới tại đây.'); return; }
    let updated: Shipment;
    if (confirmation === 'shipment-create') {
     const existing = await listSellerShipments(order.id);
     if (!current()) return;
     if (existing.length) { setShipments(existing); setConfirmation(null); notify.info('Đơn hàng đã có vận đơn.'); return; }
     if (latest.orderType === 'AUCTION') { setActionError('Vận đơn đấu giá được tạo tự động. Vui lòng tải lại.'); return; }
     updated = await createShipment(order.id);
    } else {
     const next = shipment?.status === 'PENDING' ? 'SHIPPED' : shipment?.status === 'SHIPPED' ? 'DELIVERED' : null;
     if (!shipment || !next) { setActionError('Vận đơn không còn hỗ trợ thao tác này.'); return; }
     updated = await updateShipment(shipment.id, next);
    }
    if (!current()) return;
    setShipments(rows => rows.some(row => row.id === updated.id) ? rows.map(row => row.id === updated.id ? updated : row) : [...rows, updated]); setSelectedShipmentId(updated.id); notify.success('Đã lưu vận đơn.');
   }
   setConfirmation(null);
  } catch (error) {
   if (current()) {
    if (confirmation === 'shipment-create') setShipmentAcknowledged(false);
    setActionError(messageOf(error) + (confirmation === 'shipment-create' ? ' Kiểm tra xem vận đơn đã được tạo trước khi thử lại.' : ''));
   }
  }
  finally { lock.current = false; if (current()) setBusy(false); }
 }
 return { shipments, shipmentLoading, shipmentError, retryShipments: () => setShipmentRevision(value => value + 1), order, shipment, loading, error, checked, setChecked, busy, confirmation, actionError, shipmentAcknowledged, setShipmentAcknowledged,
  requestAction, confirmAction, cancelAction: () => { if (!lock.current) { setConfirmation(null); setActionError(''); } }, retry: () => setRevision(value => value + 1) };
}
export type OrderSuccessState = ReturnType<typeof useOrderSuccess>;
