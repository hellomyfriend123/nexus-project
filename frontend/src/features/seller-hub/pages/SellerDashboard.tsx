import SellerSidebar from '../components/SellerSidebar';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getSession } from '../../../services/auth/session';
import { useSellerOverview } from '../hooks/useSellerOverview';
import Thumbnail from '../../../shared/components/Thumbnail/Thumbnail';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';
import '../styles/seller-dashboard.css';

const money = (value: number) => value.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });
function Section({ title, description, link, children }: { title: string; description: string; link: { to: string; label: string }; children: ReactNode }) {
  return <section className="sd-card"><header><div><h2>{title}</h2><p>{description}</p></div><Link to={link.to}>{link.label} →</Link></header>{children}</section>;
}
export function ResourceState({ resource, empty, children }: { resource: { loading: boolean; fetching?: boolean; error: boolean; retry: () => void; updatedAt?: Date }; empty: boolean; children: ReactNode }) {
  const hasData = Boolean(resource.updatedAt);
  const updating = resource.loading || resource.fetching;
  const state = updating ? hasData ? 'refreshing' : 'initial-loading' : resource.error ? 'error' : empty ? 'empty' : 'ready';
  return <LoadingRegion state={state} label="Đang tải dữ liệu" retry={resource.retry} className="sd-loading-region" skeleton={<div className="u079-stack"><Skeleton shape="line" width="36%" height={14} /><Skeleton shape="line" width="72%" height={14} delay={0.1} /><Skeleton shape="line" width="56%" height={14} delay={0.16} /></div>}>
    {resource.error && <div className="sd-state" role="alert"><strong>Chưa tải được dữ liệu</strong><p>{hasData ? 'Đang hiển thị dữ liệu từ lần tải gần nhất.' : 'Các mục khác vẫn có thể sử dụng.'}</p></div>}
    {(!resource.error || hasData) && (empty ? <div className="sd-state"><i className="bi bi-check2-circle" aria-hidden="true" /><strong>Không có mục cần xử lý</strong><p>Bạn đã xem hết công việc trong mục này.</p></div> : children)}
    {!resource.error && !empty && <footer className="sd-freshness">Cập nhật {resource.updatedAt?.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}<button type="button" onClick={resource.retry}>Làm mới</button></footer>}
  </LoadingRegion>;
}
function OverviewContent() {
  const { orders, inventory, auction } = useSellerOverview();
  const pending = (orders.data ?? []).filter(o => o.status === 'PENDING').sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const lowStock = (inventory.data?.inventories ?? []).filter(row => row.availableQuantity <= 5).sort((a, b) => a.availableQuantity - b.availableQuantity);
  const active = (auction.data ?? []).filter(a => ['ACTIVE', 'SCHEDULED'].includes(a.status)).sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime));
  return <main className="sd-dashboard">
    <nav className="sd-summary" aria-label="Tóm tắt công việc">{[
      { label: 'Đơn chờ xác nhận', count: pending.length, state: orders, to: '/seller-hub?tab=orders&status=pending', icon: 'receipt' },
      { label: 'Tồn kho cần bổ sung', count: lowStock.length, state: inventory, to: '/seller/products?stock=low', icon: 'box-seam' },
      { label: 'Phiên đang chạy / sắp mở', count: active.length, state: auction, to: '#seller-auction-work', icon: 'hammer' },
    ].map(item => <Link to={item.to} key={item.label}><i className={`bi bi-${item.icon}`} aria-hidden="true" /><span>{item.label}<strong>{!item.state.updatedAt && item.state.loading ? <Skeleton shape="line" width={40} height={24} /> : !item.state.updatedAt && item.state.error ? 'N/A' : item.count}</strong></span><i className="bi bi-arrow-up-right" aria-hidden="true" /></Link>)}</nav>
    <div className="sd-work-grid">
      <Section title="Đơn cần xác nhận" description="Ưu tiên các đơn chờ lâu nhất." link={{ to: '/seller-hub?tab=orders&status=pending', label: 'Xem đơn chờ' }}>
        <ResourceState resource={orders} empty={!pending.length}><ul className="sd-work-list">{pending.slice(0, 5).map(order => <li key={order.id}><span className="sd-row-icon"><i className="bi bi-receipt" aria-hidden="true" /></span><div><Link to={`/seller/orders/success?orderId=${encodeURIComponent(order.id)}`}>{order.orderNumber}</Link><small>{new Date(order.createdAt).toLocaleDateString('vi-VN')} · {order.itemCount ?? order.items?.length ?? 'N/A'} dòng sản phẩm</small></div><strong>{money(Number(order.totalAmount))}</strong></li>)}</ul></ResourceState>
      </Section>
      <Section title="Tồn kho cần chú ý" description="Từ 5 sản phẩm trở xuống, theo từng kho." link={{ to: '/seller/products?stock=low', label: 'Kiểm tra kho' }}>
        <ResourceState resource={inventory} empty={!lowStock.length}><ul className="sd-work-list">{lowStock.slice(0, 5).map(row => { const product = inventory.data?.products.get(row.productId); return <li key={row.id}><Thumbnail src={product?.primaryImageUrl} alt={product?.name ?? row.skuCode} /><div><Link to={`/seller/products?q=${encodeURIComponent(row.skuCode)}&stock=low`}>{product?.name ?? row.skuCode}</Link><small>{row.skuCode} · Kho {row.warehouseId}</small></div><span className={`sd-stock ${row.availableQuantity === 0 ? 'is-empty' : ''}`}>{row.availableQuantity === 0 ? 'Hết hàng' : `Còn ${row.availableQuantity}`}</span></li>; })}</ul></ResourceState>
      </Section>
    </div>
    <div id="seller-auction-work"><Section title="Theo dõi đấu giá" description="Ưu tiên phiên có thời gian kết thúc gần nhất." link={{ to: '/seller-hub?tab=auctions', label: 'Quản lý phiên' }}>
      <ResourceState resource={auction} empty={!active.length}><ul className="sd-auction-list">{active.slice(0, 4).map(row => <li key={row.id}><div><span className="sd-status">{row.status === 'ACTIVE' ? 'Đang diễn ra' : 'Đã lên lịch'}</span><Link to={`/seller/auctions/${encodeURIComponent(row.id)}/result`}>{inventory.data?.products.get(row.productId)?.name ?? ('Phiên #' + row.id.slice(0, 8))}</Link><small>Kết thúc {new Date(row.endTime).toLocaleString('vi-VN')}</small></div><div><strong>{money(Number(row.currentPrice))}</strong><small>{row.acceptedBidCount ?? 0} lượt trả giá</small></div><Link to={`/seller/auctions/${encodeURIComponent(row.id)}/result`} aria-label={`Quản lý phiên ${row.id}`}>Quản lý →</Link></li>)}</ul></ResourceState>
    </Section></div>
    <SellerSidebar />
  </main>;
}
/** Remount resources when identity changes; old responses are also guarded in the hook. */
export default function SellerDashboard() {
  const [identity, setIdentity] = useState(() => getSession()?.accessToken ?? 'guest');
  useEffect(() => { const changed = () => setIdentity(getSession()?.accessToken ?? 'guest'); window.addEventListener('nexus:session-changed', changed); window.addEventListener('storage', changed); return () => { window.removeEventListener('nexus:session-changed', changed); window.removeEventListener('storage', changed); }; }, []);
  return <OverviewContent key={identity} />;
}



