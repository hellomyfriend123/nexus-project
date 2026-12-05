import { appQueryClient, privateQueryKey, fetchAppQuery, invalidatePrivate, sessionCacheScope } from '../../../services/query';
import { loadSellerInventory, mutateAuction } from '../../../services/api/seller';
import type { Auction } from '../../../services/api/seller';
import type { AuctionDraft, AuctionProduct } from '../types/createAuction';
import { buildAuctionRequest } from '../utils/auctionValidation';

export function createAuctionDraft(): AuctionDraft {
  return { productId: '', skuId: '', startingPrice: '', startDate: '', startTime: '', duration: '3', startNow: true };
}
/** Product IDs originate only in the authenticated seller's inventory, never a public catalog search. */
export async function getAuctionProducts(sellerId: string, signal?: AbortSignal, fresh = false): Promise<AuctionProduct[]> {
  const snapshot = await fetchAppQuery('seller-inventory', undefined, ({ signal: sharedSignal }) => loadSellerInventory(sharedSignal), { private: true, staleTime: fresh ? 0 : 30_000 });
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  return mapAuctionProducts(snapshot, sellerId);
}
export function getCachedAuctionProducts(sellerId: string): AuctionProduct[] {
  const data = appQueryClient.getQueryData<Awaited<ReturnType<typeof loadSellerInventory>>>(privateQueryKey('seller-inventory'));
  return data ? mapAuctionProducts(data, sellerId) : [];
}
function mapAuctionProducts({ inventories, products, skus }: Awaited<ReturnType<typeof loadSellerInventory>>, sellerId: string): AuctionProduct[] {
  const availableBySku = new Map<string, number>();
  for (const row of inventories) availableBySku.set(row.skuId, (availableBySku.get(row.skuId) ?? 0) + row.availableQuantity);
  const variantsByProduct = new Map<string, AuctionProduct['variants']>();
  for (const sku of skus.values()) {
    if (sku.sellingEnabled === false) continue;
    const variants = variantsByProduct.get(sku.productId) ?? [];
    variants.push({ attributes: sku.attributes ?? [], id: sku.id, name: sku.name || sku.skuCode, code: sku.skuCode, price: sku.price ?? products.get(sku.productId)?.basePrice ?? 0, available: availableBySku.get(sku.id) ?? 0 });
    variantsByProduct.set(sku.productId, variants);
  }
  return [...products.values()].filter(product => product.sellerId === sellerId && product.status === 'ACTIVE' && product.sellingEnabled !== false).map(product => ({
    variants: variantsByProduct.get(product.id) ?? [],
    id: product.id, name: product.name, category: product.categoryName || 'Chưa có danh mục',
    sku: (variantsByProduct.get(product.id) ?? []).map(row => row.code).join(', '),
    image: product.primaryImageUrl || product.images[0] || '', images: product.images,
    description: product.description || '', price: Number(product.basePrice),
  }));
}
export async function createAuction(draft: AuctionDraft, products: AuctionProduct[], now = new Date()) {
  if (!products.some(product => product.id === draft.productId)) throw new Error('Vui lòng chọn sản phẩm từ kho của bạn.');
  const variant = products.find(product => product.id === draft.productId)?.variants.find(row => row.id === draft.skuId);
  if (!variant || variant.available < 1) throw new Error('Chọn phân loại còn hàng để đấu giá.');
  const scope = sessionCacheScope();
  const auction = await mutateAuction(null, buildAuctionRequest(draft, now));
  if (scope !== sessionCacheScope()) throw new DOMException('Aborted', 'AbortError');
  appQueryClient.setQueryData<Auction[]>(privateQueryKey('seller-auctions'), rows => [
    auction, ...(rows ?? []).filter(row => row.id !== auction.id),
  ]);
  void invalidatePrivate('seller-auctions');
  return auction;
}
