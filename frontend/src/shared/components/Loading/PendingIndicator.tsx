// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import './loading.css';
export interface PendingIndicatorProps { label: string; size?: 'small' | 'medium'; className?: string }

/** Compact, non-blocking progress feedback for a pending action or background refresh. */
export default function PendingIndicator({ label, size = 'small', className = '' }: PendingIndicatorProps) {
  return <span className={`u079-pending u079-pending--${size} ${className}`.trim()} role="status" aria-live="polite"><span aria-hidden="true" className="u079-pending__dot" />{label}</span>;
}
