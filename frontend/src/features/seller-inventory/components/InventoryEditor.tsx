import { useEffect, useRef } from 'react';
import type { InventoryState } from '../hooks/useInventory';

/** Quick stock adjustment; product and SKU edits use the shared listing form. */
export default function InventoryEditor({ hub }: { hub: InventoryState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (hub.editor && !dialog.current?.open) dialog.current?.showModal(); else if (!hub.editor) dialog.current?.close(); }, [hub.editor]);
  const editor = hub.editor;
  return <dialog ref={dialog} className="nx-seller-dialog" aria-labelledby="inventory-editor-title" onCancel={event => { event.preventDefault(); hub.closeEditor(); }}>
    <form onSubmit={event => { event.preventDefault(); void hub.saveEditor(); }} noValidate>{editor && <>
      <div className="nx-seller-dialog-heading"><h2 id="inventory-editor-title">Điều chỉnh tồn kho</h2><button type="button" aria-label="Đóng" disabled={hub.busy} onClick={hub.closeEditor}>×</button></div>
      <p className="nx-seller-muted">{editor.row.sku}</p>
      <fieldset disabled={hub.busy} className="nx-seller-form-fields">
        <p>Tồn khả dụng hiện tại: <strong>{editor.row.stock}</strong></p>
        <label>Thao tác<select value={editor.operation} onChange={event => hub.setEditor({ ...editor, operation: event.target.value })}><option value="INCREASE">Nhập thêm</option><option value="DECREASE">Giảm tồn kho</option><option value="SET_AVAILABLE">Đặt số lượng mới</option></select></label>
        <label>Số lượng<input type="number" min={editor.operation === 'SET_AVAILABLE' ? 0 : 1} max="2147483647" step="1" required value={editor.quantity} onChange={event => hub.setEditor({ ...editor, quantity: event.target.value })} /></label>
      </fieldset>
      {hub.editorError && <p role="alert" className="nx-seller-alert">{hub.editorError}</p>}
      <div className="nx-seller-form-actions"><button type="button" disabled={hub.busy} onClick={hub.closeEditor}>Hủy</button><button type="submit" className="nx-seller-primary" disabled={hub.busy}>{hub.busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>
    </>}</form>
  </dialog>;
}
