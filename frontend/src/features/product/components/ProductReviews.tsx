import StarRating from '../../../shared/components/StarRating/StarRating';
import { useEffect, useState } from 'react';
import type { useProductDetail } from '../hooks/useProductDetail';
import { getReviewSummary, type ReviewSummary } from '../../../services/api/catalog';
import { fetchAppQuery } from '../../../services/query';
import RatingSummary from '../../../shared/components/RatingSummary/RatingSummary';
import { Skeleton } from '../../../shared/components/Loading';

type Props = { productId: string; detail: ReturnType<typeof useProductDetail> };

export default function ProductReviews({ productId, detail }: Props) {
 const { reviewError, reviews, reviewPage, setReviewPage } = detail;
 const [summary, setSummary] = useState<ReviewSummary | null>(null);
 const [summaryError, setSummaryError] = useState(false);
 const [retry, setRetry] = useState(0);
 useEffect(() => {
  let active = true;
  setSummary(null); setSummaryError(false);
  fetchAppQuery('product-review-summary', { productId }, ({ signal }) => getReviewSummary(productId, signal), { staleTime: retry ? 0 : 30_000 }).then(value => { if (active) setSummary(value); }).catch(() => { if (active) setSummaryError(true); });
  return () => { active = false; };
 }, [productId, retry]);
 return <aside className="nx-panel nx-reviews">
  {summary ? <RatingSummary average={summary.average} total={summary.total} distribution={summary.distribution} /> : summaryError ? <p role="status">Không thể tải tổng quan đánh giá. <button type="button" className="nx-button nx-button-soft" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p> : <div className="u446" role="status" aria-label="Đang tải tổng quan đánh giá"><Skeleton width="min(300px, 100%)" height={136} radius={8} /></div>}
  {reviewError ? <p role="alert">{reviewError}</p> : !reviews ? <p role="status">Đang tải đánh giá…</p> : <>{!reviews.content.length && <p>Chưa có đánh giá</p>}{reviews.content.map(item => <article className="nx-review" key={item.id}><b>Người mua · {item.buyerId.slice(0, 8)}</b><small>{new Date(item.createdAt).toLocaleDateString('vi-VN')}</small><StarRating value={item.score} readOnly size="small" label="Đánh giá của người mua" /><p>{item.comment || 'Không có nhận xét.'}</p></article>)}{reviews.totalPages > 1 && <nav aria-label="Trang đánh giá"><button className="nx-button nx-button-soft" disabled={reviewPage === 0} onClick={() => setReviewPage(value => value - 1)}>Trước</button><span> {reviewPage + 1} / {reviews.totalPages} </span><button className="nx-button nx-button-soft" disabled={reviewPage + 1 >= reviews.totalPages} onClick={() => setReviewPage(value => value + 1)}>Tiếp</button></nav>}</>}
 </aside>;
}
