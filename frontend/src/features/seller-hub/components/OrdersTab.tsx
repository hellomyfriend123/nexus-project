import { Link, useLocation } from 'react-router-dom';
import type { SellerHubState } from '../hooks/useSellerHub';
import { formatSellerMoney, orderStatusLabels, sellerOrderFilters } from '../constants/sellerHub.constants';
import SellerListFilters from './SellerListFilters';
import { SellerTableSkeletonRows } from './SellerTableSkeleton';
export default function OrdersTab({ hub }: { hub: SellerHubState }) {
  const loading = hub.loading;
  const location = useLocation();
  const detailUrl = (id: string) => {
    const next = new URLSearchParams(location.search);
    next.delete('orderId'); next.delete('auctionId');
    next.set('orderId', id);
    return { pathname: location.pathname, search: '?' + next };
  };
  return <section role="tabpanel" id="hub-panel-orders" aria-labelledby="hub-tab-orders" className="nx-seller-panel">
    <SellerListFilters label="Bộ lọc đơn bán" query={hub.orderQuery} onQueryChange={hub.setOrderQuery} searchLabel="Tìm mã đơn hàng">
      <select aria-label="Trạng thái đơn hàng" value={hub.orderFilter} onChange={event => hub.setOrderFilter(event.target.value)}>
        {sellerOrderFilters.map(filter => <option key={filter.id} value={filter.id}>
          {filter.id === 'all' ? 'Tất cả trạng thái' : filter.label}
        </option>)}
      </select>
      <select aria-label="Sắp xếp đơn hàng" value={hub.orderSort} onChange={event => hub.setOrderSort(event.target.value)}>
        <option value="newest">Mới nhất</option>
        <option value="oldest">Cũ nhất</option>
        <option value="total-asc">Tổng tiền tăng dần</option>
        <option value="total-desc">Tổng tiền giảm dần</option>
      </select>
    </SellerListFilters>
    <div className="u079 nx-seller-order-region" aria-busy={loading}>
    {hub.orderError && <div className="nx-seller-alert" role="alert"><p>{hub.orderError}</p><button type="button" onClick={hub.retryOrders}>Thử lại</button></div>}
    <div className="nx-seller-inventory"><div className="nx-seller-table-wrap"><table className="nx-seller-table nx-seller-orders-table"><thead><tr><th>Mã đơn</th><th>Ngày đặt</th><th>Số sản phẩm</th><th>Tổng tiền</th><th>Trạng thái</th><th /></tr></thead><tbody key={JSON.stringify([hub.orderQuery, hub.orderFilter, hub.orderSort, hub.orderPage, loading])} className={loading ? undefined : "nx-seller-rows-enter"}>
      {loading && <SellerTableSkeletonRows columns={6} />}
      {!loading && hub.visibleOrders.map(order => <tr key={order.id}><td><strong>{order.code}</strong></td><td>{order.placedAt}</td><td>{order.itemCount}</td><td><strong className="nx-seller-price">{formatSellerMoney(order.total)}</strong></td><td><span className={`nx-seller-status nx-seller-status--${order.status}`}>{orderStatusLabels[order.status]}</span></td><td><Link className="nx-seller-text-button" to={detailUrl(order.id)} preventScrollReset state={{ sellerDetailBackground: location.pathname + location.search }}>Xem đơn →</Link></td></tr>)}
      {!loading && !hub.visibleOrders.length && <tr><td colSpan={6} className="nx-seller-empty">Không có đơn hàng khớp bộ lọc.</td></tr>}
    </tbody></table></div><div className="nx-seller-pagination"><span>Trang {hub.orderPage ?? 1} / {hub.orderPages ?? 1}</span><nav aria-label="Phân trang đơn hàng"><button type="button" disabled={(hub.orderPage ?? 1) <= 1} onClick={() => hub.setOrderPage(hub.orderPage - 1)}>Trước</button><button type="button" disabled={(hub.orderPage ?? 1) >= (hub.orderPages ?? 1)} onClick={() => hub.setOrderPage(hub.orderPage + 1)}>Tiếp</button></nav></div></div>
    </div>
  </section>;
}
