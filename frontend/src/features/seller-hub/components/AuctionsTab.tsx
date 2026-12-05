import { Link, useLocation } from 'react-router-dom';
import type { SellerHubState } from '../hooks/useSellerHub';
import { formatSellerMoney } from '../constants/sellerHub.constants';
import SellerListFilters from './SellerListFilters';
import { SellerTableSkeletonRows } from './SellerTableSkeleton';
import AsyncImage from '../../../shared/components/AsyncImage';
const states: Record<string, string> = { all:'Tất cả', live:'Đang diễn ra', SCHEDULED:'Đã lên lịch', ENDED:'Đã kết thúc', CANCELLED:'Đã hủy' };
export default function AuctionsTab({ hub, onCreate }: { hub: SellerHubState; onCreate?: () => void }) {
  const loading = hub.auctionLoading;
  const location = useLocation();
  const detailUrl = (id: string) => {
    const next = new URLSearchParams(location.search);
    next.delete('orderId'); next.delete('auctionId');
    next.set('auctionId', id);
    return { pathname: location.pathname, search: '?' + next };
  };
  return <section role="tabpanel" id="hub-panel-auctions" aria-labelledby="hub-tab-auctions" className="nx-seller-panel"><div className="nx-seller-panel-heading" style={{ justifyContent: 'flex-end' }}>{onCreate ? <button type="button" className="nx-seller-button" onClick={onCreate}>Tạo phiên đấu giá</button> : <Link className="nx-seller-button" to="/seller/auctions/new">Tạo phiên đấu giá</Link>}</div>
    <SellerListFilters label="Bộ lọc phiên đấu giá" query={hub.auctionQuery} onQueryChange={hub.setAuctionQuery}
      searchLabel="Tìm tên sản phẩm hoặc mã phiên">
      <select aria-label="Trạng thái phiên đấu giá" value={hub.auctionFilter} onChange={event => hub.setAuctionFilter(event.target.value)}>
        {Object.entries(states).map(([id, label]) => <option key={id} value={id}>
          {id === 'all' ? 'Tất cả trạng thái' : label}
        </option>)}
      </select>
      <select aria-label="Sắp xếp phiên đấu giá" value={hub.auctionSort} onChange={event => hub.setAuctionSort(event.target.value)}>
        <option value="ending">Sắp kết thúc</option>
        <option value="newest">Mới nhất</option>
        <option value="price-asc">Giá hiện tại tăng dần</option>
        <option value="price-desc">Giá hiện tại giảm dần</option>
      </select>
    </SellerListFilters>
    <div className="u079 nx-seller-auction-region" aria-busy={loading}>
    {hub.auctionError && <div role="alert" className="nx-seller-alert"><p>{hub.auctionError}</p><button type="button" onClick={hub.retryAuctions}>Thử lại</button></div>}
    <div className="nx-seller-inventory"><div className="nx-seller-table-wrap"><table className="nx-seller-table nx-seller-auctions-table"><thead><tr><th>Sản phẩm</th><th>Giá hiện tại</th><th>Lượt trả giá</th><th>Kết thúc</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody key={JSON.stringify([hub.auctionQuery, hub.auctionFilter, hub.auctionSort, loading])} className={loading ? undefined : "nx-seller-rows-enter"}>
      {loading && <SellerTableSkeletonRows columns={6} productColumn />}
      {!loading && hub.visibleAuctions.map(auction => <tr key={auction.id}><td><div className="nx-seller-product"><div className="nx-seller-thumb"><AsyncImage src={auction.image || null} alt={auction.product} width={52} height={52} reveal /></div><div className="nx-seller-product-copy"><strong>{auction.product}</strong><small className="nx-seller-auction-id" title={auction.roomCode}>#{auction.roomCode}</small></div></div></td><td><strong className="nx-seller-price">{formatSellerMoney(auction.currentBid)}</strong><small className="nx-seller-price-note">Khởi điểm {formatSellerMoney(auction.startPrice)}</small></td><td>{auction.bids}</td><td>{auction.endsIn}</td><td>{states[auction.state] ?? auction.backendStatus ?? auction.state}</td><td><div className="nx-seller-action-list"><Link to={detailUrl(auction.id)} preventScrollReset state={{ sellerDetailBackground: location.pathname + location.search }}>Xem chi tiết</Link>{auction.backendStatus === 'SCHEDULED' && <button type="button" disabled={hub.busy} onClick={() => void hub.auctionAction('Chỉnh sửa phiên', auction.id)}>Sửa phiên</button>}{['SCHEDULED','ACTIVE'].includes(auction.backendStatus ?? '') && <button type="button" className="nx-seller-danger" disabled={hub.busy} onClick={() => void hub.auctionAction('Hủy phiên', auction.id)}>Hủy phiên</button>}</div></td></tr>)}
      {!loading && !hub.visibleAuctions.length && <tr><td colSpan={6} className="nx-seller-empty">Không có phiên đấu giá khớp bộ lọc.</td></tr>}
    </tbody></table></div></div>
    </div>
  </section>;
}
