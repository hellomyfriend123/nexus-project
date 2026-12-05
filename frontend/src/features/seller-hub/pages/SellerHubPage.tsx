import { lazy, Suspense, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';


import SellerDetailsDialog from '../components/SellerDetailsDialog';
import { useSellerHub } from '../hooks/useSellerHub';
import { PendingIndicator, RouteFallback } from '../../../shared/components/Loading';

const RevenueTab = lazy(() => import('../components/RevenueTab'));
const SellerDashboard = lazy(() => import('./SellerDashboard'));
const AuctionsTab = lazy(() => import('../components/AuctionsTab'));
const OrdersTab = lazy(() => import('../components/OrdersTab'));
const CreateAuctionDialog = lazy(() => import('../../seller-auction/components/CreateAuctionDialog'));

export interface SellerHubPageProps {
  /**
   * When true the page renders only the workspace and delegates "Tạo phiên đấu giá" to
   * onCreateAuction. The legacy /seller/auctions/new route uses this so it can own a single
   * dialog instance instead of nesting a second one inside this page's own.
   */
  controlled?: boolean;
  onCreateAuction?: () => void;
}

/**
 * Seller workspace.
 *
 * The old in-page tab strip was removed: the account sidebar is now the single navigation for
 * these sections, and keeping both would leave two controls doing the same job. `?tab=` still
 * drives which section renders, and the sidebar links to it.
 */
export default function SellerHubPage(props: SellerHubPageProps) {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  if (!props.controlled && tab !== 'orders' && tab !== 'auctions' && tab !== 'revenue') return <Suspense fallback={<RouteFallback layout="dashboard" />}><SellerDashboard /></Suspense>;
  return <SellerWorkspace {...props}/>;
}
function SellerWorkspace({ controlled = false, onCreateAuction }: SellerHubPageProps) {
  const hub = useSellerHub(controlled ? 'auctions' : undefined);
  const navigate = useNavigate();
  const location = useLocation();
  // Opened in place so the list keeps its filter.
  const [creating, setCreating] = useState(false);
  const openCreate = () => (controlled ? onCreateAuction?.() : setCreating(true));
  return <main className="nx-seller-page"><div className="nx-container">
    <Suspense fallback={<RouteFallback layout="table" />}>
      {hub.activeTab === 'auctions' && <AuctionsTab hub={hub} onCreate={openCreate} />}
      {hub.activeTab === 'orders' && <OrdersTab hub={hub} />}
      {hub.activeTab === 'revenue' && <RevenueTab hub={hub} />}
    </Suspense>
    {!controlled && <SellerDetailsDialog hub={hub} />}
    {!controlled && creating && <Suspense fallback={<PendingIndicator label="Đang mở tạo phiên đấu giá…" />}><CreateAuctionDialog
      open={creating}
      onClose={() => setCreating(false)}
      onCreated={auction => {
        setCreating(false);
        const next = new URLSearchParams(location.search);
        next.set('tab', 'auctions'); next.set('auctionId', auction.id); next.delete('orderId');
        navigate({ pathname: '/seller-hub', search: '?' + next }, {
          state: { sellerDetailBackground: location.pathname + location.search }, preventScrollReset: true,
        });
      }}
    /></Suspense>}
  </div></main>;
}




