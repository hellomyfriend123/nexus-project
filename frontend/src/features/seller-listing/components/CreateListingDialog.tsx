import { sellerApi, messageOf } from '../../../services/api/seller';
import { invalidatePrivate, invalidatePublic, sessionCacheScope } from '../../../services/query';
import { notify } from '../../../shared/components/Toast';
import type { ListingVariant } from '../types/createListing';
import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../../shared/components/Modal/Modal';
import ListingSection from '../components/ListingSection';
import ListingBasicInfo from '../components/ListingBasicInfo';
import ListingMedia from '../components/ListingMedia';
import ListingPricing from '../components/ListingPricing';
import ListingDescriptionEditor from '../components/ListingDescriptionEditor';
import { PendingIndicator } from '../../../shared/components/Loading';
import { useCreateListing } from '../hooks/useCreateListing';
import '../styles/create-listing.css';

export interface CreateListingDialogProps {
  open: boolean;
  productId?: string;
  selectedSkuId?: string;
  deleteVariantOnOpen?: boolean;
  onVariantDeleted?: () => void;
  onClose: () => void;
  /** Called after the product, images, SKU and stock are all persisted. */
  onSaved: () => void;
}

/** Snapshot of every field the user can change, used to detect unsaved work. */
function draftFingerprint(hub: ReturnType<typeof useCreateListing>): string {
  return JSON.stringify({
    ...hub.draft,
    highestPrice: hub.highestPrice,
    variants: hub.variants,
    category: hub.category,
    media: hub.media.map(slot => ({ id: slot.id, cover: slot.cover })),
  });
}

export default function CreateListingDialog({ open, onClose, onSaved, productId, selectedSkuId, deleteVariantOnOpen = false, onVariantDeleted }: CreateListingDialogProps) {
  const hub = useCreateListing({ onSuccess: onSaved, productId, selectedSkuId });
  const initial = useRef<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const current = draftFingerprint(hub);
  const dirty = useMemo(() => initial.current !== null && initial.current !== current, [current]);
  if (initial.current === null && !hub.loading && !hub.loadError) initial.current = current;

  // A partially finished submit may already have created the product server-side; closing now
  // would drop the in-memory retry guard and a later attempt would create a second product.
  const [highlightedSkuId, setHighlightedSkuId] = useState(selectedSkuId);
  const [deletion, setDeletion] = useState<ListingVariant | 'product' | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const deleteLock = useRef(false);
  const initializedTarget = useRef(false);
  const lastVariant = hub.variants.filter(row => row.skuId).length <= 1;
  function requestDelete(target: ListingVariant | 'product') {
    setDeletion(target); setDeleteError(''); setDeletePhrase('');
    if (target !== 'product') setHighlightedSkuId(target.skuId);
    if (target !== 'product' && target.skuId) document.getElementById('listing-sku-' + target.skuId)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  useEffect(() => {
    if (!open || hub.loading || hub.loadError || initializedTarget.current || !selectedSkuId) return;
    initializedTarget.current = true;
    const frame = requestAnimationFrame(() => {
      document.getElementById('listing-sku-' + selectedSkuId)?.scrollIntoView({ block: 'center', behavior: 'instant' });
      const target = hub.variants.find(row => row.skuId === selectedSkuId);
      if (deleteVariantOnOpen && target) requestDelete(target);
    });
    return () => { cancelAnimationFrame(frame); initializedTarget.current = false; };
  }, [open, hub.loading, hub.loadError, selectedSkuId, deleteVariantOnOpen]);
  async function confirmDelete() {
    if (!productId || !deletion || deleteLock.current || hub.submitting) return;
    if (deletion === 'product' ? deletePhrase.trim() !== 'xac nhan xoa het' : lastVariant || !deletion.skuId) return;
    const scope = sessionCacheScope();
    deleteLock.current = true; setDeleteBusy(true); setDeleteError('');
    try {
      if (deletion === 'product') await sellerApi.deleteProduct(productId);
      else await sellerApi.deleteSku(deletion.skuId!);
      if (scope !== sessionCacheScope()) return;
      await Promise.all([invalidatePrivate('seller-inventory'), invalidatePublic()]);
      if (scope !== sessionCacheScope()) return;
      if (deletion === 'product') { notify.success('Đã xóa toàn bộ sản phẩm.'); onSaved(); }
      else { hub.removeSavedVariant(deletion.skuId!); setDeletion(null); onVariantDeleted?.(); notify.success('Đã xóa phân loại.'); }
    } catch (error) { if (scope === sessionCacheScope()) setDeleteError(messageOf(error)); }
    finally { deleteLock.current = false; setDeleteBusy(false); }
  }
  const risky = hub.submitting || deleteBusy;

  function requestClose() {
    if (risky) return;
    if (dirty && !confirmingDiscard) { setConfirmingDiscard(true); return; }
    setConfirmingDiscard(false);
    onClose();
  }

  return (
    <>
    <Modal
      open={open}
      onClose={requestClose}
      title={hub.editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}
      size="lg"
      busy={risky}
      closeLabel={hub.editing ? 'Đóng chỉnh sửa sản phẩm' : 'Đóng thêm sản phẩm'}
      className="nx-listing-dialog nx-add-product-dialog"
      footer={
        <>
          {confirmingDiscard && (
            <p className="nx-listing-discard" role="alert">
              Bạn có thay đổi chưa lưu.{' '}
              <button type="button" className="nx-listing-discard-confirm" onClick={() => { setConfirmingDiscard(false); onClose(); }}>
                Bỏ thay đổi
              </button>
              <button type="button" className="nx-listing-discard-cancel" onClick={() => setConfirmingDiscard(false)}>
                Tiếp tục nhập
              </button>
            </p>
          )}
          {hub.editing && <button type="button" className="nx-listing-btn nx-seller-danger nx-listing-delete-product" disabled={risky || hub.loading || !!hub.loadError} onClick={() => requestDelete('product')}>Xóa toàn bộ sản phẩm</button>}
          <button type="button" className="nx-listing-btn" disabled={risky} onClick={requestClose}>Hủy</button>          <button type="submit" form="nx-listing-form" className="nx-listing-btn nx-listing-btn--primary" disabled={hub.submitting || hub.loading || !!hub.loadError}>
            {hub.submitting ? 'Đang lưu sản phẩm…' : hub.editing ? 'Lưu thay đổi' : 'Lưu sản phẩm'}
          </button>
        </>
      }
    >
      {hub.loading ? <PendingIndicator label="Đang tải sản phẩm và các phân loại…" /> : hub.loadError ? <div className="nx-listing-guide" role="alert"><p>{hub.loadError}</p><button type="button" className="nx-listing-btn" onClick={hub.retryLoad}>Thử lại</button></div> : <form id="nx-listing-form" onSubmit={event => { event.preventDefault(); void hub.submitListing(); }} noValidate>
        {hub.errors.length > 0 && <div role="alert" className="nx-listing-guide"><ul>{hub.errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
        <fieldset disabled={hub.submitting} className="nx-seller-form-fields">
          <ListingSection step={1} title="Thông tin sản phẩm" caption="">
            <ListingBasicInfo hub={hub} />
          </ListingSection>
          <ListingSection step={2} title={`Hình ảnh (${hub.media.length}/9)`} caption="Chọn ảnh bìa để hiển thị trên danh sách sản phẩm.">
            <ListingMedia hub={hub} />
          </ListingSection>
          <ListingSection step={3} title="Mô tả sản phẩm" caption="Giúp người mua hiểu rõ đặc điểm, tình trạng và phụ kiện đi kèm.">
            <label className="nx-listing-label" htmlFor="listing-description">Nội dung mô tả <em>*</em></label>
            <ListingDescriptionEditor id="listing-description" disabled={hub.submitting} value={hub.draft.description} onChange={value => hub.updateDraft('description', value)} placeholder="Ví dụ: Chất liệu, kích thước, tình trạng sử dụng, phụ kiện và thông tin bảo hành…" />
          </ListingSection>
          <ListingSection step={4} title="Giá & phân loại" caption="Mỗi phân loại có giá và tồn kho riêng. Mã SKU được cấp tự động.">
            <ListingPricing hub={hub} highlightedSkuId={highlightedSkuId} onDeleteVariant={requestDelete} />
          </ListingSection>
        </fieldset>
      </form>}
    </Modal>
    <Modal open={!!deletion} onClose={() => { if (!deleteLock.current) setDeletion(null); }} busy={deleteBusy}
      title={deletion === 'product' ? 'Xóa toàn bộ sản phẩm' : 'Xóa phân loại'} className="nx-listing-delete-dialog"
      footer={<>
        <button type="button" className="nx-listing-btn" disabled={deleteBusy} onClick={() => setDeletion(null)}>Hủy</button>
        {deletion !== 'product' && lastVariant
          ? <button type="button" className="nx-listing-btn nx-seller-danger" onClick={() => requestDelete('product')}>Xóa toàn bộ sản phẩm</button>
          : <button type="button" className="nx-listing-btn nx-seller-danger" disabled={deleteBusy || (deletion === 'product' && deletePhrase.trim() !== 'xac nhan xoa het')} onClick={() => void confirmDelete()}>{deleteBusy ? 'Đang xóa…' : deletion === 'product' ? 'Xóa toàn bộ sản phẩm' : 'Xóa phân loại'}</button>}
      </>}
    >
      {deletion && <>
        {hub.media[0]?.image && <img className="nx-listing-delete-image" src={hub.media[0].image} alt={hub.draft.title} />}
        <p><strong>{hub.draft.title}</strong></p>
        {deletion === 'product' ? <>
          <p>Sản phẩm và {hub.variants.filter(row => row.skuId).length} phân loại sẽ không còn được bán trên website.</p>
          <label className="nx-listing-label" htmlFor="listing-delete-phrase">Nhập <strong>xac nhan xoa het</strong> để xác nhận</label>
          <div className="nx-listing-input-wrap"><input id="listing-delete-phrase" autoComplete="off" spellCheck={false} value={deletePhrase} disabled={deleteBusy} onChange={event => setDeletePhrase(event.target.value)} /></div>
        </> : <>
          <p>Phân loại: <strong>{deletion.name}</strong></p>
          {lastVariant ? <p>Đây là phân loại cuối cùng. Hãy dùng Xóa toàn bộ sản phẩm để tiếp tục.</p> : <p>Xác nhận xóa phân loại này? Các phân loại khác được giữ lại.</p>}
        </>}
        {dirty && <p className="nx-listing-field-hint">Các thay đổi chưa lưu trong biểu mẫu sẽ không được lưu bởi thao tác xóa.</p>}
        {deleteError && <p className="nx-listing-sku-error" role="alert">{deleteError}</p>}
      </>}
    </Modal>
    </>
  );
}
