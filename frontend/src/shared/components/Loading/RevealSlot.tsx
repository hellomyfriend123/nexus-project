// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import type { CSSProperties, ReactNode } from 'react';

const staggerSlots = [0, 0.06, 0.1, 0.16, 0.28, 0.32, 0.36, 0.42, 0.48, 0.54];
export interface RevealSlotProps {
  children: ReactNode;
  index?: number;
  delay?: number;
  media?: boolean;
  className?: string;
}

/** Content appears only when its LoadingRegion completes the first-load reveal. */
export default function RevealSlot({ children, index = 0, delay, media = false, className = '' }: RevealSlotProps) {
  const slotDelay = delay ?? staggerSlots[Math.min(Math.max(index, 0), staggerSlots.length - 1)];
  const style = { '--d': `${slotDelay}s` } as CSSProperties;
  return <span className={`u079-r${media ? ' u079-r--media' : ''} ${className}`.trim()} style={style}>{children}</span>;
}
