import { fetchAppQuery, invalidatePrivate, invalidatePublic, sessionCacheScope } from '../../../services/query';

/** Cache reads after view adaptation; keep mutation calls and existing hook revisions intact. */
export function withAdminQueryCache<T extends object>(area: string, service: T): T {
  return Object.fromEntries(Object.entries(service).map(([method, value]) => {
    if (typeof value !== 'function') return [method, value];
    const execute = value as (...args: unknown[]) => Promise<unknown>;
    if (/^(list|get)/.test(method)) return [method, (...args: unknown[]) =>
      fetchAppQuery('admin', { area, method, args }, () => execute(...args), { private: true, staleTime: 0 })];
    return [method, async (...args: unknown[]) => {
      const scopeSignature = JSON.stringify(sessionCacheScope());
      const result = await execute(...args);
      // A completed write in an old account must not refresh the next account's private UI.
      if (scopeSignature === JSON.stringify(sessionCacheScope())) {
        await Promise.allSettled([invalidatePrivate(), ...(area === 'catalog' || area === 'auctions' ? [invalidatePublic()] : [])]);
      }
      return result;
    }];
  })) as T;
}
