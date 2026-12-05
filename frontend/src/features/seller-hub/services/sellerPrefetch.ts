import { fetchAppQuery } from '../../../services/query';
import { getSession } from '../../../services/auth/session';
import { loadSellerInventory, loadSellerOrders, loadSellerAuctions, sellerApi } from '../../../services/api/seller';

export async function prefetchSellerRoute(url: URL): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  const sellerId = getSession()?.userId;
  if (!sellerId) return;
  const inventory = () => fetchAppQuery('seller-inventory', undefined, ({ signal }) => loadSellerInventory(signal), { private: true, staleTime: 30_000 });
  const orders = () => fetchAppQuery('seller-orders', undefined, ({ signal }) => loadSellerOrders(signal), { private: true, staleTime: 30_000 });
  const auctions = () => fetchAppQuery('seller-auctions', undefined, ({ signal }) => loadSellerAuctions(sellerId, signal), { private: true, staleTime: 30_000 });
  if (url.pathname === '/seller/products') {
    tasks.push(import('../../seller-inventory/pages/SellerInventoryPage'), inventory());
  } else if (url.pathname === '/seller-hub') {
    tasks.push(import('../pages/SellerHubPage'));
    const tab = url.searchParams.get('tab');
    if (tab === 'orders') tasks.push(import('../components/OrdersTab'), orders());
    else if (tab === 'auctions') tasks.push(import('../components/AuctionsTab'), inventory(), auctions());
    else tasks.push(import('../pages/SellerDashboard'), orders(), inventory(), auctions());
  } else if (url.pathname === '/seller/profile' || url.pathname === '/seller/address') {
    tasks.push(url.pathname.endsWith('/address') ? import('../../account/pages/AddressPage') : import('../../account/pages/ProfilePage'));
    tasks.push(fetchAppQuery('seller-profile', {}, ({ signal }) => sellerApi.profile(signal), { private: true, staleTime: 60_000 }));
  }
  await Promise.allSettled(tasks);
}
