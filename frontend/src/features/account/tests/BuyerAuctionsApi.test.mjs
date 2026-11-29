import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('buyer participated-auctions API uses the authenticated, paged endpoint', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
  const oldFetch = globalThis.fetch;
  const descriptors = ['localStorage', 'sessionStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  for (const [key] of descriptors) Object.defineProperty(globalThis, key, { value: storage, configurable: true });

  try {
    const auth = await server.ssrLoadModule('/src/features/auth/services/auth.api.ts');
    auth.saveSession({
      userId: 'buyer-id',
      email: 'buyer@example.test',
      fullName: 'Test Buyer',
      roles: ['BUYER'],
      accessToken: 'test-token',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }, false);

    const { listParticipatedAuctions } = await server.ssrLoadModule('/src/services/api/catalog.ts');
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return Response.json({
        content: [{
          id: 'auction-id',
          productId: 'product-id',
          sellerId: 'seller-id',
          startingPrice: 100,
          currentPrice: 150,
          startTime: '2026-01-01T00:00:00Z',
          endTime: '2026-01-02T00:00:00Z',
          status: 'ACTIVE',
          highestBidderId: 'buyer-id',
        }],
        page: 1,
        size: 5,
        totalElements: 6,
        totalPages: 2,
        first: false,
        last: false,
      });
    };

    const result = await listParticipatedAuctions(1, 5);
    assert.equal(new URL(request.url).pathname + new URL(request.url).search, '/api/v1/buyer/auction/auctions?page=1&size=5');
    assert.equal(request.options.method ?? 'GET', 'GET');
    assert.equal(new Headers(request.options.headers).get('Authorization'), 'Bearer test-token');
    assert.equal(result.content[0].id, 'auction-id');
    assert.equal(result.content[0].highestBidderId, 'buyer-id');
    assert.equal(result.totalPages, 2);
  } finally {
    globalThis.fetch = oldFetch;
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    await server.close();
  }
});
