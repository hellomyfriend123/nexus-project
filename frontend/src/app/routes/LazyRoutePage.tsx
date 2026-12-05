import { Component, Suspense, type ReactNode } from 'react';
import RouteFallback, { type RouteSkeletonLayout } from '../../shared/components/Loading/RouteFallback';

interface LazyRoutePageProps {
  children: ReactNode;
  label?: string;
  fallback?: ReactNode;
  skeletonLayout?: RouteSkeletonLayout;
}

interface BoundaryState {
  failed: boolean;
}

class RouteLoadBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('A route could not be loaded.', error);
  }

  render() {
    if (this.state.failed) {
      return <main role="alert" className="nx-route-error" style={{ maxWidth: 680, margin: '4rem auto', padding: '0 1.25rem' }}>
        <h1 style={{ fontSize: '1.5rem' }}>Không thể mở trang</h1>
        <p>Trang chưa tải được. Hãy thử tải lại để tiếp tục.</p>
        <button type="button" onClick={() => window.location.reload()}>Tải lại trang</button>
      </main>;
    }
    return this.props.children;
  }
}

/** Place below a persistent route shell so the shell stays visible while a page chunk loads. */
export default function LazyRoutePage({ children, label, fallback, skeletonLayout }: LazyRoutePageProps) {
  return <RouteLoadBoundary>
    <Suspense fallback={fallback ?? <RouteFallback label={label} layout={skeletonLayout} />}>
      {children}
    </Suspense>
  </RouteLoadBoundary>;
}
