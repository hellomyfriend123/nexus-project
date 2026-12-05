import StarRating from '../../../shared/components/StarRating/StarRating';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from 'react-bootstrap/Modal';
import { useBuyerHub, orderStatusLabels } from '../hooks/useBuyerHub';
import { formatVnd } from '../utils/buyerHub.format';
import BuyerOrderCard from '../components/BuyerOrderCard';
import VNPaySandboxModal from '../../payment/components/VNPaySandboxModal';
import Thumbnail from '../../../shared/components/Thumbnail/Thumbnail';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';

function BuyerOrdersSkeleton() {
  return <div className="nx-hub-order-list" aria-hidden="true">{[0, 1, 2].map(index => <article className="nx-hub-order-summary" key={index}>
    <div className="nx-hub-order-summary-main"><Skeleton width={56} height={56} radius={8} /><div className="nx-hub-order-summary-copy u079-stack"><Skeleton shape="line" width="36%" height={16} /><Skeleton shape="line" width="64%" height={13} /></div><Skeleton width={98} height={28} radius={6} /></div>
    <div className="nx-hub-order-summary-main"><Skeleton shape="line" width={90} height={14} /><Skeleton shape="line" width={118} height={19} /></div>
    <div className="nx-hub-order-summary-actions"><Skeleton width={112} height={40} radius={8} /><Skeleton width={84} height={20} /></div>
  </article>)}</div>;
}

function BuyerOrderDetailSkeleton() {
  return <div className="nx-buyer-order-detail u079-stack" aria-hidden="true"><Skeleton shape="line" width="48%" height={18} />
    <div className="nx-buyer-order-detail-skeleton-items">{[0, 1].map(index => <div key={index}><Skeleton width={56} height={56} radius={8} /><Skeleton shape="line" width="48%" height={16} /><Skeleton shape="line" width={92} height={16} /></div>)}</div>
    <Skeleton shape="line" width="35%" height={18} /><Skeleton shape="line" width="55%" height={14} /><Skeleton shape="line" width="72%" height={14} /><Skeleton shape="line" width="30%" height={18} /><Skeleton shape="line" width="80%" height={14} />
  </div>;
}

export default function BuyerHubPage() {
  const hub = useBuyerHub();
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');
  const profileName = hub.profile?.fullName || hub.profile?.username;
  if (!hub.signedIn) return <main className="nx-hub-page nx-hub-orders-page"><div className="nx-container"><header className="nx-hub-heading"><div><h1>Đơn hàng của tôi</h1><p>Đăng nhập để theo dõi và quản lý đơn hàng của bạn.</p></div></header><Link className="nx-button nx-button-primary" to="/login" state={{ from: '/buyer-hub' }}>Đăng nhập</Link></div></main>;
  return <main className="nx-hub-page nx-hub-orders-page"><div className="nx-container">
    {hub.profile && <section className="nx-hub-account" aria-label="Thông tin tài khoản"><span className="nx-hub-account-avatar" aria-hidden="true">{profileName?.slice(0, 1)}</span><div><strong>{profileName}</strong><p>{hub.profile.email}</p></div><span>Tham gia từ {new Date(hub.profile.createdAt).toLocaleDateString('vi-VN')}</span></section>}
    {hub.profileError && <p role="status">Chưa tải được hồ sơ. Bạn vẫn có thể quản lý đơn hàng.</p>}
    <section className="nx-hub-orders" aria-label="Danh sách đơn hàng">
      <div className="nx-hub-order-toolbar"><label htmlFor="buyer-order-status">Trạng thái <select id="buyer-order-status" value={hub.status} onChange={event => hub.selectStatus(event.target.value)}><option value="">Tất cả</option>{Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{!hub.loading && <span>{hub.total} đơn hàng</span>}</div>
      <LoadingRegion label="Đang tải đơn hàng" state={hub.loadError && !hub.orders.length ? 'error' : hub.loading ? 'initial-loading' : hub.refreshing ? 'refreshing' : hub.orders.length ? 'ready' : 'empty'} className="nx-hub-orders-loading" skeleton={<BuyerOrdersSkeleton />} retry={hub.loadError && !hub.orders.length ? hub.retry : undefined}>
        {hub.loadError && !hub.orders.length ? <div className="nx-hub-empty" role="alert"><p>{hub.loadError}</p></div> : <>
          {hub.loadError && hub.orders.length > 0 && <div className="nx-hub-empty" role="status">Đang hiển thị danh sách đã tải trước đó. Không thể cập nhật: {hub.loadError} <button className="nx-button nx-button-soft" onClick={hub.retry}>Thử lại</button></div>}
          {!hub.orders.length ? <div className="nx-hub-empty"><h2>Chưa có đơn hàng{hub.status ? ' ở trạng thái này' : ''}</h2><p>Đơn hàng của bạn sẽ xuất hiện tại đây sau khi đặt mua.</p></div> : <div className="nx-hub-order-list">{hub.orders.map(order => <BuyerOrderCard key={order.id} order={order} busy={hub.busy} reviewed={hub.reviewedIds.has(order.id)} onDetail={() => hub.openDetail(order.id)} onPay={() => hub.openPay(order)} onCancel={() => hub.cancelOrder(order)} onReview={() => { setScore(5); setComment(''); hub.openReview(order); }} onRebuy={() => hub.rebuy(order)} />)}</div>}
        </>}
      </LoadingRegion>
      {!hub.loading && !hub.loadError && hub.totalPages > 1 && <nav className="nx-hub-pagination" aria-label="Phân trang đơn hàng"><button className="nx-button nx-button-soft" disabled={hub.page === 0} onClick={() => hub.setPage(hub.page - 1)}>Trước</button><span>Trang {hub.page + 1} / {hub.totalPages}</span><button className="nx-button nx-button-soft" disabled={hub.page + 1 >= hub.totalPages} onClick={() => hub.setPage(hub.page + 1)}>Tiếp</button></nav>}
    </section>
    <Modal show={Boolean(hub.selectedId)} onHide={hub.closeDetail} centered size="lg" aria-labelledby="buyer-order-detail-title"><Modal.Header closeButton closeLabel="Đóng chi tiết đơn"><Modal.Title as="h2" id="buyer-order-detail-title" className="fs-5">Chi tiết đơn hàng</Modal.Title></Modal.Header><Modal.Body>
      <LoadingRegion label="Đang tải chi tiết đơn hàng" state={hub.detailError ? 'error' : hub.detailLoading ? 'initial-loading' : hub.orderDetail ? 'ready' : 'empty'} skeleton={<BuyerOrderDetailSkeleton />} retry={hub.detailError ? hub.retryDetail : undefined}>
        {hub.detailError ? <p role="alert">{hub.detailError}</p> : hub.orderDetail && <div className="nx-buyer-order-detail"><p><strong>{hub.orderDetail.orderNumber}</strong> · {orderStatusLabels[hub.orderDetail.status]}</p><ul>{hub.orderDetail.items.map(item => <li key={item.id}><Thumbnail src={hub.detailImages.get(item.productId) ?? null} alt={item.productNameSnapshot || 'Sản phẩm'} /><Link to={'/products/' + item.productId}>{item.productNameSnapshot || 'Xem sản phẩm'}</Link><span>{item.quantity} × {formatVnd(item.unitPrice)}</span>{hub.orderDetail?.status === 'COMPLETED' && <button type="button" className="btn btn-outline-primary btn-sm" disabled={hub.busy || hub.isProductReviewed(hub.orderDetail.id, item.productId)} onClick={() => { const order = hub.orderDetail; if (order) { setScore(5); setComment(''); hub.openProductReview(order, item); hub.closeDetail(); } }}>Đánh giá sản phẩm</button>}</li>)}</ul><p><strong>Tổng tiền:</strong> {formatVnd(hub.orderDetail.totalAmount)}</p><h3>Người nhận</h3><p>{hub.orderDetail.receiverName} · {hub.orderDetail.receiverPhone}</p><p>{hub.orderDetail.shippingAddress}</p><h3>Vận chuyển</h3>{hub.shipmentError ? <p role="alert">{hub.shipmentError}</p> : hub.shipments.length ? hub.shipments.map((shipment, index) => <p key={index}>{shipment.trackingNumber || 'Chưa có mã vận đơn'} · {shipment.status}</p>) : <p>Đơn hàng chưa có vận đơn.</p>}</div>}
      </LoadingRegion>
    </Modal.Body><Modal.Footer><button className="btn btn-light" onClick={hub.closeDetail}>Đóng</button></Modal.Footer></Modal>
    {hub.payOrder && (
      <VNPaySandboxModal
        orderId={hub.payOrder.id}
        orderNumber={hub.payOrder.orderNumber}
        amount={hub.payOrder.amount}
        onSuccess={hub.handlePaySuccess}
        onClose={hub.closePay}
      />
    )}
    <Modal show={Boolean(hub.reviewOrder)} onHide={hub.closeReview} centered aria-labelledby="buyer-review-title"><form onSubmit={event => { event.preventDefault(); void hub.submitReview(score, comment); }}><Modal.Header closeButton={!hub.busy} closeLabel="Đóng đánh giá"><Modal.Title id="buyer-review-title" as="h2" className="fs-5">Đánh giá người bán</Modal.Title></Modal.Header><Modal.Body><p>Đơn {hub.reviewOrder?.orderNumber}</p><span className="form-label d-block" id="buyer-review-score-label">Mức độ hài lòng</span><StarRating id="buyer-review-score" label="Mức độ hài lòng" labelledBy="buyer-review-score-label" value={score} onChange={setScore} min={1} disabled={hub.busy} /><label className="form-label" htmlFor="buyer-review-comment">Nhận xét (không bắt buộc)</label><textarea className="form-control" id="buyer-review-comment" rows={4} maxLength={2000} value={comment} onChange={event => setComment(event.target.value)} disabled={hub.busy} />{hub.reviewError && <p className="text-danger mt-3" role="alert">{hub.reviewError}</p>}</Modal.Body><Modal.Footer><button type="button" className="btn btn-light" disabled={hub.busy} onClick={hub.closeReview}>Quay lại</button><button type="submit" className="btn btn-primary" disabled={hub.busy}>{hub.busy ? 'Đang gửi…' : 'Gửi đánh giá'}</button></Modal.Footer></form></Modal>
    <Modal show={Boolean(hub.productReviewTarget)} onHide={hub.closeProductReview} centered aria-labelledby="buyer-product-review-title"><form onSubmit={event => { event.preventDefault(); void hub.submitProductReview(score, comment); }}><Modal.Header closeButton={!hub.busy} closeLabel="Đóng đánh giá sản phẩm"><Modal.Title id="buyer-product-review-title" as="h2" className="fs-5">Đánh giá sản phẩm</Modal.Title></Modal.Header><Modal.Body><p><strong>{hub.productReviewTarget?.productName}</strong></p><p>Đơn {hub.productReviewTarget?.orderNumber}</p><StarRating label="Mức độ hài lòng" value={score} onChange={setScore} min={1} disabled={hub.busy} /><label className="form-label" htmlFor="buyer-product-review-comment">Nhận xét (không bắt buộc)</label><textarea className="form-control" id="buyer-product-review-comment" rows={4} maxLength={2000} value={comment} onChange={event => setComment(event.target.value)} disabled={hub.busy} />{hub.productReviewError && <p className="text-danger mt-3" role="alert">{hub.productReviewError}</p>}</Modal.Body><Modal.Footer><button type="button" className="btn btn-light" disabled={hub.busy} onClick={hub.closeProductReview}>Quay lại</button><button type="submit" className="btn btn-primary" disabled={hub.busy}>{hub.busy ? 'Đang gửi…' : 'Gửi đánh giá'}</button></Modal.Footer></form></Modal>
  </div></main>;
}

