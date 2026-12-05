import { useId } from 'react';
import './switch.css';
export interface SwitchProps { checked: boolean; onChange: (checked: boolean) => void; label: string; ariaLabel?: string; variant?: 'pill' | 'labeled' | 'compact'; disabled?: boolean; loading?: boolean; description?: string; error?: string; }
export default function Switch({ checked, onChange, label, ariaLabel, variant = 'pill', disabled, loading, description, error }: SwitchProps) {
 const id = useId();
 return <span className="nx-switch" data-variant={variant}>
  <span className="nx-switch-control"><button type="button" role="switch" className="nx-switch-track" aria-checked={checked} aria-label={ariaLabel || label} aria-busy={loading || undefined} aria-describedby={description || error ? id : undefined} disabled={disabled || loading} onClick={() => onChange(!checked)}>
   {variant === 'labeled' && <span className="nx-switch-state" aria-hidden="true">{checked ? 'Bật' : 'Tắt'}</span>}<span className="nx-switch-thumb" aria-hidden="true">{loading && <i className="bi bi-arrow-repeat" />}</span>
  </button><span className="nx-switch-label">{label}</span></span>
  {(description || error) && <span id={id} className={error ? 'nx-switch-error' : 'nx-switch-hint'} role={error ? 'alert' : undefined}>{error || description}</span>}
 </span>;
}
