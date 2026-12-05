import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CreateAuctionState } from '../hooks/useCreateAuction';
import AuctionSection from './AuctionSection';
import AsyncImage from '../../../shared/components/AsyncImage/AsyncImage';
import { Skeleton } from '../../../shared/components/Loading';

const normalize = (text: string) => text.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();

export default function AuctionProductSection({ hub }: { hub: CreateAuctionState }) {
  const [query, setQuery] = useState('');
  const [changing, setChanging] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const choosing = !hub.product || changing;
  const keyword = normalize(query);
  const matches = hub.products.filter(product => normalize(product.name + ' ' + product.sku).includes(keyword));
  useEffect(() => { if (changing) search.current?.focus(); }, [changing]);
  const error = hub.fieldErrors.productId;
  return <AuctionSection number={1} title="Sản phẩm" caption="Chọn sản phẩm đang bán trong kho của bạn.">
    {hub.loading && <div className="u079 u079-stack" role="status" aria-label="Đang tải sản phẩm"><Skeleton shape="line" width="45%" height={16} /><Skeleton height={76} radius={8} /></div>}
    {hub.loadError && <div role="alert" className="nx-seller-alert"><p>{hub.loadError}</p><button type="button" onClick={hub.retry}>Thử lại</button></div>}
    {!hub.loading && !hub.loadError && !hub.products.length && <p>Chưa có sản phẩm phù hợp. <Link to="/seller/products/new">Thêm sản phẩm</Link></p>}
    {hub.product && <div className="sca-selected-product"><AsyncImage className="sca-product-image" src={hub.product.image} alt={hub.product.name} aspectRatio={1} objectFit="contain" loading="eager" /><div><h3>{hub.product.name}</h3><p>{hub.product.category}</p><Link to={'/products/' + encodeURIComponent(hub.product.id)} target="_blank" rel="noreferrer">Xem sản phẩm</Link></div><button type="button" className="sca-text-action" onClick={() => { setQuery(''); setChanging(value => !value); }}>{changing ? 'Giữ lựa chọn' : 'Thay đổi'}</button></div>}
    {choosing && !hub.loading && !hub.loadError && hub.products.length > 0 && <div className="sca-picker">
      <label className="sca-field"><span>Tìm sản phẩm <em>*</em></span><input ref={search} id="sca-product" type="search" autoComplete="off" placeholder="Tên sản phẩm hoặc mã SKU" value={query} onChange={event => setQuery(event.target.value)} aria-invalid={!!error} aria-describedby={error ? 'sca-product-error' : undefined} /></label>
      <ul className="sca-product-options" aria-label="Sản phẩm trong kho">
        {matches.map(product => <li key={product.id}><button type="button" className="sca-product-option" aria-pressed={hub.draft.productId === product.id} onClick={() => { hub.selectProduct(product.id); setChanging(false); requestAnimationFrame(() => { const group = document.getElementById('sca-sku'); (group?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)') ?? group)?.focus(); }); }}><AsyncImage className="sca-option-image" src={product.image} alt="" aspectRatio={1} /><span><strong>{product.name}</strong><small>{product.variants.length} phân loại · {product.category}</small></span></button></li>)}
      </ul>
      {!matches.length && <p className="sca-muted" role="status">Không tìm thấy sản phẩm phù hợp.</p>}
    </div>}
    {error && <p className="sca-field-error" id="sca-product-error" role="alert">{error}</p>}
  </AuctionSection>;
}
