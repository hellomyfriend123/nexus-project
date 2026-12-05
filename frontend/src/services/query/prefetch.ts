import { getSession } from '../auth/session';
import { fetchAppQuery, sessionCacheScope, type SessionCacheScope } from './index';
import type { AuthRole } from '../api/auth.types';
import { headerApi } from '../api/header';

let restoredScope: SessionCacheScope | null = null;

/** Optional work must never block navigation or surface a login error. */
export function prefetchNavigation(to: string): void {
  const scope = sessionCacheScope();
  if (!scope) return;
  const url = new URL(to, window.location.origin);
  if (url.origin !== window.location.origin) return;
  const sellerRoute = url.pathname.startsWith('/seller');
  const buyerRoute = ['/', '/cart', '/products', '/buyer-hub'].includes(url.pathname) ||
    url.pathname.startsWith('/buyer/') || url.pathname.startsWith('/categories');
  if (sellerRoute && scope.roles.includes('SELLER')) {
    void import('../../features/seller-hub/services/sellerPrefetch').then(module => {
      if (scope === sessionCacheScope()) return module.prefetchSellerRoute(url);
    }).catch(() => {});
  } else if (buyerRoute && scope.roles.includes('BUYER')) {
    void import('../../features/buyer-hub/services/buyerPrefetch').then(module => {
      if (scope === sessionCacheScope()) return module.prefetchBuyerRoute(url);
    }).catch(() => {});
  }
}

export function prefetchAfterLogin(role: AuthRole, accessToken: string): void {
  warmAuthenticatedSession(role, accessToken, role === 'seller' ? '/seller-hub' : '/');
}

/** Called once at app startup. The in-memory guard also covers React StrictMode. */
export function prefetchRestoredSession(to: string): void {
  const session = getSession();
  const scope = sessionCacheScope();
  if (!session || !scope || scope === restoredScope) return;
  const url = new URL(to, window.location.origin);
  if (url.origin !== window.location.origin) return;
  const sellerRoute = url.pathname.startsWith('/seller');
  const buyerRoute = ['/', '/cart', '/products', '/buyer-hub'].includes(url.pathname) ||
    url.pathname.startsWith('/buyer/') || url.pathname.startsWith('/categories/') ||
    url.pathname === '/categories' || url.pathname.startsWith('/products/') || url.pathname.startsWith('/auctions/');
  if (!sellerRoute && !buyerRoute) return;
  const role = sellerRoute ? 'seller' : scope.roles.includes('BUYER') ? 'buyer' : 'seller';
  if (!scope.roles.includes(role.toUpperCase())) return;
  restoredScope = scope;
  warmAuthenticatedSession(role, session.accessToken, url.pathname + url.search);
}

function warmAuthenticatedSession(role: AuthRole, accessToken: string, destination: string): void {
  if (getSession()?.accessToken !== accessToken || !getSession()?.roles.includes(role.toUpperCase())) return;
  const scope = sessionCacheScope();
  prefetchNavigation(destination);
  const tasks: Promise<unknown>[] = [
    fetchAppQuery('notifications', { size: 5 }, ({ signal }) =>
      Promise.all([headerApi.notifications(signal), headerApi.unreadCount(signal)]), { private: true }),
  ];
  if (scope?.roles.includes('BUYER')) tasks.push(headerApi.cartCount());
  void Promise.allSettled(tasks);
  const warmNext = () => {
    if (scope !== sessionCacheScope() || getSession()?.accessToken !== accessToken) return;
    prefetchNavigation(role === 'seller' ? '/seller/profile' : '/buyer-hub');
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmNext, { timeout: 2000 });
  else window.setTimeout(warmNext, 200);
}
