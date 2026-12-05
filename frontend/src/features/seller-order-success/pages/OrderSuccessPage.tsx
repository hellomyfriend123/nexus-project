import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useOrderSuccess } from '../hooks/useOrderSuccess';
import OrderSuccessHero from '../components/OrderSuccessHero';
import OrderSuccessDetails from '../components/OrderSuccessDetails';
import OrderActions from '../components/OrderActions';
import { PendingIndicator } from '../../../shared/components/Loading';
import '../styles/order-success.css';
export default function OrderSuccessPage({ embedded = false, footerTarget, loadingSummary, onBusyChange }: { embedded?: boolean; footerTarget?: HTMLElement | null; loadingSummary?: ReactNode; onBusyChange?: (busy: boolean) => void }) {
 const state = useOrderSuccess();
 useEffect(() => { onBusyChange?.(state.busy); return () => onBusyChange?.(false); }, [state.busy, onBusyChange]);
 const actions = !state.loading && !state.error && state.order ? <OrderActions {...state} order={state.order} /> : null;
 return <main className="nx-success-page"><div className="nx-container">
  {!embedded && <Link className="nx-seller-back" to="/seller-hub?tab=orders">← Đơn hàng</Link>}
  {state.loading ? <>{loadingSummary}<PendingIndicator label="Đang tải đơn hàng…" /></> : state.error || !state.order ? <section className="nx-seller-alert" role="alert"><p>{state.error || 'Không tìm thấy đơn hàng.'}</p><button type="button" className="nx-seller-secondary" onClick={state.retry}>Thử lại</button></section> : <><OrderSuccessHero {...state} order={state.order} /><OrderSuccessDetails {...state} order={state.order} /></>}
  {embedded ? footerTarget && createPortal(actions, footerTarget) : <div className="nx-order-inline-footer">{actions}</div>}
 </div></main>;
}
