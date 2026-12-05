import { useState } from 'react';
import Modal from '../../../shared/components/Modal/Modal';
import AuctionProductSection from '../components/AuctionProductSection';
import AuctionPricingSection from '../components/AuctionPricingSection';
import AuctionSkuSection from './AuctionSkuSection';
import AuctionFeedback from '../components/AuctionFeedback';
import { useCreateAuction } from '../hooks/useCreateAuction';
import type { Auction } from '../../../services/api/seller';
import '../styles/create-auction.css';

export interface CreateAuctionDialogProps {
  open: boolean;
  onClose: () => void;
  /** Preselected product when opened from an inventory row. */
  productId?: string | null;
  skuId?: string | null;
  onCreated: (auction: Auction) => void;
}

export default function CreateAuctionDialog({ open, onClose, productId, skuId, onCreated }: CreateAuctionDialogProps) {
  const hub = useCreateAuction({ enabled: open, initialProductId: productId ?? null, initialSkuId: skuId ?? null, onSuccess: onCreated });
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const dirty = hub.dirty;

  // `uncertain` means the POST may have landed server-side: closing would hide that fact and
  // invite a duplicate auction, so the dialog stays open until the user acknowledges it.
  const risky = hub.busy || hub.uncertain;

  function requestClose() {
    if (risky) return;
    if (dirty && !confirmingDiscard) { setConfirmingDiscard(true); return; }
    setConfirmingDiscard(false);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      title="Tạo phiên đấu giá"
      size="lg"
      busy={risky}
      closeLabel="Đóng tạo phiên đấu giá"
      className="sca-dialog"
      footer={
        <>
          <div className="sca-footer-summary"><span>{hub.selectedSku ? hub.selectedSku.name + ' · 1 sản phẩm' : 'Chưa chọn phân loại'}</span><strong>{Number.isFinite(Number(hub.draft.startingPrice)) && Number(hub.draft.startingPrice) > 0 ? Number(hub.draft.startingPrice).toLocaleString('vi-VN') + ' đ' : 'Chưa nhập giá khởi điểm'}</strong></div>
          {confirmingDiscard && (
            <p className="sca-discard" role="alert">
              Bạn có thay đổi chưa lưu.{' '}
              <button type="button" className="sca-discard-confirm" onClick={() => { setConfirmingDiscard(false); onClose(); }}>
                Bỏ thay đổi
              </button>
              <button type="button" className="sca-discard-cancel" onClick={() => setConfirmingDiscard(false)}>
                Tiếp tục nhập
              </button>
            </p>
          )}
          <button type="button" className="nx-seller-secondary" disabled={risky} onClick={requestClose}>Hủy</button>
          <button
            type="submit"
            form="sca-form"
            className="nx-seller-primary"
            disabled={hub.uncertain || hub.busy || hub.loading || !!hub.loadError || !!hub.created}
          >
            {hub.busy ? 'Đang tạo phiên…' : hub.created ? 'Đã tạo phiên' : 'Tạo phiên đấu giá'}
          </button>
        </>
      }
    >
      <AuctionFeedback hub={hub} />
      <form id="sca-form" onSubmit={hub.submit} noValidate>
        <fieldset className="nx-seller-form-fields sca-workspace" disabled={hub.busy || !!hub.created || hub.uncertain}>
          <div className="sca-selection-column">
            <AuctionProductSection hub={hub} />
            <AuctionSkuSection key={hub.draft.productId} hub={hub} />
          </div>
          <AuctionPricingSection hub={hub} />
        </fieldset>
      </form>
    </Modal>
  );
}
