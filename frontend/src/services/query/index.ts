import { QueryClient, type QueryFunctionContext, type QueryKey } from '@tanstack/react-query';
import { beginSessionRevision, getSession, getSessionRevision } from '../auth/session';

export interface SessionCacheScope {
  userId: string;
  roles: string[];
  revision: number;
}

const ROOT = ['nexus'] as const;
const PRIVATE = [...ROOT, 'private'] as const;
const PUBLIC = [...ROOT, 'public'] as const;
let memoizedScope: SessionCacheScope | null = null;

export function sessionCacheScope(): SessionCacheScope | null {
  const session = getSession();
  if (!session) { memoizedScope = null; return null; }
  const roles = [...session.roles].sort();
  const revision = getSessionRevision();
  if (memoizedScope?.userId === session.userId && memoizedScope.revision === revision &&
    memoizedScope.roles.length === roles.length && memoizedScope.roles.every((role, index) => role === roles[index])) return memoizedScope;
  memoizedScope = { userId: session.userId, roles, revision };
  return memoizedScope;
}

const scopeKey = (scope: SessionCacheScope | null) => scope
  ? [scope.userId, scope.roles, scope.revision] as const
  : ['anonymous', [], getSessionRevision()] as const;

export const appQueryKeys = {
  public: (resource: string, params?: unknown) => [...PUBLIC, resource, params ?? null] as const,
  private: (resource: string, params?: unknown) => [...PRIVATE, ...scopeKey(sessionCacheScope()), resource, params ?? null] as const,
};

/** Private data is scoped to the current account, effective roles and session revision. */
export function privateQueryKey(resource: string, params?: unknown) {
  return appQueryKeys.private(resource, params);
}

function isPrivateQuery(key: QueryKey) {
  return key[0] === ROOT[0] && key[1] === 'private';
}
function matchesCurrentScope(key: QueryKey, current: SessionCacheScope | null) {
  const roles = key[3];
  return current !== null && key[2] === current.userId &&
    Array.isArray(roles) && roles.length === current.roles.length &&
    current.roles.every((role, index) => roles[index] === role) && key[4] === current.revision;
}

/** Public content is reusable across sessions; private cached responses are memory-only. */
export const appQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: typeof window === 'undefined' ? Infinity : 5 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        const status = typeof error === 'object' && error !== null && 'status' in error
          ? Number((error as { status?: unknown }).status) : 0;
        if (status >= 400 && status < 500 && status !== 408 && status !== 429) return false;
        return failureCount < 1;
      },
    },
    mutations: { retry: false },
  },
});

const PUBLIC_STALE_MS: Record<string, number> = {
  categories: 5 * 60_000,
  'catalog-categories': 5 * 60_000,
  'catalog-products': 30_000,
  'catalog-product': 30_000,
};
const PRIVATE_STALE_MS: Record<string, number> = {
  'buyer-profile': 60_000,
  'seller-profile': 60_000,
  notifications: 30_000,
  'admin-dashboard': 30_000,
};
export function queryStaleTime(resource: string, isPrivate = false) {
  return (isPrivate ? PRIVATE_STALE_MS : PUBLIC_STALE_MS)[resource] ?? 0;
}

export async function fetchAppQuery<T>(
  resource: string,
  params: unknown,
  queryFn: (context: QueryFunctionContext<QueryKey>) => Promise<T>,
  options: { private?: boolean; staleTime?: number } = {},
): Promise<T> {
  const isPrivate = options.private ?? false;
  const scope = isPrivate ? sessionCacheScope() : null;
  if (isPrivate && !scope) throw new Error('An active session is required to read private data.');
  const queryKey = isPrivate ? appQueryKeys.private(resource, params) : appQueryKeys.public(resource, params);
  return appQueryClient.fetchQuery({
    queryKey,
    queryFn: async context => {
      if (isPrivate && !matchesCurrentScope(queryKey, sessionCacheScope())) {
        throw new Error('The active session changed before the request started.');
      }
      const result = await queryFn(context);
      if (isPrivate && !matchesCurrentScope(queryKey, sessionCacheScope())) {
        throw new Error('The active session changed before the response arrived.');
      }
      return result;
    },
    staleTime: options.staleTime ?? queryStaleTime(resource, isPrivate),
  });
}

function privateResourceMatches(key: QueryKey, resource?: string) {
  return isPrivateQuery(key) && (resource === undefined || key[5] === resource);
}
export async function invalidatePrivate(resource?: string) {
  await appQueryClient.invalidateQueries({ predicate: query => privateResourceMatches(query.queryKey, resource) });
}
export async function invalidatePublic(resource?: string) {
  await appQueryClient.invalidateQueries({
    predicate: query => query.queryKey[0] === ROOT[0] && query.queryKey[1] === 'public' &&
      (resource === undefined || query.queryKey[2] === resource),
  });
}

/** Cancel and drop prior identities, retaining the active account's in-memory reads. */
export async function clearPrivateQueries() {
  const current = sessionCacheScope();
  const stale = (key: QueryKey) => isPrivateQuery(key) && !matchesCurrentScope(key, current);
  // Freeze the set before awaiting cancellation. The active identity may change again
  // while cancelQueries settles, and a fresh session's queries must remain untouched.
  const staleQueries = new Set(appQueryClient.getQueryCache().findAll({ predicate: query => stale(query.queryKey) }));
  await appQueryClient.cancelQueries({ predicate: query => staleQueries.has(query) });
  appQueryClient.removeQueries({ predicate: query => staleQueries.has(query) });
}

let observedSession = sessionCacheScope();
let observedSignature = JSON.stringify(observedSession);
let sessionLifecycleInstalled = false;
function installSessionLifecycle() {
  if (sessionLifecycleInstalled || typeof window === 'undefined') return;
  sessionLifecycleInstalled = true;
  const sync = (storageChanged = false) => {
    if (storageChanged) beginSessionRevision();
    const next = sessionCacheScope();
    const signature = JSON.stringify(next);
    if (signature !== observedSignature) {
      observedSession = next;
      observedSignature = signature;
      void clearPrivateQueries();
    }
  };
  window.addEventListener('nexus:session-changed', () => sync());
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'nexus.auth.session') sync(true);
  });
  window.setInterval(() => {
    if (observedSession && !getSession()) {
      beginSessionRevision();
      sync();
    }
  }, 5_000);
}
installSessionLifecycle();
