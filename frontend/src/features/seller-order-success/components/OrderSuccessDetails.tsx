import { useEffect, useState } from 'react';
import OrderCard from './OrderCard';
import Thumbnail from '../../../shared/components/Thumbnail/Thumbnail';
import { resolveProductImages } from '../../../services/api/catalog';
import type { LoadedOrderSuccessState } from '../types/orderSuccess';
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const shipmentLabels: Record<string, string> = { PENDING: 'Chờ giao hàng', SHIPPED: 'Đang giao', DELIVERED: 'Đã giao' };
export default function OrderSuccessDetails({ order, shipments, shipmentLoading, shipmentError, retryShipments, busy, requestAction }: LoadedOrderSuccessState) {
 const [images, setImages] = useState<Map<string, string | null>>(new Map());
 useEffect(() => { let active = true; setImages(new Map()); resolveProductImages(order.items?.map(item => item.productId) ?? []).then(value => { if (active) setImages(value); }); return () => { active = false; }; }, [order.id, order.items]);
 const ended = order.status === 'CANCELLED' || order.status === 'COMPLETED';
 const units = order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
 return <div className="nx-success-layout">
  <div className="nx-success-main">
   <OrderCard icon="bi-bag-check" title="Sản phẩm trong đơn" aside={<p className="nx-order-item-count">{units} sản phẩm</p>}>
    {order.items?.length ? order.items.map(item => <div key={item.id} className="nx-success-order-item">
     <Thumbnail src={images.get(item.productId)} alt={item.productNameSnapshot} />
     <div className="nx-order-item-info"><strong>{item.productNameSnapshot}</strong>{(item.skuCodeSnapshot || item.skuId) && <p className="nx-seller-muted">SKU: {item.skuCodeSnapshot || item.skuId}</p>}<p>{item.quantity} × {money(Number(item.unitPrice))}</p></div>
     <strong className="nx-order-line-total">{money(Number(item.subtotal))}</strong>
    </div>) : <p className="nx-seller-muted">Chưa có thông tin sản phẩm.</p>}
   </OrderCard>
   <OrderCard icon="bi-truck" title="Vận chuyển">
    {shipmentLoading && <p role="status" className="nx-seller-muted">Đang tải vận đơn…</p>}
    {shipmentError && <div role="alert"><p>Chưa thể tải thông tin vận đơn. {shipmentError}</p><button type="button" className="nx-seller-secondary" disabled={busy || shipmentLoading} onClick={retryShipments}>Thử lại</button></div>}
    {shipments.map(shipment => <div className="nx-success-shipment" key={shipment.id}>
     <span className="nx-order-status" data-status={shipment.status}>{shipmentLabels[shipment.status] ?? shipment.status}</span>
     <p className="nx-order-tracking">Mã vận đơn: <strong>{shipment.trackingNumber || 'Chưa có mã'}</strong></p>
     {shipment.status !== 'DELIVERED' && <button disabled={busy || shipmentLoading || !!shipmentError} type="button" className="nx-seller-secondary" onClick={() => requestAction('shipment-next', shipment.id)}>{shipment.status === 'PENDING' ? 'Xác nhận giao đơn vị vận chuyển' : 'Xác nhận đã giao hàng'}</button>}
    </div>)}
    {!shipmentLoading && !shipmentError && !shipments.length && <div className="nx-success-shipment">
     <p className="nx-seller-muted">{order.orderType === 'AUCTION' ? 'Vận đơn đấu giá được tạo tự động khi có đủ thông tin giao hàng của người thắng.' : 'Đơn hàng chưa có vận đơn.'}</p>
     {order.orderType === 'AUCTION' ? <button type="button" className="nx-seller-secondary" disabled={busy} onClick={retryShipments}>Tải lại vận đơn</button> : !ended && <button disabled={busy} type="button" className="nx-seller-secondary" onClick={() => requestAction('shipment-create')}>Tạo vận đơn</button>}
    </div>}
   </OrderCard>
  </div>
  <aside className="nx-success-aside">
   <OrderCard icon="bi-geo-alt" title="Người nhận">
    <div className="nx-success-recipient"><strong>{order.receiverName || 'Chưa có tên người nhận'}</strong>{order.receiverPhone ? <a href={'tel:' + order.receiverPhone}>{order.receiverPhone}</a> : <span className="nx-seller-muted">Chưa có số điện thoại</span>}<p>{order.shippingAddress || 'Chưa có địa chỉ giao hàng'}</p></div>
   </OrderCard>
   <OrderCard icon="bi-receipt" title="Giá trị đơn hàng">
    <dl className="nx-order-breakdown">
     {order.subtotal != null && <div><dt>Tiền hàng</dt><dd>{money(order.subtotal)}</dd></div>}
     {order.discount != null && <div><dt>Giảm giá</dt><dd>−{money(order.discount)}</dd></div>}
     {order.shippingFee != null && <div><dt>Phí giao hàng</dt><dd>{money(order.shippingFee)}</dd></div>}
     <div className="nx-order-grand-total"><dt>Tổng đơn hàng</dt><dd>{money(Number(order.totalAmount))}</dd></div>
    </dl>
   </OrderCard>
  </aside>
 </div>;
}
