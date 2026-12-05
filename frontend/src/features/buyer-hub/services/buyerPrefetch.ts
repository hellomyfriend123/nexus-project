import { fetchAppQuery } from '../../../services/query';
import { buyerApi } from '../../../services/api/buyer';
import { commerceApi } from '../../../services/api/commerce';
import { getCatalogCategories } from '../../../services/api/catalog';
import { listDiscoveryProducts } from '../../../services/api/discovery';
import { loadHomeProducts } from '../../home/services/homeProducts';
import { HOME_PRODUCT_LIMIT, HOME_AUCTION_LIMIT } from '../../home/constants/homeContent';

export async function prefetchBuyerRoute(url: URL): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  const profile = () => fetchAppQuery('buyer-profile', {}, ({ signal }) => buyerApi.profile(signal), { private: true, staleTime: 60_000 });
  if (url.pathname === '/') {
    tasks.push(import('../../home/pages/HomePage'));
    tasks.push(fetchAppQuery('categories', {}, ({ signal }) => getCatalogCategories(signal), { staleTime: 300_000 }));
    tasks.push(fetchAppQuery('home-products', { limit: HOME_PRODUCT_LIMIT }, ({ signal }) => loadHomeProducts(false, signal), { staleTime: 30_000 }));
    tasks.push(fetchAppQuery('home-auctions', { limit: HOME_AUCTION_LIMIT }, ({ signal }) => loadHomeProducts(true, signal), { private: true, staleTime: 5000 }));
  } else if (url.pathname === '/cart') {
    tasks.push(import('../../cart/pages/CartPage'), profile());
    tasks.push(fetchAppQuery('buyer-cart', {}, ({ signal }) => commerceApi.cart(signal), { private: true, staleTime: 10_000 }));
  } else if (url.pathname === '/buyer-hub') {
    tasks.push(import('../pages/BuyerHubPage'), profile());
    tasks.push(fetchAppQuery('buyer-orders', { page: 0, status: null, revision: 0 }, () => commerceApi.orders(), { private: true, staleTime: 30_000 }));
  } else if (url.pathname === '/buyer/profile' || url.pathname === '/buyer/address') {
    tasks.push(url.pathname.endsWith('/address') ? import('../../account/pages/AddressPage') : import('../../account/pages/ProfilePage'), profile());
  } else if (url.pathname === '/products' || url.pathname.startsWith('/categories')) {
    tasks.push(import('../../product/pages/ProductPage'));
    const mode = url.searchParams.get('mode') === 'auction' ? 'auction' : 'buy-now';
    const categoryId = url.pathname.split('/')[2] || url.searchParams.get('categoryId') || undefined;
    const query = mode === 'auction' ? { mode, page: 0, size: 24 } as const :
      { mode, keyword: (url.searchParams.get('q') ?? '').trim(), categoryId, status: 'ACTIVE', page: 0, size: 24, sort: 'createdAt,desc', minPrice: undefined, maxPrice: undefined } as const;
    tasks.push(fetchAppQuery('catalog-products', query, ({ signal }) => listDiscoveryProducts(query, signal), { private: mode === 'auction', staleTime: mode === 'auction' ? 5000 : 30_000 }));
  }
  await Promise.allSettled(tasks);
}
