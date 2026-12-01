import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

const storage = () => {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
};

test('seller result loads bidder names from the seller-owned bid endpoint', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  const originalFetch = globalThis.fetch;
  const oldLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const oldSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage(), configurable: true });

  try {
    const auth = await server.ssrLoadModule('/src/features/auth/services/auth.api.ts');
    auth.saveSession({
      userId: 'seller',
      email: 'seller@example.test',
      fullName: 'Test Seller',
      roles: ['SELLER'],
      accessToken: 'test-token',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }, false);

    const { auctionResultService } = await server.ssrLoadModule(
      '/src/features/seller-auction-result/services/auctionResultService.ts',
    );
    const auctionId = '00000000-0000-4000-8000-000000000001';
    const bidderId = '00000000-0000-4000-8000-000000000002';
    const timestamp = '2026-11-01T12:00:00Z';
    const requestedUrls = [];

    globalThis.fetch = async url => {
      const path = String(url);
      requestedUrls.push(path);
      if (path.includes('/settlement')) {
        return Response.json({ message: 'Not found' }, { status: 404 });
      }
      if (path.includes('/seller/auction/auctions/') && path.includes('/bids?')) {
        return Response.json({
          content: [{
            id: 'bid-1',
            auctionId,
            bidderId,
            bidderName: 'Nguyễn Văn A',
            amount: 500,
            status: 'ACCEPTED',
            placedAt: timestamp,
            highestBid: true,
          }],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        });
      }
      if (path.includes('/catalog/products/')) {
        return Response.json({
          id: 'product-1',
          name: 'Sản phẩm đấu giá',
          sellerId: 'seller',
          basePrice: 100,
          status: 'ACTIVE',
          primaryImageUrl: null,
          images: [],
          categoryId: null,
          categoryName: null,
          description: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }
      return Response.json({
        id: auctionId,
        productId: 'product-1',
        sellerId: 'seller',
        startingPrice: 100,
        currentPrice: 500,
        startTime: timestamp,
        endTime: timestamp,
        status: 'ACTIVE',
        highestBidderId: bidderId,
        acceptedBidCount: 1,
      });
    };

    const result = await auctionResultService.getResult(auctionId, 'seller');

    assert.equal(result.bids[0].name, 'Nguyễn Văn A');
    assert.equal(result.bids[0].winner, true);
    assert.match(result.bids[0].amount, /500/);
    assert.match(result.bids[0].time, /2026/);
    assert.equal(result.winner.name, 'Nguyễn Văn A');
    assert.ok(requestedUrls.some(url => url.includes(`/seller/auction/auctions/${auctionId}/bids`)));
    assert.ok(!requestedUrls.some(url => url.includes(`/api/v1/auction/auctions/${auctionId}/bids`)));
  } finally {
    globalThis.fetch = originalFetch;
    if (oldLocal) Object.defineProperty(globalThis, 'localStorage', oldLocal);
    else delete globalThis.localStorage;
    if (oldSession) Object.defineProperty(globalThis, 'sessionStorage', oldSession);
    else delete globalThis.sessionStorage;
    await server.close();
  }
});
