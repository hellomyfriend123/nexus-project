import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import ColorPicker from './ColorPicker';
import './color-picker-popover.css';

interface Props {
 value?: string;
 name?: string;
 onApply: (hex: string, name: string) => void;
 disabled?: boolean;
 editableName?: boolean;
 names?: string[];
 colors?: Record<string, string>;
 label?: string;
}
export default function ColorPickerPopover({ value, name = '', onApply, disabled = false, editableName = false, names = [], colors = {}, label = 'Chọn màu' }: Props) {
 const id = useId();
 const trigger = useRef<HTMLButtonElement>(null);
 const panel = useRef<HTMLDivElement>(null);
 const [open, setOpen] = useState(false);
 const [draft, setDraft] = useState({ hex: value ?? '#FF795B', name });
 const [valid, setValid] = useState(true);
 const [position, setPosition] = useState({ top: 8, left: 8, side: 'right' });
 function start() { if (disabled) return; setDraft({ hex: value ?? '#FF795B', name }); setValid(true); setOpen(true); }
 useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
 useLayoutEffect(() => {
  if (!open) return;
  const surfaceNode = panel.current;
  const buttonNode = trigger.current;
  if (!surfaceNode || !buttonNode) return;
  const surface = surfaceNode;
  const button = buttonNode;
  // A native popover joins the top layer while retaining the parent dialog's theme tokens.
  if (surface.showPopover) surface.showPopover(); else surface.dataset.fallback = 'true';
  function place() {
   if (!surface || !button) return;
   const viewport = window.visualViewport;
   const x = viewport?.offsetLeft ?? 0;
   const y = viewport?.offsetTop ?? 0;
   const width = viewport?.width ?? window.innerWidth;
   const height = viewport?.height ?? window.innerHeight;
   const anchor = button.getBoundingClientRect();
   const box = surface.getBoundingClientRect();
   const sheet = window.innerWidth <= 640;
   const right = anchor.right + 12;
   const fitsRight = right + box.width <= x + width - 8;
   const left = fitsRight ? right : anchor.left - box.width - 12;
   const next = { side: sheet ? 'sheet' : fitsRight ? 'right' : 'left', left: sheet ? x : Math.max(x + 8, Math.min(left, x + width - box.width - 8)), top: sheet ? y + Math.max(0, height - box.height) : Math.max(y + 8, Math.min(anchor.top, y + height - box.height - 8)) };
   setPosition(previous => previous.top === next.top && previous.left === next.left && previous.side === next.side ? previous : next);
   surface.style.setProperty('--nx-color-visible-height', height + 'px');
  }
  place();
  const focusable = () => Array.from(surface.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
  (surface.querySelector<HTMLInputElement>('input:not(:disabled)') ?? focusable()[0] ?? surface).focus({ preventScroll: true });
  function key(event: KeyboardEvent) {
   if (event.isComposing) return;
   if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); setOpen(false); }
   if (event.key === 'Tab') {
    const controls = focusable();
    if (!controls.length) { event.preventDefault(); surface.focus(); return; }
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === surface)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
   }
  }
  function outside(event: PointerEvent) { if (event.target instanceof Node && !surface.contains(event.target) && !button.contains(event.target)) setOpen(false); }
  const observer = new ResizeObserver(place);
  observer.observe(surface); observer.observe(button);
  document.addEventListener('keydown', key, true);
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);
  window.visualViewport?.addEventListener('resize', place);
  window.visualViewport?.addEventListener('scroll', place);
  return () => {
   observer.disconnect();
   document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', outside, true);
   window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
   window.visualViewport?.removeEventListener('resize', place); window.visualViewport?.removeEventListener('scroll', place);
   if (surface.hidePopover && surface.matches(':popover-open')) surface.hidePopover();
   requestAnimationFrame(() => { if (button.isConnected && !button.disabled && !document.querySelector('.nx-color-popover-panel') && button.closest('dialog')?.open !== false) button.focus({ preventScroll: true }); });
  };
 }, [open]);
 return <div className="nx-color-popover">
  <button type="button" ref={trigger} className="nx-color-popover-trigger" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => open ? setOpen(false) : start()}>
   <span className="nx-color-popover-swatch" style={{ background: value ?? 'transparent' }} aria-hidden="true" /><span>{value && name ? name : label}{value && <small>{value}</small>}</span>
  </button>
  {open && <div id={id} ref={panel} popover="manual" className="nx-color-popover-panel" role="dialog" aria-modal={position.side === 'sheet' || undefined} aria-labelledby={id + '-title'} tabIndex={-1} data-side={position.side} style={{ top: position.top, left: position.left }} onKeyDownCapture={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
   <header className="nx-color-popover-header"><h3 id={id + '-title'}>{label}</h3><button type="button" aria-label="Đóng bảng chọn màu" onClick={() => setOpen(false)}>×</button></header>
   <div className="nx-color-popover-body">
    {editableName ? <label className="nx-color-popover-name">Tên màu<input maxLength={80} value={draft.name} list={id + '-names'} placeholder="VD: Đen nhám" onChange={event => { const next = event.target.value; setDraft(previous => ({ ...previous, name: next, hex: colors[next.trim().normalize('NFC').toLocaleLowerCase('vi-VN')] ?? previous.hex })); }} /><datalist id={id + '-names'}>{names.map(item => <option key={item} value={item} />)}</datalist></label> : name && <p className="nx-color-popover-name">{name}</p>}
    <ColorPicker value={draft.hex} onChange={hex => setDraft(previous => ({ ...previous, hex }))} onValidityChange={setValid} showAlpha={false} disabled={disabled} label={label} />
   </div>
   <footer className="nx-color-popover-footer"><button type="button" onClick={() => setOpen(false)}>Hủy</button><button type="button" className="nx-color-popover-apply" disabled={disabled || !valid || (editableName && !draft.name.trim())} onClick={() => { if (!disabled && valid) { onApply(draft.hex, draft.name.trim()); setOpen(false); } }}>Áp dụng</button></footer>
  </div>}
 </div>;
}
