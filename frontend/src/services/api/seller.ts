import type { VariantAttribute } from '../../shared/utils/variantAttributes';
import { appQueryClient, fetchAppQuery, invalidatePrivate, invalidatePublic, privateQueryKey, sessionCacheScope } from '../query';
﻿import { api, ApiError, apiErrorMessage } from './client';
import { adaptUserProfile, type UpdateProfileInput } from './buyer';
const rawGet = <T>(path: string, signal?: AbortSignal) => api<T>('/api/v1' + path, { method: 'GET', signal });
const rawRequest = <T>(path: string, options: RequestInit) => api<T>('/api/v1' + path, options);
export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; first: boolean; last: boolean }
export interface Category { id: string; name: string; status: string; children: Category[] }
export interface Product { id: string; sellerId: string; name: string; description: string | null; basePrice: number; categoryId: string; categoryName: string; status: string; sellingEnabled?: boolean; images: string[]; primaryImageUrl?: string | null }
export interface ProductInput { name: string; description: string; basePrice: number; images: { imageUrl: string; primary: boolean }[] }
export interface Inventory { id: string; skuId: string; productId: string; skuCode: string; skuName: string | null; warehouseId: string; totalQuantity: number; availableQuantity: number; status: string }
export interface Sku { sellingEnabled?: boolean; attributes?: VariantAttribute[]; id: string; productId: string; sellerId: string; skuCode: string; name: string | null; costPrice?: number | null; price: number | null }
export interface SkuInput { attributes?: VariantAttribute[]; productId: string; name?: string; costPrice?: number; price?: number; initialTotalQuantity?: number; initialAvailableQuantity?: number }
export interface OrderItem { id: string; productId: string; skuId?: string | null; productNameSnapshot: string; skuCodeSnapshot?: string | null; quantity: number; unitPrice: number; subtotal: number }
export interface Order { id: string; orderNumber: string; status: string; totalAmount: number; orderType?: 'DIRECT' | 'AUCTION'; subtotal?: number; discount?: number; shippingFee?: number; itemCount?: number; createdAt: string; receiverName?: string; receiverPhone?: string; shippingAddress?: string; items?: OrderItem[] }
const productPath = '/seller/catalog/products';
const fulfillmentPath = '/seller/fulfillment';
const orderPath = '/seller/commerce/orders';
const json = (method: string, data?: unknown): RequestInit => ({ method, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
export const sellerApi = {
    categories: (signal?: AbortSignal) => apiGet<Category[]>('/catalog/categories', signal),
    product: getSellerProduct,
    createProduct: (data: ProductInput & { categoryId: string }) => saveProduct(productPath, json('POST', data)),
    updateSkuSelling: (id: string, sellingEnabled: boolean) => apiRequest<Sku>(fulfillmentPath + '/skus/' + encodeURIComponent(id) + '/selling', json('PATCH', { sellingEnabled })),
    updateSelling: (id: string, sellingEnabled: boolean) => saveProduct(productPath + '/' + encodeURIComponent(id) + '/selling', json('PATCH', { sellingEnabled })),
    updateProduct: (id: string, data: ProductInput) => saveProduct(productPath + '/' + encodeURIComponent(id), json('PUT', data)),
    uploadProductImage: async (id: string, file: File): Promise<string> => {
      const body = new FormData();
      body.append('file', file);
      const result = await rawRequest<unknown>(productPath + '/' + encodeURIComponent(id) + '/images/upload', { method: 'POST', body });
      if (!record(result) || typeof result.publicUrl !== 'string') throw new Error('Phản hồi upload ảnh không hợp lệ.');
      let url: URL;
      try { url = new URL(result.publicUrl); } catch { throw new Error('Phản hồi upload ảnh không hợp lệ.'); }
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Phản hồi upload ảnh không hợp lệ.');
      return result.publicUrl;
    },
    assignCategory: (id: string, categoryId: string) => saveProduct(productPath + '/' + encodeURIComponent(id) + '/category', json('PATCH', { categoryId })),
    deleteProduct: deleteSellerProduct,
    deleteSku: deleteSellerSku,
    inventories: (query: URLSearchParams, signal?: AbortSignal) => apiGet<Page<Inventory>>(fulfillmentPath + '/inventories?' + query, signal),
    updateInventory: updateSellerInventory,
    skus: (page: number, signal?: AbortSignal) => apiGet<Page<Sku>>(fulfillmentPath + '/skus?page=' + page + '&size=100', signal),
    updateSku: (id: string, data: { name: string; costPrice?: number; price: number; attributes?: VariantAttribute[] }) => saveSku(id, data),
    createSku: (data: SkuInput) => apiRequest<Sku>(fulfillmentPath + '/skus', json('POST', data)),
    orders: (page: number, status: string, signal?: AbortSignal, size = 10) => apiGet<Page<Order>>(orderPath + '?page=' + page + '&size=' + size + (status ? '&status=' + encodeURIComponent(status) : ''), signal),
    order: (id: string, signal?: AbortSignal) => apiGet<Order>(orderPath + '/' + encodeURIComponent(id), signal),
    updateOrder: (id: string, status: string) => apiRequest<Order>(orderPath + '/' + encodeURIComponent(id) + '/status', json('PATCH', { status })),
    cancelOrder: (id: string) => apiRequest<Order>(orderPath + '/' + encodeURIComponent(id) + '/cancel', json('POST')),
    profile: (signal?: AbortSignal) => api<unknown>('/api/v1/seller/profile', { signal }).then(adaptUserProfile),
    updateProfile: (input: UpdateProfileInput) => api<unknown>('/api/v1/seller/profile', json('PUT', input)).then(adaptUserProfile),
};
export const messageOf = apiErrorMessage;
export function flatCategories(rows: Category[]): Category[] { return rows.flatMap(row => [row, ...flatCategories(row.children ?? [])]); }
export const nextOrderStatus: Record<string, string> = { PENDING: 'CONFIRMED', CONFIRMED: 'SHIPPING', SHIPPING: 'COMPLETED' };
export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function text(value: unknown) { return typeof value === 'string'; }
function money(value: unknown) { return (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '' && Number.isFinite(Number(value)); }
function strings(value: Record<string, unknown>, keys: string[]) { return keys.every(k => text(value[k])); }
function item(value: unknown, kind: string): boolean {
    if (!record(value)) return false;
    if (kind === 'inventory') return strings(value, ['id', 'skuId', 'productId', 'skuCode', 'warehouseId', 'status']) && (value.skuName == null || text(value.skuName)) && ['totalQuantity', 'availableQuantity'].every(k => Number.isInteger(value[k]) && Number(value[k]) >= 0);
    if (kind === 'sku') return (value.attributes == null || (Array.isArray(value.attributes) && value.attributes.every(a => record(a) && strings(a, ['optionId', 'optionName', 'valueId', 'value']) && (a.colorHex == null || (typeof a.colorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(a.colorHex)))))) && strings(value, ['id', 'productId', 'sellerId', 'skuCode']) && (value.name == null || text(value.name)) && (value.costPrice == null || money(value.costPrice)) && (value.price == null || money(value.price));
    if (kind === 'product') return strings(value, ['id', 'sellerId', 'name', 'status']) && (value.categoryId == null || text(value.categoryId)) && (value.primaryImageUrl == null || text(value.primaryImageUrl)) && (value.description == null || text(value.description)) && (value.sellingEnabled === undefined || typeof value.sellingEnabled === 'boolean') && money(value.basePrice) && Array.isArray(value.images) && value.images.every(text);
    if (kind === 'order') return strings(value, ['id', 'orderNumber', 'status', 'createdAt']) && money(value.totalAmount) && (value.itemCount === undefined || (Number.isInteger(value.itemCount) && Number(value.itemCount) >= 0));
    return false;
}
function category(value: unknown): boolean { return record(value) && strings(value, ['id', 'name', 'status']) && Array.isArray(value.children) && value.children.every(category); }
function validate<T>(path: string, value: unknown): T {
    let valid = false;
    if (path === '/catalog/categories') valid = Array.isArray(value) && value.every(category);
    else {
        const kind = path.includes('/inventories') ? 'inventory' : path.includes('/skus') ? 'sku' : path.includes('/orders') ? 'order' : 'product';
        const paged = path.includes('?');
        if (paged) valid = record(value) && Array.isArray(value.content) && value.content.every(v => item(v, kind)) && ['page', 'size', 'totalElements', 'totalPages'].every(k => Number.isInteger(value[k]) && Number(value[k]) >= 0) && typeof value.first === 'boolean' && typeof value.last === 'boolean';
        else valid = item(value, kind);
        if (valid && kind === 'order' && !paged) { valid = record(value) && ['subtotal', 'discount', 'shippingFee'].every(key => value[key] === undefined || money(value[key])) && Array.isArray(value.items) && value.items.every(v => record(v) && strings(v, ['id', 'productId', 'productNameSnapshot']) && Number.isInteger(v.quantity) && money(v.unitPrice) && money(v.subtotal)); }
    }
    if (!valid) throw new Error('Phản hồi API bán hàng không hợp lệ. Vui lòng tải lại.');
    if (record(value) && !path.includes('?') && !path.includes('/inventories') && !path.includes('/skus') && !path.includes('/orders') && path !== '/catalog/categories') {
      return { ...value, categoryId: value.categoryId ?? '', categoryName: value.categoryName ?? '' } as T;
    }
    return value as T;
}
async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> { return validate<T>(path, await rawGet<unknown>(path, signal)); }
async function apiRequest<T>(path: string, options: RequestInit): Promise<T> { const result = await rawRequest<unknown>(path, options); return options.method === 'DELETE' ? undefined as T : validate<T>(path, result); }

export async function loadSellerInventory(signal?: AbortSignal) {
 const snapshotKey = privateQueryKey('seller-inventory');
 const before = appQueryClient.getQueryData<InventorySnapshot>(snapshotKey);
 const inventories: Inventory[] = [];
 const skus = new Map<string, Sku>();
 await Promise.all([
   (async () => { for(let page=0;;page++) { const result=await sellerApi.inventories(new URLSearchParams({page:String(page),size:'100'}),signal); inventories.push(...result.content); if(result.last || page+1>=result.totalPages) break; } })(),
   (async () => { for (let page = 0; ; page++) { const result = await sellerApi.skus(page, signal); for (const sku of result.content) skus.set(sku.id, sku); if (result.last || page + 1 >= result.totalPages) break; } })(),
 ]);
 const products=new Map<string,Product>();
 await Promise.all([...new Set(inventories.map(i=>i.productId))].map(async id => {
   try { products.set(id, await sellerApi.product(id, signal)); }
   catch (error) {
     // Catalog soft-deletes do not remove fulfillment rows. Skip only missing products;
     // authentication, permission, network and malformed responses must still surface.
     if (!(error instanceof ApiError) || error.status !== 404) throw error;
   }
 }));
 const latest = appQueryClient.getQueryData<InventorySnapshot>(snapshotKey);
 if (latest && latest !== before) {
   const previousRows = new Map(before?.inventories.map(row => [row.id, row]));
   const currentRows = new Map(latest.inventories.map(row => [row.id, row]));
   for (let index = 0; index < inventories.length; index++) {
     const current = currentRows.get(inventories[index].id);
     if (current && current !== previousRows.get(current.id)) inventories[index] = current;
   }
   for (const [id, sku] of latest.skus) { if (skus.has(id) && sku !== before?.skus.get(id)) skus.set(id, sku); }
   for (const id of before?.skus.keys() ?? []) { if (!latest.skus.has(id)) skus.delete(id); }
   for (const [id, product] of latest.products) {
     if (products.has(id) && product !== before?.products.get(id)) products.set(id, product);
   }
   for (const id of before?.products.keys() ?? []) {
     if (!latest.products.has(id)) products.delete(id);
   }
 }
 return {inventories: inventories.filter(row => products.has(row.productId) && skus.has(row.skuId)),products,skus};
}
export async function loadSellerOrders(signal?: AbortSignal) {
 const orders:Order[]=[];
 for(let page=0;;page++){const result=await sellerApi.orders(page,'',signal,100);orders.push(...result.content);if(result.last || page+1>=result.totalPages)break;}
 return orders;
}

export interface Auction {skuId?:string|null;skuCode?:string|null;skuName?:string|null;createdAt?:string;id:string;productId:string;sellerId:string;startingPrice:number;currentPrice:number;startTime:string;endTime:string;status:string;highestBidderId?:string;acceptedBidCount?:number}
export async function loadSellerAuctions(sellerId: string, signal?: AbortSignal) {
  const startedAt = Date.now();
  const rows: Auction[] = [];
  for (let page = 0; ; page++) {
    const query = new URLSearchParams({ page: String(page), size: '100' });
    const result = await rawGet<Page<Auction>>('/seller/auction/auctions?' + query, signal);
    if (!result || !Array.isArray(result.content) || !Number.isInteger(result.totalPages) || result.totalPages < 0 || typeof result.last !== 'boolean') {
      throw new Error('Phản hồi đấu giá không hợp lệ.');
    }
    rows.push(...result.content.filter(row => row.sellerId === sellerId));
    if (result.last || page + 1 >= result.totalPages) break;
  }
  return Promise.all(rows.map(async row => {
    const key = privateQueryKey('seller-auction', { id: row.id });
    const before = appQueryClient.getQueryData<Auction>(key);
    const detail = await fetchAppQuery('seller-auction', { id: row.id }, async ({ signal: sharedSignal }) => {
      const response = await rawGet<Auction>('/auction/auctions/' + encodeURIComponent(row.id), sharedSignal);
      const latest = appQueryClient.getQueryData<Auction>(key);
      return latest && latest !== before ? latest : response;
    }, { private: true, staleTime: 15_000 });
    signal?.throwIfAborted();
    // Prefer a detail fetched or updated after this list request began.
    if ((appQueryClient.getQueryState(key)?.dataUpdatedAt ?? 0) >= startedAt) return detail;
    return { ...detail, ...row };
  }));
}
export const mutateAuction = (id: string | null, data?: unknown) => saveSellerAuction('/seller/auction/auctions' + (id ? '/' + encodeURIComponent(id) : ''), json(id ? 'PUT' : 'POST', data));
export const cancelAuction = (id: string) => saveSellerAuction('/seller/auction/auctions/' + encodeURIComponent(id) + '/cancel', json('POST'));

export interface Shipment {id:string;orderId:string;trackingNumber?:string;status:string}
function adaptShipment(value: unknown): Shipment {
 if (!record(value) || !strings(value, ['id', 'orderId']) || !['PENDING', 'SHIPPED', 'DELIVERED'].includes(String(value.status)) || (value.trackingNumber != null && !text(value.trackingNumber))) throw new Error('Phản hồi vận đơn không hợp lệ.');
 return value as unknown as Shipment;
}
export const listSellerShipments = async (orderId: string, signal?: AbortSignal): Promise<Shipment[]> => {
 const value = await rawGet<unknown>('/seller/fulfillment/shipments?orderId=' + encodeURIComponent(orderId), signal);
 if (!Array.isArray(value)) throw new Error('Phản hồi danh sách vận đơn không hợp lệ.');
 const rows = value.map(adaptShipment);
 if (rows.some(row => row.orderId !== orderId)) throw new Error('Vận đơn không thuộc đơn hàng đang xem.');
 return rows;
};
export const createShipment = (orderId: string) => rawRequest<unknown>('/seller/fulfillment/shipments', json('POST', { orderId })).then(adaptShipment);
export const updateShipment=(id:string,status:string)=>rawRequest<unknown>('/seller/fulfillment/shipments/'+encodeURIComponent(id)+'/status',json('PATCH',{status})).then(adaptShipment);

/** Product PUT replaces its image list, so preserve the independent primary URL. */
export function productImagesForUpdate(product: { images?: string[]; primaryImageUrl?: string | null }) {
  const images = product.images ?? [];
  const primaryIndex = Math.max(0, images.indexOf(product.primaryImageUrl ?? ''));
  return images.map((imageUrl, index) => ({ imageUrl, primary: index === primaryIndex }));
}

type InventorySnapshot = { inventories: Inventory[]; products: Map<string, Product>; skus: Map<string, Sku> };

async function getSellerProduct(id: string, signal?: AbortSignal): Promise<Product> {
  signal?.throwIfAborted();
  if (!sessionCacheScope()) return apiGet<Product>('/catalog/products/' + encodeURIComponent(id), signal);
  const key = privateQueryKey('seller-product', { id });
  const product = await fetchAppQuery<Product | null>('seller-product', { id }, async ({ signal: sharedSignal }) => {
    const before = appQueryClient.getQueryData<Product | null>(key);
    const response = await apiGet<Product>('/catalog/products/' + encodeURIComponent(id), sharedSignal);
    const latest = appQueryClient.getQueryData<Product | null>(key);
    return latest !== undefined && latest !== before ? latest : response;
  }, { private: true, staleTime: 30_000 });
  signal?.throwIfAborted();
  if (product === null) throw new ApiError(404, 'Sản phẩm đã được xóa.');
  return product;
}

async function saveProduct(path: string, options: RequestInit): Promise<Product> {
  const scope = sessionCacheScope();
  const product = await apiRequest<Product>(path, options);
  if (scope && scope === sessionCacheScope()) {
    const key = privateQueryKey('seller-product', { id: product.id });
    appQueryClient.setQueryData(key, product);
    appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous => {
      if (!previous || !previous.products.has(product.id)) return previous;
      const products = new Map(previous.products);
      products.set(product.id, product);
      return { ...previous, products };
    });
  }
  return product;
}

async function deleteSellerProduct(id: string): Promise<void> {
  const scope = sessionCacheScope();
  await apiRequest<void>(productPath + '/' + encodeURIComponent(id), json('DELETE'));
  if (!scope || scope !== sessionCacheScope()) return;
  const key = privateQueryKey('seller-product', { id });
  appQueryClient.setQueryData(key, null);
  appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous => {
    if (!previous) return previous;
    const products = new Map(previous.products);
    products.delete(id);
    return { ...previous, inventories: previous.inventories.filter(row => row.productId !== id), products, skus: new Map([...previous.skus].filter(([, sku]) => sku.productId !== id)) };
  });
}

async function updateSellerInventory(id: string, operation: string, quantity: number): Promise<Inventory> {
  const scope = sessionCacheScope();
  const inventory = await apiRequest<Inventory>(fulfillmentPath + '/inventories/' + encodeURIComponent(id), json('PATCH', { operation, quantity }));
  if (scope && scope === sessionCacheScope()) {
    appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous =>
      previous ? { ...previous, inventories: previous.inventories.map(row => row.id === inventory.id ? inventory : row) } : previous);
  }
  return inventory;
}

async function saveSellerAuction(path: string, options: RequestInit): Promise<Auction> {
  const scope = sessionCacheScope();
  const auction = await rawRequest<Auction>(path, options);
  if (scope && scope === sessionCacheScope()) {
    appQueryClient.setQueryData(privateQueryKey('seller-auction', { id: auction.id }), auction);
    appQueryClient.setQueryData<Auction[]>(privateQueryKey('seller-auctions'), previous =>
      previous ? previous.map(row => row.id === auction.id ? auction : row) : previous);
    await appQueryClient.invalidateQueries({ queryKey: privateQueryKey('seller-auction-detail', { auctionId: auction.id }), exact: true, refetchType: 'none' });
    void invalidatePrivate('seller-inventory');
    void invalidatePublic('product-skus');
  }
  return auction;
}

async function saveSku(id: string, data: { name: string; costPrice?: number; price: number; attributes?: VariantAttribute[] }): Promise<Sku> {
  const scope = sessionCacheScope();
  const sku = await apiRequest<Sku>('/seller/fulfillment/skus/' + encodeURIComponent(id), json('PATCH', data));
  if (scope && scope === sessionCacheScope()) {
    appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous => {
      if (!previous) return previous;
      const skus = new Map(previous.skus); skus.set(id, sku);
      return { ...previous, skus, inventories: previous.inventories.map(row => row.skuId === id ? { ...row, skuName: sku.name } : row) };
    });
  }
  return sku;
}

export async function loadSellerRevenueOrders(signal?: AbortSignal): Promise<Order[]> {
 try {
  const rows = await rawGet<Order[]>('/seller/commerce/revenue/orders', signal);
  if (Array.isArray(rows)) return rows;
 } catch (error) {
  if (signal?.aborted) throw error;
 }
 const summaries = await loadSellerOrders(signal);
 return Promise.all(summaries.map((row) => sellerApi.order(row.id, signal)));
}


async function deleteSellerSku(id: string): Promise<void> {
  const scope = sessionCacheScope();
  await apiRequest<void>(fulfillmentPath + '/skus/' + encodeURIComponent(id), json('DELETE'));
  if (!scope || scope !== sessionCacheScope()) return;
  appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous => {
    if (!previous) return previous;
    const skus = new Map(previous.skus); skus.delete(id);
    return { ...previous, skus, inventories: previous.inventories.filter(row => row.skuId !== id) };
  });
  await Promise.all([invalidatePrivate('seller-inventory'), invalidatePublic()]);
}
