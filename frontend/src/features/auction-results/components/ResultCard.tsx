import { Link } from 'react-router-dom';
import type { AuctionProduct, AuctionSummary, Outcome } from '../types/auctionResult';
import AsyncImage from '../../../shared/components/AsyncImage';
export default function ResultCard({ product, summary }: { product: AuctionProduct; summary: AuctionSummary; outcome: Outcome }) {
  return <section className="ar-panel ar-product-card" aria-label="Sản phẩm đấu giá"><div className="ar-product-photo"><AsyncImage src={product.image || null} alt={product.title} loading="lazy" reveal fallback={<span>Chưa có ảnh sản phẩm</span>} /></div><div className="ar-product-info"><p className="ar-eyebrow">SẢN PHẨM ĐẤU GIÁ</p><h2>{product.title}</h2><Link to={'/products/' + product.id + '?auctionId=' + summary.auctionId}>Xem thông tin sản phẩm →</Link></div></section>;
}

