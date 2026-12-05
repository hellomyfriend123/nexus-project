import type { VariantAttribute } from '../../../shared/utils/variantAttributes';
export interface AuctionProduct {
  variants: { attributes?: VariantAttribute[]; id: string; name: string; code: string; price: number; available: number }[];
  id: string; name: string; category: string; sku: string; image: string; price: number; images: string[]; description: string;
}
export interface AuctionDraft {
  productId: string; skuId: string; startingPrice: string; startDate: string; startTime: string; duration: string; startNow: boolean;
}
export interface CreateAuctionRequest { productId: string; skuId: string; startingPrice: number; startTime: string; endTime: string; }
