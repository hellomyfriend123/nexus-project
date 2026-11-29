import Modal from 'react-bootstrap/Modal';
import { formatVnd } from '../utils/cart.format';
import type { PaymentMethodId } from '../types/cart';

interface CheckoutConfirmationProps {
  open: boolean;
  submitting?: boolean;
  itemCount: number;
  sellerCount?: number;
  total: number;
  paymentId?: PaymentMethodId;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmation submits a backend order (COD or VNPAY Sandbox). */
export default function CheckoutConfirmation({ open, submitting = false, itemCount, sellerCount = 1, total, paymentId = 'cod', onCancel, onConfirm }: CheckoutConfirmationProps) {
  return (
    <Modal show={open} onHide={() => { if (!submitting) onCancel(); }} centered aria-labelledby="checkout-confirm-title">
      <Modal.Header closeButton={!submitting} closeLabel="Đóng xác nhận đơn hàng">
        <Modal.Title id="checkout-confirm-title" as="h2" className="fs-5">Xác nhận đơn hàng</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>Vui lòng kiểm tra trước khi xác nhận đặt hàng.</p>
        <dl className="d-flex justify-content-between mb-2">
          <dt>Số lượng sản phẩm</dt><dd className="mb-0">{itemCount}</dd>
        </dl>
        <dl className="d-flex justify-content-between mb-3">
          <dt>Tổng tạm tính</dt><dd className="mb-0 fw-bold text-primary">{formatVnd(total)}</dd>
        </dl>
        <p className="alert alert-info small mb-0">
          {sellerCount > 1
            ? `Đơn hàng sẽ được tách thành ${sellerCount} đơn riêng theo từng người bán. Hiện tại checkout nhiều người bán hỗ trợ COD.`
            : paymentId === 'vnpay'
            ? 'Thanh toán trực tuyến qua cổng VNPAY Sandbox. Sau khi tạo đơn, cửa sổ nhập thẻ NCB & OTP thử nghiệm sẽ hiển thị.'
            : 'Thanh toán khi nhận hàng (COD). Tổng tiền và phí giao hàng được xác nhận khi tạo đơn.'}
        </p>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-light rounded-pill" disabled={submitting} onClick={onCancel}>Quay lại</button>
        <button type="button" className="btn btn-primary rounded-pill" disabled={submitting || itemCount === 0} onClick={onConfirm}>{submitting ? 'Đang tạo đơn…' : 'Xác nhận đặt đơn'}</button>
      </Modal.Footer>
    </Modal>
  );
}
