import React, { useState, useCallback, useEffect, useMemo, useRef, useId } from 'react';
import Wheel from '@uiw/react-color-wheel';
import ShadeSlider from '@uiw/react-color-shade-slider';
import Alpha from '@uiw/react-color-alpha';
import {
  hsvaToHex,
  hsvaToHexa,
  hexToHsva,
  hsvaToRgba,
  rgbaToHsva,
  type HsvaColor,
} from '@uiw/color-convert';

import './color-picker.css';
export function normalizeHex(raw: string, alpha = false): string | null {
 const hex = raw.trim().replace(/^#/, '');
 if (/^[0-9a-f]{3}$/i.test(hex)) return '#' + [...hex].map(c => c + c).join('').toUpperCase();
 return (alpha ? /^[0-9a-f]{6}([0-9a-f]{2})?$/i : /^[0-9a-f]{6}$/i).test(hex) ? '#' + hex.toUpperCase() : null;
}
const v = (name: string) => `var(--cp-${name})`;

const PANEL_STYLE: React.CSSProperties = {
  width: 280,
  background: v('panel'),
  border: `1px solid ${v('border')}`,
  boxShadow: v('card-shadow'),
  borderRadius: 16,
  padding: 20,
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  alignItems: 'center',
  fontFamily: 'monospace',
};

const SLIDER_RECESS_STYLE: React.CSSProperties = {
  width: '100%',
  borderRadius: 10,
  padding: '6px 8px',
  background: v('bg'),
  boxShadow: `inset 2px 2px 5px ${v('shadow-dark')}, inset -2px -2px 5px ${v('shadow-light')}`,
};

const INPUT_BASE_STYLE: React.CSSProperties = {
  background: v('bg'),
  border: `1px solid ${v('border')}`,
  borderRadius: 6,
  padding: '4px 6px',
  color: v('text'),
  fontFamily: 'monospace',
  fontSize: 12,
  textAlign: 'center',
  transition: 'border-color 0.2s',
};

const TAB_BTN_BASE: React.CSSProperties = {
  padding: '3px 10px',
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 1,
  fontFamily: 'monospace',
  cursor: 'pointer',
  border: 'none',
  borderRadius: 6,
  transition: 'all 0.2s',
};

const TAB_BTN_ACTIVE: React.CSSProperties = {
  ...TAB_BTN_BASE,
  background: v('border'),
  color: v('text'),
};

const TAB_BTN_INACTIVE: React.CSSProperties = {
  ...TAB_BTN_BASE,
  background: 'transparent',
  color: v('text-muted'),
};

const DEFAULT_PRESETS = [
  '#ff795b', '#ff4d6d', '#c77dff', '#4cc9f0', '#06d6a0',
  '#ffd166', '#f72585', '#3a86ff', '#ffffff', '#1a1c21',
];

// Scoped project theme variables are supplied by color-picker.css.
const THEME_VARS = 'nx-color-picker';

export interface ColorPickerProps {
  disabled?: boolean;
  label?: string;
  value?: string;
  onChange?: (hex: string) => void;
  onValidityChange?: (valid: boolean) => void;
  showAlpha?: boolean;
  wheelSize?: number;
  presets?: string[];
  defaultValue?: string;
  className?: string;
}

export function ColorPicker({
  value,
  onChange,
  onValidityChange,
  disabled = false,
  label = 'Chọn màu',
  showAlpha = true,
  wheelSize = 200,
  presets = DEFAULT_PRESETS,
  defaultValue = '#ff795b',
  className = '',
}: ColorPickerProps) {
  const panelRef = useRef<HTMLFieldSetElement>(null);
  const [actualWheelSize, setActualWheelSize] = useState(Math.max(40, Math.min(200, wheelSize)));
  useEffect(() => {
    const panel = panelRef.current; if (!panel) return;
    const update = () => setActualWheelSize(Math.max(40, Math.min(wheelSize, panel.getBoundingClientRect().width - 66)));
    update(); const observer = new ResizeObserver(update); observer.observe(panel); return () => observer.disconnect();
  }, [wheelSize]);
  const errorId = useId();
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [inputError, setInputError] = useState('');
  const [copyError, setCopyError] = useState('');
  const serialize = (color: HsvaColor) => (showAlpha && color.a < 1 ? hsvaToHexa(color) : hsvaToHex(color)).toUpperCase();
  const initial = normalizeHex(value || defaultValue, showAlpha) ?? '#FF795B';
  const [hsva, setHsva] = useState<HsvaColor>(() =>
    hexToHsva(initial)
  );
  const [inputMode, setInputMode] = useState<'hex' | 'rgb'>('hex');
  const [hexInput, setHexInput] = useState(() =>
    initial
  );
  const [rgbInputs, setRgbInputs] = useState(() => {
    const rgba = hsvaToRgba(hexToHsva(initial));
    return { r: String(rgba.r), g: String(rgba.g), b: String(rgba.b), a: String(Math.round(rgba.a * 100)) };
  });
  const [copied, setCopied] = useState(false);
  const validityCallback = useRef(onValidityChange);
  validityCallback.current = onValidityChange;
  useEffect(() => {
    const valid = inputMode === 'hex' ? !!normalizeHex(hexInput, showAlpha) : (['r','g','b'] as const).every(ch => /^\d{1,3}$/.test(rgbInputs[ch]) && Number(rgbInputs[ch]) <= 255) && (!showAlpha || (/^\d{1,3}$/.test(rgbInputs.a) && Number(rgbInputs.a) <= 100));
    validityCallback.current?.(valid);
  }, [hexInput, rgbInputs, inputMode, showAlpha]);
  useEffect(() => () => validityCallback.current?.(true), []);

  useEffect(() => {
    const external = value ? normalizeHex(value, showAlpha) : null;
    if (external && external !== serialize(hsva)) {
      const next = hexToHsva(external);
      setHsva(next);
      setHexInput(external);
      const rgba = hsvaToRgba(next);
      setRgbInputs({ r: String(rgba.r), g: String(rgba.g), b: String(rgba.b), a: String(Math.round(rgba.a * 100)) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, showAlpha]);
  useEffect(() => () => { clearTimeout(copyTimer.current); }, []);

  const commit = useCallback(
    (next: HsvaColor) => {
      if (disabled) return;
      if (!showAlpha) next = { ...next, a: 1 };
      setInputError(''); setCopyError('');
      setHsva(next);
      const hex = serialize(next);
      setHexInput(hex.toUpperCase());
      const rgba = hsvaToRgba(next);
      setRgbInputs({ r: String(rgba.r), g: String(rgba.g), b: String(rgba.b), a: String(Math.round(rgba.a * 100)) });
      onChange?.(hex);
    },
    [onChange, disabled, showAlpha]
  );

  const commitHex = useCallback(() => {
    const cleaned = normalizeHex(hexInput, showAlpha);
    if (cleaned) commit(hexToHsva(cleaned));
    else setInputError(showAlpha ? 'Nhập HEX dạng #RGB, #RRGGBB hoặc #RRGGBBAA.' : 'Nhập HEX dạng #RGB hoặc #RRGGBB.');
  }, [hexInput, showAlpha, commit]);

  const commitRgb = useCallback(() => {
    if ((['r','g','b'] as const).some(ch => !/^\d{1,3}$/.test(rgbInputs[ch]) || Number(rgbInputs[ch]) > 255) || (showAlpha && (!/^\d{1,3}$/.test(rgbInputs.a) || Number(rgbInputs.a) > 100))) { setInputError('RGB từ 0 đến 255; độ trong suốt từ 0 đến 100%.'); return; }
    const r = Math.min(255, Math.max(0, parseInt(rgbInputs.r) || 0));
    const g = Math.min(255, Math.max(0, parseInt(rgbInputs.g) || 0));
    const b = Math.min(255, Math.max(0, parseInt(rgbInputs.b) || 0));
    const a = Math.min(100, Math.max(0, parseInt(rgbInputs.a) || 0)) / 100;
    commit(rgbaToHsva({ r, g, b, a }));
  }, [rgbInputs, showAlpha, commit]);

  const currentHex = serialize(hsva);

  const copyToClipboard = useCallback(async () => {
    const rgba = hsvaToRgba(hsva);
    let text: string;
    if (inputMode === 'hex') {
      text = currentHex.toUpperCase();
    } else if (rgba.a < 1) {
      text = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${Math.round(rgba.a * 100) / 100})`;
    } else {
      text = `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;
    }
    try { await navigator.clipboard.writeText(text); setCopied(true); setCopyError(''); clearTimeout(copyTimer.current); copyTimer.current = setTimeout(() => setCopied(false), 1500); }
    catch { setCopyError('Không thể sao chép màu. Bạn có thể sao chép trực tiếp từ ô nhập.'); }
  }, [currentHex, hsva, inputMode]);

  const wheelRecess = useMemo<React.CSSProperties>(() => ({
    width: actualWheelSize + 24,
    height: actualWheelSize + 24,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: v('bg'),
    boxShadow: `inset 3px 3px 8px ${v('shadow-dark')}, inset -3px -3px 8px ${v('shadow-light')}`,
  }), [actualWheelSize]);

  return (
    <fieldset ref={panelRef} disabled={disabled} aria-label={label} className={`${THEME_VARS} ${className}`} style={{ ...PANEL_STYLE, minWidth: 0, maxWidth: '100%', margin: 0 }} >
      <div style={wheelRecess}>
        <Wheel
          color={hsva}
          onChange={(color) => commit({ ...color.hsva })}
          width={actualWheelSize}
          height={actualWheelSize}
        />
      </div>

      <div style={SLIDER_RECESS_STYLE}>
        <ShadeSlider
          hsva={hsva}
          tabIndex={disabled ? -1 : 0} role="slider" aria-label="Độ sáng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsva.v)}
          onKeyDown={event => { if (disabled) return; const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]; if (delta) { event.preventDefault(); commit({ ...hsva, v: Math.max(0, Math.min(100, hsva.v + delta)) }); } }}
          onChange={(newShade) => commit({ ...hsva, ...newShade })}
          style={{ width: '100%' }}
        />
      </div>

      {showAlpha && (
        <div style={SLIDER_RECESS_STYLE}>
          <Alpha
            hsva={hsva}
            tabIndex={disabled ? -1 : 0} role="slider" aria-label="Độ trong suốt" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsva.a * 100)}
            onKeyDown={event => { if (disabled) return; const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]; if (delta) { event.preventDefault(); commit({ ...hsva, a: Math.max(0, Math.min(1, hsva.a + delta / 100)) }); } }}
            onChange={(newAlpha) => commit({ ...hsva, ...newAlpha })}
            style={{ width: '100%' }}
          />
        </div>
      )}

      <div className="nx-color-picker-value-row" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            flexShrink: 0,
            background: currentHex,
            border: `2px solid ${v('border')}`,
            boxShadow: `inset 1px 1px 2px ${v('shadow-dark')}, 2px 2px 5px ${v('shadow-dark')}`,
          }}
        />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {inputMode === 'hex' ? (
            <input
              aria-label="Hex color value"
              style={{ ...INPUT_BASE_STYLE, width: '100%' }}
              value={hexInput}
              onChange={(e) => { setHexInput(e.target.value); setInputError(''); }}
              aria-invalid={!!inputError}
              aria-describedby={inputError ? errorId : undefined}
              onBlur={commitHex}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitHex(); } }}
              spellCheck={false}
              maxLength={9}
            />
          ) : (
            <div style={{ display: 'flex', gap: 4 }}>
              {(showAlpha ? ['r', 'g', 'b', 'a'] as const : ['r', 'g', 'b'] as const).map((ch) => (
                <input
                  key={ch}
                  aria-label={ch === 'a' ? 'Alpha (0-100)' : `${ch === 'r' ? 'Red' : ch === 'g' ? 'Green' : 'Blue'} channel`}
                  style={{ ...INPUT_BASE_STYLE, flex: 1, width: 0 }}
                  value={rgbInputs[ch]}
                  onChange={(e) =>
                    setRgbInputs((p) => ({ ...p, [ch]: e.target.value }))
                  }
                  onBlur={commitRgb}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitRgb(); } }}
                  maxLength={3}
                  placeholder={ch.toUpperCase()}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="Copy color value"
          className="focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/50"
          onClick={copyToClipboard}
          style={{
            flexShrink: 0,
            width: 28,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: v('bg'),
            border: `1px solid ${v('border')}`,
            borderRadius: 6,
            cursor: 'pointer',
            color: copied ? currentHex : v('text-muted'),
            transition: 'color 0.2s',
          }}
        >
          {copied ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          )}
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flexShrink: 0 }}>
          <button
            type="button"
            aria-pressed={inputMode === 'hex'}
            className="focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/50"
            style={inputMode === 'hex' ? TAB_BTN_ACTIVE : TAB_BTN_INACTIVE}
            onClick={() => setInputMode('hex')}
          >
            HEX
          </button>
          <button
            type="button"
            aria-pressed={inputMode === 'rgb'}
            className="focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/50"
            style={inputMode === 'rgb' ? TAB_BTN_ACTIVE : TAB_BTN_INACTIVE}
            onClick={() => setInputMode('rgb')}
          >
            RGB
          </button>
        </div>
      </div>

      {presets.length > 0 && (
        <div style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {presets.filter(preset => normalizeHex(preset, showAlpha)).map((preset) => {
            const isActive = preset.toLowerCase() === currentHex.toLowerCase();
            return (
              <button
                key={preset}
                type="button"
                aria-label={`Select color ${preset}`}
                onClick={() => commit(hexToHsva(preset))}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') commit(hexToHsva(preset)); }}
                className="focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/50"
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  cursor: 'pointer',
                  background: preset,
                  border: 'none',
                  padding: 0,
                  boxShadow: isActive
                    ? `0 0 0 2px ${v('panel')}, 0 0 0 3px ${currentHex}`
                    : `1px 1px 3px ${v('shadow-dark')}`,
                  transition: 'box-shadow 0.15s',
                }}
              />
            );
          })}
        </div>
      )}
      {inputError && <p id={errorId} className="nx-color-picker-error" role="alert">{inputError}</p>}
      {copyError && <p className="nx-color-picker-error" role="status">{copyError}</p>}
    </fieldset>
  );
}
export default ColorPicker;
