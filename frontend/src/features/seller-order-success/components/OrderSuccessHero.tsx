import type { LoadedOrderSuccessState } from '../types/orderSuccess';
const labels: Record<string, string> = { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', SHIPPING: 'Đang giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
export default function OrderSuccessHero({ order }: LoadedOrderSuccessState) {
 return <header className="nx-success-hero"><div><p className="nx-success-order-code">Đơn bán</p><h1>{order.orderNumber}</h1><p className="nx-seller-muted">Đặt lúc {new Date(order.createdAt).toLocaleString('vi-VN')}</p></div><span className="nx-order-status" data-status={order.status}>{labels[order.status] ?? order.status}</span></header>;
}
