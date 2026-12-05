import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Modal from '../../../shared/components/Modal/Modal';
import type { SellerHubState } from '../hooks/useSellerHub';
import '../styles/seller-details-dialog.css';

const OrderDetail = lazy(() => import('../../seller-order-success/pages/OrderSuccessPage'));
const AuctionDetail = lazy(() => import('../../seller-auction-result/pages/SellerAuctionResultPage'));

export default function SellerDetailsDialog({ hub }: { hub: SellerHubState }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [orderFooterTarget, setOrderFooterTarget] = useState<HTMLDivElement | null>(null);
  const orderId = params.get('orderId');
  const auctionId = params.get('auctionId');
  const order = hub.activeTab === 'orders' ? hub.visibleOrders.find(row => row.id === orderId) : null;
  const auction = hub.auctions.find(row => row.id === auctionId);
  let summary: ReactNode = null;
  if (order) summary = <div className="nx-seller-detail-preview"><strong>{order.code}</strong><p>{order.placedAt}</p><strong>{order.total.toLocaleString('vi-VN')} đ</strong></div>;
  else if (auction) summary = <div className="nx-seller-detail-preview"><strong>{auction.product}</strong><p>{auction.roomCode}</p><strong>{auction.currentBid.toLocaleString('vi-VN')} đ</strong></div>;

  function close() {
    if (busy) return;
    if (location.state?.sellerDetailBackground) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('orderId'); next.delete('auctionId');
    setParams(next, { replace: true });
  }

  return (
    <Modal open={Boolean(orderId || auctionId)} onClose={close} busy={busy}
      title={orderId ? 'Chi tiết đơn bán' : 'Chi tiết phiên đấu giá'} size="lg" className={'nx-seller-details-dialog' + (orderId ? ' nx-seller-order-dialog' : '')} footer={orderId ? <div className="nx-order-footer-mount" ref={setOrderFooterTarget} /> : undefined}>
      <Suspense fallback={<>{summary}<p role="status">Đang mở chi tiết…</p></>}>
        {orderId ? <OrderDetail key={orderId} embedded footerTarget={orderFooterTarget} loadingSummary={summary} onBusyChange={setBusy} /> :
          auctionId && <AuctionDetail key={auctionId} auctionId={auctionId} embedded loadingSummary={summary}
            onOpenOrder={id => {
              const next = new URLSearchParams(params);
              next.delete('auctionId'); next.set('orderId', id);
              navigate({ search: '?' + next }, { replace: true, state: location.state, preventScrollReset: true });
            }} />}
      </Suspense>
    </Modal>
  );
}
