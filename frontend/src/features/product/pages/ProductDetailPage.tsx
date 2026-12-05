import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import ProductGallery from '../components/ProductGallery';
import ProductPurchase from '../components/ProductPurchase';
import ProductReviews from '../components/ProductReviews';
import ProductBidHistory from '../components/ProductBidHistory';
import SimilarProducts from '../components/SimilarProducts';
import RichTextContent from '../../../shared/components/RichText/RichTextContent';
import { useProductDetailResource } from '../hooks/useProductDetailResource';
import { useProductDetail } from '../hooks/useProductDetail';
import { Link } from 'react-router-dom';
import type { CatalogProductDetail, Auction } from '../../../services/api/catalog';
import '../styles/product-detail-animation.css';
import '../styles/product-purchase-panel.css';
import ProductDetailSkeleton from '../components/ProductDetailSkeleton';
import { LoadingRegion } from '../../../shared/components/Loading';
function ProductDetailPage() {
 const { product, auction, auctionRequired, error, loading, setRetry } = useProductDetailResource();
 const usableProduct = product && (!auctionRequired || auction) ? product : null;
 const state = error && !usableProduct ? 'error' : loading ? 'initial-loading' : usableProduct ? 'ready' : 'empty';
 return <LoadingRegion className="nx-product-detail-loading" label="Đang tải thông tin sản phẩm" state={state} skeleton={<ProductDetailSkeleton auction={auctionRequired} />} retry={error ? () => setRetry(value => value + 1) : undefined}>
  {usableProduct ? <>{error && <p role="status" className="nx-container nx-empty">Không thể cập nhật dữ liệu sản phẩm: {error} <button type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>}<ProductDetail key={usableProduct.id + (auction?.id || '')} product={usableProduct} initialAuction={auction} /></> : error ? <main className="nx-container nx-empty" role="alert"><h1>Không thể tải sản phẩm</h1><p>{error}</p><Link to="/categories">Khám phá sản phẩm →</Link></main> : <main className="nx-container nx-empty" role="alert"><h1>Không thể tải sản phẩm</h1><Link to="/categories">Khám phá sản phẩm →</Link></main>}
 </LoadingRegion>;
}
export function ProductDetail({ product, initialAuction = null }: { product: CatalogProductDetail; initialAuction?: Auction | null }) {
 const detail = useProductDetail(product, initialAuction);
 const offerRef = useRef<HTMLDivElement>(null);
 useEffect(() => {
  if (initialAuction) return;
  const offer = offerRef.current;
  const page = offer?.closest<HTMLElement>('.nx-detail-page');
  if (!offer || !page) return;
  const header = document.querySelector<HTMLElement>('.nexus-header');
  const actions = offer.querySelector<HTMLElement>('[data-purchase-actions]');
  function measure() {
    if (!offer || !page) return;
    const top = (header?.getBoundingClientRect().height ?? 0) + 16;
    offer.style.setProperty('--nx-purchase-sticky-top', top + 'px');
    offer.dataset.purchaseSticky = String(offer.getBoundingClientRect().height + top + 16 <= window.innerHeight);
    page.style.setProperty('--nx-purchase-bar-height', (actions?.getBoundingClientRect().height ?? 120) + 'px');
  }
  measure();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  observer?.observe(offer);
  if (header) observer?.observe(header);
  if (actions) observer?.observe(actions);
  window.addEventListener('resize', measure);
  return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
 }, [initialAuction]);
 const auction = detail.auction;
 const auctionStatus = auction ? auction.status === 'CANCELLED' ? 'Đã hủy'
  : auction.status === 'ENDED' || detail.remaining <= 0 ? 'Đã kết thúc'
  : detail.active ? 'Đang diễn ra'
  : auction.status === 'SCHEDULED' ? 'Sắp diễn ra' : 'Chưa mở đấu giá' : '';
 const tabsId = useId();
 const [selectedTab, setSelectedTab] = useState('description');
 const tabs = [
  { key: 'description', label: 'Mô tả' },
  { key: 'reviews', label: 'Đánh giá' },
  ...(initialAuction ? [{ key: 'history', label: 'Lịch sử đấu giá' }] : []),
 ];
 const activeTab = tabs.some(tab => tab.key === selectedTab) ? selectedTab : 'description';

 function moveTabFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  const { key } = event;
  let nextIndex: number;
  if (key === 'Home') nextIndex = 0;
  else if (key === 'End') nextIndex = tabs.length - 1;
  else if (key === 'ArrowRight' || key === 'ArrowDown') nextIndex = (index + 1) % tabs.length;
  else if (key === 'ArrowLeft' || key === 'ArrowUp') nextIndex = (index + tabs.length - 1) % tabs.length;
  else return;

  event.preventDefault();
  const nextTab = tabs[nextIndex].key;
  setSelectedTab(nextTab);
  document.getElementById(`${tabsId}-tab-${nextTab}`)?.focus();
 }
 return (
  <main ref={detail.stageRef} className={'nx-container nx-detail-page u051-detail' + (!initialAuction ? ' nx-detail-page--direct' : '')}>
   <div className="nx-detail-grid">
    <ProductGallery product={product} detail={detail} />
    <div className="nx-detail-offer" ref={offerRef}>
     <header className="nx-product-summary">
      <div className="nx-product-mode"><span className="nx-product-mode__badge">{auction ? 'Đấu giá' : 'Mua trực tiếp'}</span>{auction && <span className="nx-product-mode__status" data-active={detail.active} role="status">{auctionStatus}</span>}</div>
      {product.categoryName && <span className="nx-eyebrow">{product.categoryName}</span>}
      <div className="nx-product-heading">
       <h1>{product.name}</h1>
       <div className="nx-product-heading__actions">
        <button type="button" onClick={detail.share} aria-label="Chia sẻ sản phẩm">
         <i className="bi bi-share" aria-hidden="true" /><span>Chia sẻ</span>
        </button>
       </div>
      </div>
     </header>
     <ProductPurchase product={product} detail={detail} />
    </div>
   </div>

   <div className="nx-product-information">
    <div className="nx-product-information__nav" role="tablist" aria-label="Thông tin sản phẩm">
     {tabs.map((tab, index) => (
      <button key={tab.key} type="button" role="tab" id={`${tabsId}-tab-${tab.key}`}
       aria-selected={activeTab === tab.key} aria-controls={`${tabsId}-panel-${tab.key}`}
       tabIndex={activeTab === tab.key ? 0 : -1}
       onClick={() => setSelectedTab(tab.key)} onKeyDown={event => moveTabFocus(event, index)}>
       {tab.label}
      </button>
     ))}
    </div>
    <div className="nx-product-information__panels">
     {tabs.map(tab => (
      <div key={tab.key} role="tabpanel" id={`${tabsId}-panel-${tab.key}`}
       aria-labelledby={`${tabsId}-tab-${tab.key}`} hidden={activeTab !== tab.key} tabIndex={0}>
       {tab.key === 'description' && (
        <section className="nx-panel nx-description">
         <RichTextContent className="nx-description-content" value={product.description} fallback="Chưa có mô tả" />
        </section>
       )}
       {tab.key === 'reviews' && <ProductReviews productId={product.id} detail={detail} />}
       {tab.key === 'history' && <ProductBidHistory detail={detail} />}
      </div>
     ))}
    </div>
   </div>
   {!initialAuction && product.categoryId && (
    <SimilarProducts categoryId={product.categoryId} currentProductId={product.id} />
   )}
  </main>
 );
}
export default ProductDetailPage;
