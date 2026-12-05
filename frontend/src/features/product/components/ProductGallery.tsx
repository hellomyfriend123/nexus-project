import { useEffect, useId, useRef, useState } from 'react';
import type { CatalogProductDetail } from '../../../services/api/catalog';
import type { useProductDetail } from '../hooks/useProductDetail';
import { CatalogImage } from './CatalogProductCard';

type Props = { product: CatalogProductDetail; detail: ReturnType<typeof useProductDetail> };

export default function ProductGallery({ product, detail }: Props) {
 const { imageRef, images, image, setImage } = detail;
 const railId = useId();
 const railRef = useRef<HTMLDivElement>(null);
 const [scroll, setScroll] = useState({ before: false, after: false });
 const horizontal = () => window.matchMedia('(max-width: 1023px)').matches;
 const behavior = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' as const : 'smooth' as const;
 function keepSelectedVisible() {
  const rail = railRef.current;
  const selected = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (!rail || !selected) return;
  const bounds = rail.getBoundingClientRect();
  const item = selected.getBoundingClientRect();
  const start = horizontal() ? item.left - bounds.left : item.top - bounds.top;
  const end = horizontal() ? item.right - bounds.right : item.bottom - bounds.bottom;
  const distance = start < 4 ? start - 4 : end > -4 ? end + 4 : 0;
  if (distance) rail.scrollBy({ [horizontal() ? 'left' : 'top']: distance, behavior: 'auto' });
 }
 useEffect(() => {
  const rail = railRef.current;
  if (!rail) return;
  function measure() {
   if (!rail) return;
   const position = horizontal() ? rail.scrollLeft : rail.scrollTop;
   const limit = horizontal() ? rail.scrollWidth - rail.clientWidth : rail.scrollHeight - rail.clientHeight;
   const next = { before: position > 1, after: position < limit - 1 };
   setScroll(previous => previous.before === next.before && previous.after === next.after ? previous : next);
  }
  function resize() { keepSelectedVisible(); measure(); }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(rail);
  rail.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('resize', resize);
  resize();
  return () => { observer?.disconnect(); rail.removeEventListener('scroll', measure); window.removeEventListener('resize', resize); };
 }, [images]);
 useEffect(() => { keepSelectedVisible(); }, [image, images]);
 function scrollThumbnails(direction: number) {
  const rail = railRef.current;
  if (!rail) return;
  const distance = Math.max(74, (horizontal() ? rail.clientWidth : rail.clientHeight) * .75) * direction;
  rail.scrollBy({ [horizontal() ? 'left' : 'top']: distance, behavior: behavior() });
 }
 const overflowing = scroll.before || scroll.after;
 return <section className="nx-gallery" aria-label="Ảnh sản phẩm">
  <div className="nx-gallery-media" data-has-thumbnails={images.length > 1}>
   <div className="nx-gallery-main">
    <div className="nx-gallery-frame" ref={imageRef}><CatalogImage url={images[image] ?? null} name={product.name} /></div>
   </div>
   {images.length > 1 && <div className="nx-gallery-rail" data-overflow={overflowing}>
    {overflowing && <button type="button" className="nx-gallery-scroll" aria-label="Cuộn ảnh thu nhỏ về trước" aria-controls={railId} disabled={!scroll.before} onClick={() => scrollThumbnails(-1)}><i className="bi bi-chevron-up" aria-hidden="true" /></button>}
    <div className="nx-thumbnails" id={railId} ref={railRef} role="group" aria-label="Chọn ảnh sản phẩm">{images.map((url, index) =>
     <button type="button" key={url + index} className={image === index ? 'is-active' : ''} onClick={() => setImage(index)} aria-label={'Xem ảnh ' + (index + 1)} aria-pressed={image === index}>
      <CatalogImage url={url} name={product.name} />
     </button>
    )}</div>
    {overflowing && <button type="button" className="nx-gallery-scroll" aria-label="Cuộn ảnh thu nhỏ về sau" aria-controls={railId} disabled={!scroll.after} onClick={() => scrollThumbnails(1)}><i className="bi bi-chevron-down" aria-hidden="true" /></button>}
   </div>}
  </div>
 </section>;
}
