import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const storage = () => {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
};

test('product auction history shows bidder alias, amount, time and highest marker', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  const oldLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const oldSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage(), configurable: true });

  try {
    const auth = await server.ssrLoadModule('/src/features/auth/services/auth.api.ts');
    auth.saveSession({
      userId: 'buyer',
      email: 'buyer@example.test',
      fullName: 'Test Buyer',
      roles: ['BUYER'],
      accessToken: 'test-token',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }, false);

    const { default: ProductPurchase } = await server.ssrLoadModule(
      '/src/features/product/components/ProductPurchase.tsx',
    );
    const timestamp = '2026-11-01T12:00:00Z';
    const product = {
      id: 'product',
      name: 'Sản phẩm đấu giá',
      basePrice: 100,
      status: 'ACTIVE',
      sellerId: 'seller',
      categoryId: null,
      categoryName: 'Đồ điện tử',
      primaryImageUrl: null,
      createdAt: timestamp,
      description: '',
      images: [],
      updatedAt: timestamp,
    };
    const detail = {
      navigate: () => {},
      auction: {
        id: 'auction',
        productId: 'product',
        sellerId: 'seller',
        startingPrice: 100,
        currentPrice: 500,
        startTime: timestamp,
        endTime: timestamp,
        status: 'ACTIVE',
        highestBidderId: 'other-bidder',
        acceptedBidCount: 1,
      },
      active: true,
      remaining: 0,
      bid: 500,
      setBid: () => {},
      quantity: 1,
      setQuantity: () => {},
      pending: false,
      bidRefreshFailed: false,
      submitBid: () => {},
      addToCart: () => {},
      notice: '',
      bidError: '',
      bids: {
        content: [{
          id: 'bid-1',
          bidderId: 'other-bidder',
          bidderName: 'Nguyễn A***',
          amount: 500,
          placedAt: timestamp,
          highestBid: true,
        }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
      bidPage: 0,
      setBidPage: () => {},
      skus: [],
      selectedSkuId: null,
      setSelectedSkuId: () => {},
      selectedSku: null,
    };
    const html = renderToStaticMarkup(
      createElement(ProductPurchase, { product, detail }),
    );

    assert.match(html, /Nguyễn A\*\*\*/);
    assert.match(html, /Cao nhất/);
    assert.match(html, /500/);
    assert.match(html, /2026/);
    assert.doesNotMatch(html, /other-bidder/);
  } finally {
    if (oldLocal) Object.defineProperty(globalThis, 'localStorage', oldLocal);
    else delete globalThis.localStorage;
    if (oldSession) Object.defineProperty(globalThis, 'sessionStorage', oldSession);
    else delete globalThis.sessionStorage;
    await server.close();
  }
});
