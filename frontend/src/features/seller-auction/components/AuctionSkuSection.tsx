import SkuPicker from '../../../shared/components/SkuPicker/SkuPicker';
import { supportsAttributes } from '../../../shared/components/VariantSelector/VariantSelector';
import type { CreateAuctionState } from '../hooks/useCreateAuction';
import AuctionSection from './AuctionSection';

export default function AuctionSkuSection({ hub }: { hub: CreateAuctionState }) {
  const variants = hub.product?.variants ?? [];
  const error = hub.fieldErrors.skuId;
  return <AuctionSection number={2} title="Phân loại" caption="Mỗi phiên đấu giá 1 sản phẩm.">
    {!hub.product ? <p className="sca-muted">Chọn sản phẩm để xem các phân loại.</p> : !variants.length ? <p className="sca-muted">Sản phẩm chưa có phân loại. Vui lòng cập nhật trong kho.</p> : <SkuPicker id="sca-sku" label="Chọn phân loại" priceLabel="Giá tham khảo" variants={variants} value={hub.draft.skuId} onChange={id => hub.update('skuId', id)} invalid={!!error} describedBy={error ? 'sca-sku-error' : undefined} />}
    {error && <p className="sca-field-error" id="sca-sku-error" role="alert">{error}</p>}
    {hub.selectedSku && supportsAttributes(variants) && <p className="sca-muted">Giá bán tham khảo: <strong>{hub.selectedSku.price.toLocaleString('vi-VN')} đ</strong></p>}
    {hub.product && <p className="sca-reservation-note">Giữ 1 sản phẩm khi tạo phiên. Hoàn tồn khi hủy hoặc không có người thắng.</p>}
  </AuctionSection>;
}
