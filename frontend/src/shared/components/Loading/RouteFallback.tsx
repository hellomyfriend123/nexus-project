// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import LoadingRegion from './LoadingRegion';
import Skeleton from './Skeleton';

export type RouteSkeletonLayout = 'list' | 'table' | 'catalog' | 'form' | 'dashboard' | 'summary';

function RouteSkeleton({ layout }: { layout: RouteSkeletonLayout }) {
  if (layout === 'form') return <div className="u079-stack u079-route-fallback__form">
    {[0, 1, 2].map(field => <div key={field} className="u079-stack">
      <Skeleton shape="line" width="28%" height={14} /><Skeleton height={42} />
    </div>)}
    <Skeleton width={128} height={42} />
  </div>;

  if (layout === 'catalog' || layout === 'dashboard') return <div className="u079-route-fallback__grid">
    {[0, 1, 2, 3].map(card => <div key={card} className="u079-stack">
      {layout === 'catalog' && <Skeleton aspectRatio={1} radius={12} />}
      <Skeleton shape="line" width="62%" height={14} />
      <Skeleton shape="line" width="42%" height={layout === 'catalog' ? 18 : 30} />
    </div>)}
  </div>;

  if (layout === 'summary') return <div className="u079-stack">
    <Skeleton width="55%" height={24} shape="line" />
    <Skeleton width="40%" height={16} shape="line" />
    <Skeleton width="26%" height={36} />
  </div>;

  if (layout === 'table') return <div className="u079-stack">
    {[0, 1, 2, 3, 4].map(row => <div key={row} className="u079-route-fallback__table-row">
      {[70, 85, 60, 52].map(width => <Skeleton key={width} shape="line" width={`${width}%`} height={row === 0 ? 14 : 18} />)}
    </div>)}
  </div>;

  return <div className="u079-stack">{[0, 1, 2, 3].map(row => <div key={row} className="u079-route-fallback__row">
    <Skeleton height={44} /><Skeleton shape="line" width="75%" height={16} /><Skeleton shape="line" width="65%" height={14} />
  </div>)}</div>;
}

export default function RouteFallback({ label = 'Đang mở trang', layout = 'list' }: { label?: string; layout?: RouteSkeletonLayout }) {
  return <LoadingRegion className="u079-route-fallback" state="initial-loading" label={label} skeleton={
    <div className="u079-route-fallback__content">
      <Skeleton shape="line" width="38%" height={28} />
      <RouteSkeleton layout={layout} />
    </div>
  }>{null}</LoadingRegion>;
}
