import { ListingRowAttributes } from './ListingOptions';
import type { ListingVariant } from '../types/createListing';
import type { CreateListingState } from '../hooks/useCreateListing';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });
const validMoney = (raw: string) => /^\d+(\.\d{1,2})?$/.test(raw.trim()) && Number.isFinite(Number(raw)) && Number.isSafeInteger(Math.round(Number(raw) * 100));

export default function ListingPricing({ hub, onDeleteVariant, highlightedSkuId = hub.selectedSkuId }: { hub: CreateListingState; highlightedSkuId?: string; onDeleteVariant?: (row: ListingVariant) => void }) {
  const { priceRange } = hub;
  const rangeLabel = priceRange.valid ? priceRange.min === priceRange.max
    ? money.format(priceRange.min) : money.format(priceRange.min) + ' – ' + money.format(priceRange.max) : '';
  return <div className="nx-listing-stack">
    <div className="nx-listing-price-range-panel">
      <div className="nx-listing-price-range-fields">
        <div>
          <label htmlFor="listing-price" className="nx-listing-label">Giá cơ bản (đ) <em>*</em></label>
          <div className="nx-listing-price">
            <input id="listing-price" type="number" min="0.01" step="0.01" required placeholder="VD: 250000" aria-describedby="listing-price-help" value={hub.draft.price || ''} onChange={event => hub.updateDraft('price', Number(event.target.value))} />
            <span>đ</span>
          </div>
        </div>
        <div>
          <label htmlFor="listing-highest-price" className="nx-listing-label">Giá cao nhất (đ) <span className="nx-listing-optional">Không bắt buộc</span></label>
          <div className="nx-listing-price" data-invalid={!!priceRange.error}>
            <input id="listing-highest-price" type="number" min={hub.draft.price > 0 ? hub.draft.price : 0.01} step="0.01" placeholder="Để trống nếu đồng giá" value={hub.highestPrice} aria-invalid={!!priceRange.error} aria-describedby="listing-price-help listing-price-range-summary" onChange={event => hub.setHighestPrice(event.target.value)} />
            <span>đ</span>
          </div>
        </div>
      </div>
      <p className="nx-listing-field-hint" id="listing-price-help">{hub.editing && <>Giá cao nhất được khởi tạo từ giá các SKU hiện có. </>}Bỏ trống giá cao nhất để bán đồng giá. Khi nhập, giá bán SKU phải nằm trong khoảng giá cơ bản đến giá cao nhất.</p>
      <p className={'nx-listing-price-range-summary' + (priceRange.error ? ' nx-listing-sku-error' : '')} id="listing-price-range-summary">
        {priceRange.error || (priceRange.valid ? <>Khoảng giá áp dụng cho SKU: <strong>{rangeLabel}</strong></> : 'Nhập giá cơ bản để thiết lập khoảng giá.')}
      </p>
    </div>
    <div className="nx-listing-sku-panel" role="group" aria-labelledby="listing-sku-title">
      <header className="nx-listing-sku-heading">
        <h3 id="listing-sku-title">Phân loại chi tiết SKU &amp; tồn kho</h3>
        <p>Khai báo màu, kích thước, giá vốn, giá bán và tồn kho. Mã SKU được cấp tự động.</p>
      </header>
      <div className="nx-listing-variants">
        {hub.variants.map((row, index) => {
          const rawCost = row.costPrice.trim();
          const rawPrice = row.price.trim();
          const sellPrice = rawPrice ? Number(rawPrice) : hub.draft.price;
          const costPrice = rawCost ? Number(rawCost) : null;
          const priceInvalid = rawPrice !== '' && (!validMoney(rawPrice) || sellPrice <= 0);
          const outsideRange = !priceInvalid && priceRange.valid && (sellPrice < priceRange.min || sellPrice > priceRange.max);
          const costInvalid = rawCost !== '' && (!validMoney(rawCost) || Number(rawCost) < 0);
          const hasSellPrice = !priceInvalid && validMoney(String(sellPrice)) && sellPrice > 0;
          const profit = costPrice !== null && !costInvalid && hasSellPrice ? Math.round((sellPrice - costPrice) * 100) / 100 : null;
          const atLoss = profit !== null && profit < 0;
          const quantityInvalid = !row.skuId && row.quantity.trim() !== '' && (!Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < 0 || Number(row.quantity) > 2147483647);
          const summaryId = 'variant-summary-' + row.id;
          return <div key={row.id} className="nx-listing-sku-card" id={row.skuId ? 'listing-sku-' + row.skuId : undefined} data-highlighted={!!row.skuId && row.skuId === highlightedSkuId} role="group" aria-label={'Phân loại ' + (index + 1)}>
            <div className="nx-listing-sku-code">{row.skuId && onDeleteVariant && <button type="button" className="nx-listing-btn nx-seller-danger" disabled={hub.submitting} onClick={() => onDeleteVariant(row)}>Xóa phân loại</button>}{row.skuCode && <span>{row.skuCode}</span>}{row.skuId && row.skuId === highlightedSkuId && <strong>Phân loại đã chọn</strong>}</div>
            <ListingRowAttributes hub={hub} row={row} />
            <div className="nx-listing-sku-fields">
              <div>
                <label className="nx-listing-label" htmlFor={'variant-name-' + row.id}>Tên phân loại <em>*</em></label>
                <div className="nx-listing-input-wrap"><input id={'variant-name-' + row.id} placeholder="VD: Đen - Size L" required readOnly={!!row.attributes?.length} value={row.name} maxLength={200} onChange={event => hub.updateVariant(row.id, 'name', event.target.value)} /></div>
              </div>
              <div>
                <label className="nx-listing-label nx-listing-sku-cost-label" htmlFor={'variant-cost-' + row.id}>Giá vốn (đ) <em>*</em></label>
                <div className="nx-listing-input-wrap" data-invalid={costInvalid || atLoss}><input id={'variant-cost-' + row.id} type="number" required min="0" max={hasSellPrice ? sellPrice : undefined} step="0.01" placeholder="Giá vốn nhập" value={row.costPrice} aria-invalid={costInvalid || atLoss} aria-describedby={summaryId} onChange={event => hub.updateVariant(row.id, 'costPrice', event.target.value)} /></div>
              </div>
              <div>
                <label className="nx-listing-label nx-listing-sku-price-label" htmlFor={'variant-price-' + row.id}>Giá bán SKU (đ)</label>
                <div className="nx-listing-input-wrap" data-invalid={priceInvalid || atLoss || outsideRange}><input id={'variant-price-' + row.id} type="number" min={Math.max(priceRange.valid ? priceRange.min : 0.01, costPrice !== null && !costInvalid ? costPrice : 0.01)} max={priceRange.valid ? priceRange.max : undefined} step="0.01" placeholder="Theo giá cơ bản" value={row.price} aria-invalid={priceInvalid || atLoss || outsideRange} aria-describedby={summaryId} onChange={event => hub.updateVariant(row.id, 'price', event.target.value)} /></div>
              </div>
              <div>
                <label className="nx-listing-label" htmlFor={'variant-quantity-' + row.id}>{row.skuId ? 'Tồn khả dụng' : 'Tồn kho ban đầu'}{!row.skuId && <em>*</em>}</label>
                <div className="nx-listing-sku-quantity">
                  <div className="nx-listing-input-wrap" data-invalid={quantityInvalid}><input id={'variant-quantity-' + row.id} type="number" readOnly={!!row.skuId} required min="0" max="2147483647" step="1" placeholder="VD: 10" value={row.quantity} aria-invalid={quantityInvalid} aria-describedby={summaryId} onChange={event => hub.updateVariant(row.id, 'quantity', event.target.value)} /></div>
                  {!row.skuId && hub.variants.length > 1 && <button type="button" className="nx-listing-variant-remove" aria-label={'Xóa phân loại ' + (index + 1)} title={'Xóa phân loại ' + (index + 1)} onClick={() => hub.removeVariant(row.id)}>×</button>}
                </div>
              </div>
            </div>
            <div className="nx-listing-sku-summary" id={summaryId}>
              <span className={priceInvalid || outsideRange ? 'nx-listing-sku-error' : ''}>{priceInvalid ? 'Giá bán phải lớn hơn 0, tối đa 2 chữ số thập phân.' : outsideRange ? 'Giá bán SKU phải nằm trong khoảng ' + rangeLabel + '.' : <>Giá bán áp dụng: <strong>{hasSellPrice ? money.format(sellPrice) : 'Chưa nhập giá'}</strong></>}</span>
              {costInvalid ? <span className="nx-listing-sku-error">Giá vốn phải từ 0, tối đa 2 chữ số thập phân.</span> : profit !== null ? <span className={atLoss ? 'nx-listing-sku-error' : 'nx-listing-sku-profit'}>{atLoss ? 'Không được bán lỗ: ' : 'Lãi gộp dự kiến: +'}{money.format(profit)} / SP</span> : <span>Nhập giá vốn để xem lãi gộp.</span>}
              {quantityInvalid && <span className="nx-listing-sku-error">Tồn kho phải là số nguyên từ 0 đến 2.147.483.647.</span>}
            </div>
          </div>;
        })}
      </div>
      <button type="button" className="nx-listing-btn nx-listing-sku-add" onClick={hub.addVariant}>+ Thêm phân loại / biến thể SKU</button>
      <p className="nx-listing-field-hint">{hub.editing && <>Tồn kho hiện có được cập nhật qua “Điều chỉnh tồn kho”. </>}Nhập tên cho từng phân loại; bỏ trống giá bán SKU để dùng giá cơ bản. Lãi gộp chưa trừ phí và chi phí khác.</p>
    </div>
  </div>;
}
