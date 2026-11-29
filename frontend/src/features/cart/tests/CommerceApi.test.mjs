import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('commerce adapters accept backend DTOs and reject unsafe monetary data', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
  try {
    const { adaptCommerceCart, adaptCommerceOrder, adaptCommerceOrders, adaptOrderSummary } = await server.ssrLoadModule('/src/services/api/commerce.ts');
    const line = { id: 'line', productId: 'product', skuId: null, sellerId: 'seller', quantity: 2, unitPrice: 12500, lineTotal: 25000 };
    const cart = { id: 'cart', buyerId: 'buyer', status: 'ACTIVE', subtotal: 25000, itemCount: 2, items: [line] };
    assert.deepEqual(adaptCommerceCart(cart).items, [line]);
    for (const invalid of [NaN, Infinity, -1, '25000', null]) assert.throws(() => adaptCommerceCart({ ...cart, subtotal: invalid }));
    assert.throws(() => adaptCommerceCart({ ...cart, items: [{ ...line, quantity: 0 }] }));
    assert.throws(() => adaptCommerceCart({ ...cart, items: [{ ...line, quantity: 1.5 }] }));
    assert.throws(() => adaptCommerceCart({ ...cart, items: null }));
    const summary = { id: 'order', orderNumber: 'NX-1', sellerId: 'seller', orderType: 'DIRECT', status: 'PENDING', totalAmount: 25000, itemCount: 1, createdAt: '2026-11-16T17:00:00Z' };
    assert.deepEqual(adaptOrderSummary(summary), summary);
    assert.throws(() => adaptOrderSummary({ ...summary, status: 'PAID' }));
    assert.throws(() => adaptOrderSummary({ ...summary, createdAt: 'invalid' }));
    const order = { ...summary, items: [{ ...line, productNameSnapshot: 'Camera' }], shippingAddress: 'Address', receiverName: 'Buyer', receiverPhone: '0900000000' };
    assert.equal(adaptCommerceOrder(order).items[0].productNameSnapshot, 'Camera');
    assert.deepEqual(adaptCommerceOrders([order, { ...order, id: 'order-2', sellerId: 'seller-2' }]).map(item => item.sellerId), ['seller', 'seller-2']);
    assert.throws(() => adaptCommerceOrders([]));
    assert.throws(() => adaptCommerceOrders(order));
    assert.throws(() => adaptCommerceOrder({ ...order, totalAmount: '25000' }));
    assert.throws(() => adaptCommerceOrder({ ...order, items: [{ ...line, productNameSnapshot: 123 }] }));
  } finally { await server.close(); }
});

test('checkout requires items and accepts a cart with multiple sellers', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
  try {
    const { validateCheckoutCart } = await server.ssrLoadModule('/src/features/cart/services/cart.contract.ts');
    assert.ok(validateCheckoutCart({ items: [] }));
    assert.equal(validateCheckoutCart({ items: [{ sellerId: 'a' }, { sellerId: 'a' }] }), null);
    assert.equal(validateCheckoutCart({ items: [{ sellerId: 'a' }, { sellerId: 'b' }] }), null);
  } finally { await server.close(); }
});

test('checkout sends only selected cart item IDs', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
  const originalFetch = globalThis.fetch;
  try {
    const { commerceApi } = await server.ssrLoadModule('/src/services/api/commerce.ts');
    let requestBody;
    globalThis.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify([{
        id: 'order', orderNumber: 'NX-1', sellerId: 'seller', orderType: 'DIRECT', status: 'PENDING',
        totalAmount: 25000, createdAt: '2026-11-16T17:00:00Z', shippingAddress: 'Address',
        receiverName: 'Buyer', receiverPhone: '0900000000',
        items: [{ id: 'order-item', productId: 'product', skuId: null, sellerId: 'seller', productNameSnapshot: 'Product', quantity: 1, unitPrice: 25000 }],
      }]), { status: 201, headers: { 'Content-Type': 'application/json' } });
    };

    await commerceApi.checkout({
      receiverName: 'Buyer', receiverPhone: '0900000000', shippingAddress: 'Address',
      paymentMethod: 'COD', cartItemIds: ['selected-line'],
    });

    assert.deepEqual(requestBody.cartItemIds, ['selected-line']);
  } finally {
    globalThis.fetch = originalFetch;
    await server.close();
  }
});
