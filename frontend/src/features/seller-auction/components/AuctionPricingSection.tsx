import AuctionScheduleSection from './AuctionScheduleSection';
import type { CreateAuctionState } from '../hooks/useCreateAuction';
import AuctionSection from './AuctionSection';
export default function AuctionPricingSection({ hub }: { hub: CreateAuctionState }) {
  const error = hub.fieldErrors.startingPrice;
  return <AuctionSection number={3} title="Thiết lập phiên" caption="Chọn giá khởi điểm và thời gian đấu giá.">
    <label className="sca-field"><span>Giá khởi điểm <em>*</em></span><div className="sca-money" data-invalid={!!error}><input id="sca-price" type="number" min="0.01" step="0.01" required placeholder="VD: 100000" value={hub.draft.startingPrice} onChange={event => hub.update('startingPrice', event.target.value)} aria-label="Giá khởi điểm" aria-invalid={!!error} aria-describedby={error ? 'sca-price-error' : 'sca-price-hint'} /><b>đ</b></div></label>
    {error && <p className="sca-field-error" id="sca-price-error" role="alert">{error}</p>}
    <p className="sca-muted" id="sca-price-hint">Giá bắt đầu đấu, độc lập với giá bán của phân loại.</p>
    <div className="sca-settings-schedule"><AuctionScheduleSection hub={hub} embedded /></div>
  </AuctionSection>;
}
