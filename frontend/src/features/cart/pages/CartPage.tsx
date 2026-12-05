import { getSession } from '../../../services/api/auth';
import { Link } from 'react-router-dom';
import VNPaySandboxModal from '../../payment/components/VNPaySandboxModal';
import CheckoutConfirmation from '../components/CheckoutConfirmation';
import CartEmptyState from '../components/CartEmptyState';
import CartItemRow from '../components/CartItemRow';
import OrderSummary from '../components/OrderSummary';
import ShippingAddressCard from '../components/ShippingAddressCard';
import ShippingAddressDialog from '../components/ShippingAddressDialog';
import { useCart } from '../hooks/useCart';
import { useCartSession } from '../hooks/useCartSession';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';

export default function CartPage() {
  const token = useCartSession();
  if (!token) return <main className="nx-cart-page"><div className="nx-container"><h1>Giỏ hàng của bạn</h1><p>Đăng nhập để xem giỏ hàng của bạn.</p><Link className="nx-button nx-button-primary" to="/login">Đăng nhập</Link> <Link to="/products">Tiếp tục mua sắm →</Link></div></main>;
  const roles = getSession()?.roles;
  if (roles?.includes('SELLER') && !roles.includes('BUYER')) return <main className="nx-cart-page"><div className="nx-container nx-cart-empty"><p>Giỏ hàng dành cho tài khoản người mua.</p><Link className="nx-cart-empty-action" to="/products">Xem sản phẩm</Link></div></main>;
  return <SessionCart key={token} />;
}

function CartSkeleton() {
  return <div className="nx-cart-layout">
    <div className="nx-cart-main">
      <section className="nx-cart-section u079-stack">
        <Skeleton shape="line" width="35%" height={24} />
        <Skeleton shape="line" width="22%" height={14} />
        <div className="nx-cart-items">{[0, 1, 2].map(row => <div className="nx-cart-item" key={row}>
          <div className="nx-cart-item-main">
            <div className="nx-cart-thumb"><Skeleton height="100%" delay={row * .06} /></div>
            <div className="nx-cart-item-body u079-stack">
              <Skeleton shape="line" width="78%" height={18} /><Skeleton shape="line" width="32%" height={13} />
            </div>
          </div>
          <div className="nx-cart-item-side"><Skeleton shape="line" width={78} height={18} /><Skeleton width={112} height={36} radius={18} /></div>
        </div>)}</div>
      </section>
      <section className="nx-cart-section u079-stack">
        <Skeleton shape="line" width="45%" height={22} /><Skeleton shape="line" width="67%" height={16} />
      </section>
      <section className="nx-cart-section u079-stack">
        <Skeleton shape="line" width="32%" height={22} /><Skeleton shape="line" width="54%" height={16} />
      </section>
    </div>
    <aside className="nx-cart-summary-col"><div className="nx-cart-section u079-stack">
      <Skeleton shape="line" width="60%" height={24} /><Skeleton shape="line" width="75%" height={16} />
      <Skeleton height={42} /><Skeleton shape="line" width="50%" height={20} /><Skeleton height={44} />
    </div></aside>
  </div>;
}

function SessionCart() {
  const cart = useCart();
  return <main className="nx-cart-page">
    {cart.addressOpen && <ShippingAddressDialog address={cart.deliveryAddress} onClose={cart.closeAddress} onSave={cart.saveAddress} />}
    <CheckoutConfirmation open={cart.checkoutOpen} submitting={cart.checkoutSubmitting} itemCount={cart.selectedItemCount} sellerCount={cart.selectedSellerCount} total={cart.totals.total} paymentId={cart.paymentId} onCancel={cart.cancelCheckout} onConfirm={cart.confirmCheckout} />
    {cart.vnpayOrder && <VNPaySandboxModal orderId={cart.vnpayOrder.id} orderNumber={cart.vnpayOrder.orderNumber} amount={cart.vnpayOrder.amount} onSuccess={cart.handleVnpaySuccess} onClose={cart.closeVnpayModal} />}
    <div className="nx-container">
      <LoadingRegion label="Đang tải giỏ hàng" state={cart.loadError ? 'error' : cart.loading ? 'initial-loading' : cart.items.length ? 'ready' : 'empty'} skeleton={<CartSkeleton />} retry={cart.loadError ? cart.retry : undefined}>
      {cart.loadError ? <p role="alert">{cart.loadError}</p> : !cart.items.length ? <CartEmptyState /> : <div className="nx-cart-layout">
        <div className="nx-cart-main">
          <section className="nx-cart-section" aria-labelledby="cart-items-title">
            <header className="nx-cart-section-head"><h2 id="cart-items-title">Sản phẩm <span className="nx-cart-section-count">{cart.itemCount}</span></h2><label className="d-flex align-items-center gap-2"><input type="checkbox" className="form-check-input" checked={cart.selectableItems.length > 0 && cart.selectedItems.length === cart.selectableItems.length} ref={node => { if (node) node.indeterminate = cart.selectedItems.length > 0 && cart.selectedItems.length < cart.selectableItems.length; }} disabled={cart.selectionLocked || !cart.selectableItems.length} onChange={event => cart.handleSelection(cart.selectableItems.map(item => item.id), event.target.checked)} />Chọn tất cả</label></header>
            {cart.sellerGroups.map((group, index) => <section className="nx-cart-seller-group" key={group.sellerId} aria-label={`Nhóm người bán ${index + 1}`}>
              <h3 className="nx-cart-seller-title"><label className="d-flex align-items-center gap-2"><input type="checkbox" className="form-check-input" checked={group.selectableItems.length > 0 && group.selectableItems.every(item => cart.selectedIds?.has(item.id))} ref={node => { if (node) node.indeterminate = group.selectableItems.some(item => cart.selectedIds?.has(item.id)) && !group.selectableItems.every(item => cart.selectedIds?.has(item.id)); }} disabled={cart.selectionLocked || !group.selectableItems.length} onChange={event => cart.handleSelection(group.selectableItems.map(item => item.id), event.target.checked)} />Người bán {index + 1}</label></h3>
              <div className="nx-cart-items">{group.items.map(item => <CartItemRow checked={!!cart.selectedIds?.has(item.id)} disabled={cart.selectionLocked} onSelect={cart.handleSelection} key={item.id} item={item} onQuantityChange={cart.handleQuantityChange} onRemove={cart.handleRemove} onRetry={cart.handleRetry} />)}</div>
            </section>)}
            <p className="nx-cart-section-note">Các sản phẩm đã chọn được tách thành một đơn cho mỗi người bán. Sản phẩm chưa chọn vẫn được giữ trong giỏ.</p>
          </section>
          <section className="nx-cart-section" aria-labelledby="cart-address-title">
            <header className="nx-cart-section-head"><h2 id="cart-address-title">Địa chỉ nhận hàng</h2><button type="button" className="nx-cart-section-action" onClick={cart.handleChangeAddress}>Thay đổi</button></header>
            <ShippingAddressCard address={cart.deliveryAddress} />
          </section>
          <section className="nx-cart-section" aria-labelledby="cart-payment-title">
            <header className="nx-cart-section-head"><h2 id="cart-payment-title">Thanh toán</h2></header>
            <div className="d-flex flex-column gap-2">
              <label
                className={`p-3 rounded-3 border d-flex align-items-start gap-3 ${cart.paymentId === 'cod' ? 'border-primary bg-primary-subtle' : 'bg-white'}`}
                style={{ cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  className="form-check-input mt-1"
                  checked={cart.paymentId === 'cod'}
                  onChange={() => cart.setPaymentId('cod')}
                />
                <div>
                  <div className="fw-semibold">
                    <i className="bi bi-cash-coin me-2" aria-hidden="true" />
                    Thanh toán khi nhận hàng (COD)
                  </div>
                  <div className="small text-secondary">Bạn thanh toán cho đơn vị giao hàng khi nhận sản phẩm.</div>
                </div>
              </label>

              <label
                className={`p-3 rounded-3 border d-flex align-items-start gap-3 ${cart.paymentId === 'vnpay' ? 'border-primary bg-primary-subtle' : 'bg-white'}`}
                style={{ cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  className="form-check-input mt-1"
                  checked={cart.paymentId === 'vnpay'}
                  disabled={cart.selectedSellerCount > 1}
                  onChange={() => cart.setPaymentId('vnpay')}
                />
                <div className="flex-grow-1">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span
                      className="px-2 py-0 rounded fw-bold text-danger bg-white border"
                      style={{ fontSize: 12, letterSpacing: 0.5 }}
                    >
                      VN<span style={{ color: 'var(--nx-theme-link, #005baa)' }}>PAY</span>
                    </span>
                    <span className="fw-semibold">Thanh toán trực tuyến qua VNPAY</span>
                    <span className="badge bg-info text-dark">Sandbox</span>
                  </div>
                  <div className="small text-secondary mt-1">
                    Mô phỏng cổng thanh toán VNPAY bằng thẻ ATM nội địa NCB test &amp; mã OTP thử nghiệm.
                  </div>
                </div>
              </label>
            </div>
          </section>
        </div>
        <aside className="nx-cart-summary-col"><OrderSummary paymentId={cart.paymentId} blockedReason={cart.paymentId === 'vnpay' && cart.selectedSellerCount > 1 ? 'VNPAY Sandbox chỉ hỗ trợ một người bán. Vui lòng chọn COD.' : undefined} totals={cart.totals} voucher={cart.voucher} voucherInput={cart.voucherInput} hasItems={cart.selectedItems.length > 0} preparing={cart.checkoutPreparing} onVoucherInput={cart.setVoucherInput} onApplyVoucher={cart.handleApplyVoucher} onClearVoucher={cart.handleClearVoucher} onCheckout={cart.handleCheckout} /></aside>
      </div>}
      </LoadingRegion>
    </div>
  </main>;
}

