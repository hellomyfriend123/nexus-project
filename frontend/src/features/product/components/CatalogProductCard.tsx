import ProductCard from './ProductCard';
import type { CatalogProduct } from '../services/catalog.api';
import AsyncImage from '../../../shared/components/AsyncImage/AsyncImage';
export const CATALOG_PURCHASE_NOTICE = 'Khám phá sản phẩm và đặt hàng với phương thức thanh toán khi nhận hàng.';
export function CatalogImage({ url, name, className = "", reveal = false }: { url: string | null; name: string; className?: string; reveal?: boolean }) {
  return <AsyncImage className={`nx-product-image ${className}`.trim()} src={url} alt={name} loading="lazy" objectFit="contain" reveal={reveal} fallback={<span className="nx-empty" role="img" aria-label={`${name}: chưa có ảnh`}>Chưa có ảnh sản phẩm</span>} />;
}
export default function CatalogProductCard({ product }: { product: CatalogProduct }) {
 return <ProductCard product={product} />;
}
