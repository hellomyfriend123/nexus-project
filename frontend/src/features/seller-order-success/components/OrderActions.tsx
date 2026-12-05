import { useEffect, useRef } from 'react';
import { nextOrderStatus } from '../../../services/api/seller';
import type { LoadedOrderSuccessState } from '../types/orderSuccess';
const actions: Record<string, string> = { PENDING: 'Xác nhận đơn', CONFIRMED: 'Bắt đầu giao hàng', SHIPPING: 'Hoàn tất đơn' };
export default function OrderActions({ order, checked, setChecked, busy, confirmation, requestAction, confirmAction, cancelAction, actionError, shipmentAcknowledged, setShipmentAcknowledged, shipment }: LoadedOrderSuccessState) {
 const heading = useRef<HTMLHeadingElement>(null);
 const reviewInput = useRef<HTMLInputElement>(null);
 const finishedMessage = useRef<HTMLParagraphElement>(null);
 const previousConfirmation = useRef(confirmation);
 useEffect(() => {
  if (confirmation) heading.current?.focus();
  else if (previousConfirmation.current) (reviewInput.current ?? finishedMessage.current)?.focus();
  previousConfirmation.current = confirmation;
 }, [confirmation]);
 const nextLabel = actions[order.status];
 const title = confirmation === 'order-cancel' ? 'Xác nhận hủy đơn hàng' : confirmation === 'shipment-create' ? 'Tạo vận đơn mới' : confirmation === 'shipment-next' ? (shipment?.status === 'PENDING' ? 'Giao cho đơn vị vận chuyển' : 'Xác nhận đã giao hàng') : nextLabel;
 return <div className="nx-order-actions" aria-label="Thao tác đơn hàng">
  {confirmation ? <div className="nx-order-confirmation">
   <h3 ref={heading} tabIndex={-1}>{title}</h3>
   <p>{confirmation === 'order-cancel' ? 'Đơn ' + order.orderNumber + ' sẽ chuyển sang trạng thái đã hủy. Bạn không thể tiếp tục xử lý đơn này.' : confirmation === 'order-next' ? 'Xác nhận bước xử lý tiếp theo cho đơn ' + order.orderNumber + '.' : 'Xác nhận thao tác vận chuyển cho đơn ' + order.orderNumber + '. Trạng thái vận đơn và trạng thái đơn hàng được quản lý riêng.'}</p>
   {confirmation === 'shipment-create' && <>
    <p>Hệ thống sẽ tự cấp mã vận đơn.</p>
    <label className="nx-success-check"><input type="checkbox" checked={shipmentAcknowledged} disabled={busy} onChange={event => setShipmentAcknowledged(event.target.checked)} /><span>Tôi xác nhận tạo vận đơn cho đơn hàng này.</span></label>
   </>}
   {actionError && <p role="alert" className="nx-order-action-error">{actionError}</p>}
   <div className="nx-order-action-buttons"><button type="button" disabled={busy} className="nx-seller-secondary" onClick={cancelAction}>Quay lại</button><button type="button" className={confirmation === 'order-cancel' ? 'nx-seller-secondary nx-seller-danger' : 'nx-seller-primary'} disabled={busy || (confirmation === 'shipment-create' && !shipmentAcknowledged)} onClick={() => void confirmAction()}>{busy ? 'Đang xử lý…' : confirmation === 'order-cancel' ? 'Xác nhận hủy đơn' : 'Xác nhận'}</button></div>
  </div> : nextOrderStatus[order.status] ? <>
   <label className="nx-success-check"><input ref={reviewInput} type="checkbox" disabled={busy} checked={checked} onChange={event => setChecked(event.target.checked)} /><span>Đã kiểm tra sản phẩm, thông tin nhận hàng và bước xử lý tiếp theo.</span></label>
   <div className="nx-order-action-buttons"><button type="button" className="nx-seller-secondary nx-seller-danger" disabled={busy} onClick={() => requestAction('order-cancel')}>Hủy đơn</button><button type="button" className="nx-seller-primary" disabled={busy || !checked} onClick={() => requestAction('order-next')}>{nextLabel}</button></div>
  </> : <p ref={finishedMessage} tabIndex={-1} className="nx-seller-muted">{order.status === 'CANCELLED' ? 'Đơn hàng đã hủy.' : 'Đơn hàng đã hoàn tất.'} Không còn thao tác xử lý đơn hàng.</p>}
 </div>;
}
