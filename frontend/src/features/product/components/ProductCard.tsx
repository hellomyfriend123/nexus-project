import { Link } from 'react-router-dom';
import type { Listing } from '../../../services/api/catalog';
import { formatPrice } from '../services/productService';
import AsyncImage from '../../../shared/components/AsyncImage/AsyncImage';
import { Skeleton } from '../../../shared/components/Loading';
import '../styles/product-card.css';
import AddToCartButton from './AddToCartButton';
import useProductCardMotion from '../hooks/useProductCardMotion';
import '../styles/product-card-motion.css';
function ProductCard({ product }: { product: Listing }) {
 const { cardRef, onPointerMove, onPointerLeave } = useProductCardMotion();
 const auction = product.auction;
 const url = '/products/' + product.id + (auction ? '?auctionId=' + encodeURIComponent(auction.id) : '');
 return <article ref={cardRef} className="nx-listing-card u049-product-card" data-auction={!!auction} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
 <div className="nx-listing-card__media"><span className={'nx-listing-card__badge ' + (auction ? 'nx-listing-card__badge--auction' : '')}>{auction ? '◷ Đấu giá trực tiếp' : 'MUA NGAY'}</span>
 <Link to={url}><AsyncImage className="nx-listing-card__image u049-product-image" imageClassName="nx-listing-card__photo" src={product.primaryImageUrl} alt={product.name} loading="lazy" decoding="async" reveal fallback={<span className="nx-empty" role="img" aria-label={product.name + ": chưa có ảnh"}>Chưa có ảnh sản phẩm</span>} /></Link></div>
 <div className="nx-listing-card__body"><div className="nx-listing-card__category">{product.categoryName}</div>
 <Link className="nx-listing-card__title" to={url}>{product.name}</Link>
 <div className={'nx-listing-card__price ' + (auction ? 'nx-red' : 'nx-blue')}>{auction && <small>Giá đấu hiện tại: </small>}{formatPrice(auction?.currentPrice ?? product.basePrice)}</div>
 {auction && <small className="nx-listing-card__end">Kết thúc: {new Date(auction.endTime).toLocaleString('vi-VN')}</small>}
 <div className="nx-listing-card__action">{auction ? <Link className="nx-button nx-button-primary" to={url}>Xem phiên đấu giá</Link> : <AddToCartButton product={product} />}</div></div></article>;
} export default ProductCard;

export function ProductCardSkeleton({ auction = false, delay = 0 }: { auction?: boolean; delay?: number }) {
 return <article className="nx-listing-card" data-auction={auction} aria-hidden="true">
  <div className="nx-listing-card__media"><Skeleton className="nx-listing-card__badge" width={auction ? 100 : 54} height={18} delay={delay} /><Skeleton aspectRatio={1.25} delay={delay} /></div>
  <div className="nx-listing-card__body">
   <Skeleton shape="line" width="44%" height={14} delay={delay + .04} />
   <div className="nx-listing-card__title nx-listing-card__skeleton-title"><Skeleton shape="line" width="90%" height={14} delay={delay + .08} /><Skeleton shape="line" width="65%" height={14} delay={delay + .1} /></div>
   <Skeleton className="nx-listing-card__price" shape="line" width={120} height={30} delay={delay + .14} />
   {auction && <Skeleton className="nx-listing-card__end" shape="line" width="72%" height={14} />}
   <div className="nx-listing-card__action"><Skeleton height={42} delay={delay + .22} /></div>
  </div>
 </article>;
}
