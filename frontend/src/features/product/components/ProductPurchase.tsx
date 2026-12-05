import { useRef } from 'react';
import { supportsAttributes } from '../../../shared/components/VariantSelector/VariantSelector';
import SkuPicker from '../../../shared/components/SkuPicker/SkuPicker';
import type { CatalogProductDetail } from '../../../services/api/catalog';
import type { useProductDetail } from '../hooks/useProductDetail';
import { formatPrice } from '../services/productService';
import QuantityStepper from '../../../shared/components/QuantityStepper/QuantityStepper';
import AddToCartButton from './AddToCartButton';
import Modal from '../../../shared/components/Modal/Modal';
import Thumbnail from '../../../shared/components/Thumbnail/Thumbnail';

type Props = { product: CatalogProductDetail; detail: ReturnType<typeof useProductDetail> };

export default function ProductPurchase({ product, detail }: Props) {
 const { skus, selectedSku, selectedSkuId, selectSku, skuLoading, skuError, retrySkus } = detail;
 const { auction, active, remaining, bid, setBid, quantity, setQuantity, pending, bidRefreshFailed, submitBid, addToCart, notice } = detail;
 const variants = skus.map((sku, index) => ({ ...sku, name: sku.attributes?.length ? sku.attributes.map(a => a.value).join(' · ') : sku.name?.trim() && sku.name.trim() !== sku.skuCode ? sku.name.trim() : 'Phân loại ' + (index + 1), code: sku.skuCode, price: sku.price ?? product.basePrice, available: sku.sellingEnabled === false ? 0 : sku.availableQuantity }));
 const structured = supportsAttributes(variants);
 const displayPrice = selectedSku?.price ?? product.basePrice;
 const needsSelection = !skuLoading && !skuError && skus.length > 0 && !selectedSku;
 const unavailable = product.status !== 'ACTIVE' || product.sellingEnabled === false;
 const blocked = selectedSku?.sellingEnabled === false || skuLoading || !!skuError || needsSelection || selectedSku?.availableQuantity === 0;
 const choicesRef = useRef<HTMLDivElement>(null);
 const selectionText = selectedSku ? selectedSku.attributes?.length ? selectedSku.attributes.map(a => a.value).join(' · ') : variants.find(row => row.id === selectedSku.id)?.name || 'Phân loại đã chọn' : needsSelection ? structured ? 'Chọn ' + variants[0].attributes!.map(a => a.optionName.toLocaleLowerCase('vi-VN')).join(' và ') : 'Chọn phân loại để thêm vào giỏ' : '';
 const { requestBidConfirmation, closeBidConfirmation, bidConfirmation, confirmationError } = detail;
 return <section className="nx-purchase" aria-label={auction ? 'Đặt giá thầu' : 'Mua sản phẩm'}>
    <div className="nx-detail-price">
      <div className="nx-detail-price__current">
        <small>{auction ? 'Giá cao nhất hiện tại' : needsSelection ? 'Giá từ' : 'Giá bán'}</small>
        <strong>{formatPrice(auction?.currentPrice ?? selectedSku?.price ?? product.basePrice)}</strong>
        {!auction && <span className="nx-purchase-stock" data-unavailable={unavailable || skuLoading || !!skuError || needsSelection || selectedSku?.availableQuantity === 0}>{unavailable ? product.sellingEnabled === false ? 'Sản phẩm đang tạm ngừng bán' : 'Sản phẩm chưa mở bán' : skuLoading ? 'Đang kiểm tra tình trạng sản phẩm…' : skuError ? 'Chưa xác nhận được tình trạng sản phẩm' : selectedSku?.sellingEnabled === false ? 'Phân loại đang tạm ngừng bán' : selectedSku ? selectedSku.availableQuantity > 0 ? 'Còn hàng' : 'Phân loại đã hết hàng' : needsSelection ? 'Chọn phân loại để xem giá và tình trạng hàng' : 'Sẵn sàng đặt hàng'}</span>}
        {auction && <small>Phí giao hàng được xác nhận khi đặt đơn</small>}
      </div>
      {auction && <div className="nx-detail-price__starting"><small>Giá khởi điểm</small><b>{formatPrice(auction.startingPrice)}</b></div>}
    </div>
    {auction && (
      <div className="nx-auction-clock">
        {auction.skuName && <p>Phân loại: {auction.skuName} · 1 sản phẩm</p>}
        <strong>{active ? '● PHIÊN ĐẤU ĐANG DIỄN RA' : auction.status}</strong>
        <span>{auction.acceptedBidCount ?? 'N/A'} lượt đấu được chấp nhận</span>
        <p>THỜI GIAN CÒN LẠI</p>
        <b>{Math.floor(remaining / 3600000)} <small>giờ</small> : {Math.floor(remaining / 60000) % 60} <small>phút</small> : {Math.floor(remaining / 1000) % 60} <small>giây</small></b>
      </div>
    )}
    {auction ? (
      <div className="nx-auction-bid-controls">
        <label className="nx-bid-label" htmlFor="bid-price">Giá thầu của bạn</label>
        <input className="nx-bid-input" id="bid-price" type="number" min={auction.currentPrice} value={bid} onChange={event => setBid(Number(event.target.value))} />
        <div className="nx-bid-increments">
          {[10000, 50000, 100000].map(value => (
            <button type="button" key={value} onClick={() => setBid(Math.max(bid, auction.currentPrice) + value)}>+{formatPrice(value)}</button>
          ))}
        </div>
        <button type="button" className="nx-button nx-button-primary nx-purchase-button" disabled={pending || !active || bidRefreshFailed} onClick={requestBidConfirmation}>
          {pending ? 'Đang gửi…' : 'Đặt giá thầu'}
        </button>
      </div>
    ) : (
      <div className="nx-direct-purchase">
        <div className="nx-purchase-options" ref={choicesRef} tabIndex={-1}>
          {skuLoading ? <p role="status" className="nx-purchase-help">Đang tải phân loại…</p> : skuError ? <div role="alert" className="nx-purchase-load-error"><p>{skuError}</p><button type="button" className="nx-button nx-button-light" onClick={retrySkus}>Thử lại</button></div> : skus.length > 0 && <>
            <SkuPicker variants={variants} value={selectedSkuId} onChange={selectSku} showInventoryDetails={false} availabilityLabel={unavailable ? product.sellingEnabled === false ? 'Tạm ngừng bán' : 'Chưa mở bán' : undefined} />
            {(selectedSku || !structured) && <p className="nx-purchase-selection" role="status">{selectedSku && <span>Đã chọn: </span>}{selectionText}</p>}
          </>}
        </div>
        <div className="nx-purchase-actions-slot">
          <div className="nx-purchase-actions" data-purchase-actions>
            <div className="nx-purchase-mobile-summary"><strong>{needsSelection && <small>Từ </small>}{formatPrice(displayPrice)}</strong>{needsSelection ? <button type="button" onClick={() => { choicesRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); choicesRef.current?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)')?.focus({ preventScroll: true }); }}>{selectionText}</button> : <span>{unavailable ? 'Tạm ngừng bán' : selectedSku?.availableQuantity === 0 ? 'Hết hàng' : selectionText || 'Mua sản phẩm'}</span>}</div>
            <div className="nx-purchase-action-row">
              <fieldset className="nx-purchase-quantity" disabled={blocked || unavailable}>
                <legend>Số lượng</legend>
                <QuantityStepper max={Math.max(1, selectedSku?.availableQuantity ?? Number.MAX_SAFE_INTEGER)} value={quantity} label={product.name} onChange={setQuantity} />
              </fieldset>
              <AddToCartButton label="Thêm vào giỏ" onSkuChanged={retrySkus} sku={selectedSku} skuSelectionResolved={!skuLoading && !skuError} disabled={blocked} product={product} quantity={quantity} onAdded={addToCart} className="nx-button nx-button-primary nx-purchase-button" />
            </div>
          </div>
        </div>
        <p className="nx-purchase-help">Phí giao hàng được xác nhận khi đặt đơn.</p>
      </div>
    )}
    <div className={auction ? undefined : "nx-purchase-feedback"} role="status" aria-live="polite">{notice && <p className="nx-notice">{notice}</p>}</div>
    {auction && <Modal open={bidConfirmation !== null} onClose={closeBidConfirmation} title="Xác nhận đặt giá" busy={pending} className="nx-bid-confirm" footer={<><button type="button" className="nx-button nx-button-light" disabled={pending} onClick={closeBidConfirmation}>Quay lại</button><button type="button" className="nx-button nx-button-primary" disabled={pending || !active || bidRefreshFailed || !bidConfirmation || bidConfirmation.amount <= bidConfirmation.currentPrice} onClick={() => void submitBid()}>{pending ? 'Đang xác nhận…' : 'Xác nhận đặt giá'}</button></>}>
      {bidConfirmation && <><div className="nx-bid-confirm__product"><Thumbnail src={product.primaryImageUrl ?? product.images[0]} alt={product.name} /><strong>{product.name}</strong></div><dl className="nx-bid-confirm__prices"><div><dt>Giá cao nhất hiện tại</dt><dd>{formatPrice(bidConfirmation.currentPrice)}</dd></div><div><dt>Giá thầu của bạn</dt><dd>{formatPrice(bidConfirmation.amount)}</dd></div></dl><p className="nx-bid-confirm__hint">Kiểm tra số tiền trước khi xác nhận. Giá thầu sẽ được gửi đến phiên đấu giá này.</p>{confirmationError && <p className="nx-bid-confirm__error" role="alert">{confirmationError}</p>}</>}
    </Modal>}
   </section>;
}

