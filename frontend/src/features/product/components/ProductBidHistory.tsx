import type { useProductDetail } from '../hooks/useProductDetail';
import { formatPrice } from '../services/productService';

export default function ProductBidHistory({ detail }: { detail: ReturnType<typeof useProductDetail> }) {
 const { auction, bidError, bids, bidPage, setBidPage } = detail;
 if (!auction) return null;
 return <section className="nx-history nx-bid-history"><h2 className="nx-bid-history__heading">Lịch sử đấu giá</h2>{bidError ? <p role="alert" className="nx-bid-history__state">{bidError}</p> : !bids ? <p role="status" className="nx-bid-history__state">Đang tải lịch sử đấu giá…</p> : <>{bids.content.length ? <ul className="nx-bid-history__list">{bids.content.map(item => <li key={item.id} className="nx-bid-history__row"><span className="nx-bid-history__avatar" aria-hidden="true"><i className="bi bi-person" /></span><div className="nx-bid-history__identity"><span>{item.bidderName || 'Người đấu giá'}{item.highestBid && <small> · Giá cao nhất</small>}</span><time dateTime={item.placedAt}>{new Date(item.placedAt).toLocaleString('vi-VN')}</time></div><strong>{formatPrice(item.amount)}</strong></li>)}</ul> : <p className="nx-bid-history__state">Chưa có lượt đặt giá</p>}{bids.totalPages > 1 && <nav className="nx-bid-history__pagination" aria-label="Trang lịch sử đấu giá"><button type="button" className="nx-button nx-button-light" disabled={bidPage === 0} onClick={() => setBidPage(value => value - 1)}>Trước</button><span>{bidPage + 1} / {bids.totalPages}</span><button type="button" className="nx-button nx-button-light" disabled={bidPage + 1 >= bids.totalPages} onClick={() => setBidPage(value => value + 1)}>Tiếp</button></nav>}</>}</section>;
}

