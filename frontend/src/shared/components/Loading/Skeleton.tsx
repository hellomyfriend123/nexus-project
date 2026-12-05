// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import type { CSSProperties } from 'react';
import './loading.css';

export interface SkeletonProps {
  className?: string;
  shape?: 'rectangle' | 'line' | 'circle';
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  aspectRatio?: CSSProperties['aspectRatio'];
  radius?: CSSProperties['borderRadius'];
  delay?: number;
}

/** A decorative #079 placeholder. Compose its dimensions to match the final feature content. */
export default function Skeleton({ className = '', shape = 'rectangle', width = '100%', height, aspectRatio, radius, delay = 0 }: SkeletonProps) {
  const style: CSSProperties & { '--d': string } = {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(aspectRatio !== undefined ? { aspectRatio } : {}),
    ...(radius !== undefined ? { borderRadius: radius } : {}),
    '--d': `${delay}s`,
  };
  return <span aria-hidden="true" className={`u079-s u079-s--${shape} ${className}`.trim()} style={style}><span className="u079-sk" /></span>;
}
