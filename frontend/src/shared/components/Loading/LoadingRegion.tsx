// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Skeleton from './Skeleton';

export type LoadingState = 'initial-loading' | 'ready' | 'refreshing' | 'empty' | 'error';
export interface LoadingRegionProps {
  state: LoadingState;
  label: string;
  skeleton?: ReactNode;
  children: ReactNode;
  reveal?: boolean;
  retry?: () => void;
  className?: string;
}

/** Coordinates one region's aligned shimmer, accessible busy status and optional first reveal. */
export default function LoadingRegion({ state, label, skeleton, children, reveal = false, retry, className = '' }: LoadingRegionProps) {
  const root = useRef<HTMLDivElement>(null);
  const isInitial = state === 'initial-loading';
  const hadInitialLoad = useRef(isInitial);
  const [showSkeleton, setShowSkeleton] = useState(isInitial);
  useEffect(() => {
    const element = root.current;
    if (!element || !isInitial) return;
    const align = () => {
      const rootBounds = element.getBoundingClientRect();
      element.querySelectorAll<HTMLElement>('.u079-s').forEach(shape => {
        const rect = shape.getBoundingClientRect();
        shape.style.setProperty('--sx', `${-(rect.left - rootBounds.left)}px`);
      });
    };
    align();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(align);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isInitial, skeleton]);

  useEffect(() => {
    if (isInitial) {
      hadInitialLoad.current = true;
      setShowSkeleton(true);
      return;
    }
    if (!hadInitialLoad.current) return;

    // Keep the aligned streak mounted long enough for the supplied 450ms fade.
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const timeout = window.setTimeout(() => setShowSkeleton(false), reducedMotion ? 0 : 520);
    return () => window.clearTimeout(timeout);
  }, [isInitial]);

  return <div ref={root} className={`u079${reveal ? ' u079--reveal' : ''}${isInitial ? ' is-loading' : ' is-done'} ${className}`.trim()} aria-busy={state === 'initial-loading' || state === 'refreshing'} data-loading-state={state}>
    {(isInitial || showSkeleton) && <div className={`u079-skeleton${isInitial ? '' : ' is-fading'}`} aria-hidden="true">{skeleton ?? <Skeleton width="100%" height="100%" />}</div>}
    <div className="u079-content" aria-hidden={isInitial || undefined} inert={isInitial || undefined}>{children}</div>
    {(isInitial || state === 'refreshing') && <span className="u079-status visually-hidden" role="status">{isInitial ? label : `${label} — đang cập nhật`}</span>}
    {state === 'error' && retry && <button type="button" className="u079-retry" onClick={retry}>Thử lại {label.toLocaleLowerCase('vi-VN')}</button>}
  </div>;
}
