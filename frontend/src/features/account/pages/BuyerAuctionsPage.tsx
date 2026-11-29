import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountPage from '../../../shared/components/AccountLayout/AccountPage';
import { getSession } from '../../../services/api/auth';
import { ApiError } from '../../../services/api/client';
import { getCatalogProduct, listParticipatedAuctions, type Auction, type CatalogProductDetail } from '../../../services/api/catalog';
import './buyer-auctions.css';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
const statusLabels: Record<string, string> = {
  SCHEDULED: 'Sắp bắt đầu',
  ACTIVE: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
};

interface ParticipatedAuction {
  auction: Auction;
  product: CatalogProductDetail | null;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export default function BuyerAuctionsPage() {
  const session = getSession();
  const userId = session?.userId ?? null;
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [rows, setRows] = useState<ParticipatedAuction[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    setRows([]);

    async function load() {
      try {
        const result = await listParticipatedAuctions(page, 10, controller.signal);
        const loadedRows = await Promise.all(result.content.map(async auction => {
          try {
            return { auction, product: await getCatalogProduct(auction.productId, controller.signal) };
          } catch (loadError) {
            if (loadError instanceof ApiError && loadError.status === 404) return { auction, product: null };
            throw loadError;
          }
        }));
        if (controller.signal.aborted) return;
        setRows(loadedRows);
        setTotalPages(result.totalPages);
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Không thể tải danh sách đấu giá.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [page, retry, userId]);

  return (
    <AccountPage title="Đấu giá đã tham gia" description="Theo dõi các phiên đấu giá bạn đã đặt giá.">
      {!userId ? (
        <div className="nx-account__form">
          <p className="nx-account__hint">Đăng nhập để xem các phiên đấu giá bạn đã tham gia.</p>
          <Link className="nx-button nx-button-primary" to="/login" state={{ from: '/buyer/auctions' }}>Đăng nhập</Link>
        </div>
      ) : (
        <section className="nx-account-auctions" aria-label="Danh sách đấu giá đã tham gia" aria-busy={loading}>
          {loading && <p className="nx-account-auctions__message" role="status">Đang tải phiên đấu giá…</p>}
          {!loading && error && (
            <div className="nx-account-auctions__message is-error" role="alert">
              <p>{error}</p>
              <button type="button" className="nx-button nx-button-soft" onClick={() => setRetry(value => value + 1)}>Thử lại</button>
            </div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="nx-account-auctions__message">
              <h2>Chưa tham gia phiên đấu giá nào</h2>
              <p>Các phiên bạn đã đặt giá sẽ xuất hiện tại đây.</p>
              <Link className="nx-button nx-button-primary" to="/products">Khám phá sản phẩm</Link>
            </div>
          )}
          {!error && rows.length > 0 && (
            <div className="nx-account-auctions__list">
              {rows.map(({ auction, product }) => (
                <article className="nx-account-auction" key={auction.id}>
                  <Link className="nx-account-auction__image" to={`/products/${encodeURIComponent(auction.productId)}?auctionId=${encodeURIComponent(auction.id)}`} aria-label={`Xem ${product?.name ?? 'sản phẩm đấu giá'}`}>
                    {product?.primaryImageUrl || product?.images[0]
                      ? <img src={product.primaryImageUrl ?? product.images[0]} alt="" />
                      : <span aria-hidden="true">Đấu giá</span>}
                  </Link>
                  <div className="nx-account-auction__details">
                    <div className="nx-account-auction__title-row">
                      <h2>{product?.name ?? 'Sản phẩm không còn hiển thị'}</h2>
                      <span className={`nx-account-auction__status is-${auction.status.toLowerCase()}`}>{statusLabels[auction.status] ?? auction.status}</span>
                    </div>
                    <dl>
                      <div><dt>Giá hiện tại</dt><dd>{money.format(auction.currentPrice)}</dd></div>
                      <div><dt>Giá khởi điểm</dt><dd>{money.format(auction.startingPrice)}</dd></div>
                      <div><dt>Kết thúc</dt><dd>{formatTime(auction.endTime)}</dd></div>
                    </dl>
                    <Link className="nx-account-auction__link" to={`/products/${encodeURIComponent(auction.productId)}?auctionId=${encodeURIComponent(auction.id)}`}>
                      Xem phiên đấu giá <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
          {!loading && !error && totalPages > 1 && (
            <nav className="nx-account-auctions__pagination" aria-label="Phân trang đấu giá đã tham gia">
              <button type="button" className="nx-button nx-button-soft" disabled={page === 0} onClick={() => setPage(current => current - 1)}>Trước</button>
              <span>Trang {page + 1} / {totalPages}</span>
              <button type="button" className="nx-button nx-button-soft" disabled={page + 1 >= totalPages} onClick={() => setPage(current => current + 1)}>Tiếp</button>
            </nav>
          )}
        </section>
      )}
    </AccountPage>
  );
}
