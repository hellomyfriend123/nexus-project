import { findSupportedAttribute } from '../../constants/supportedAttributes';
import { useEffect, useId, useState } from 'react';
import type { VariantAttribute } from '../../utils/variantAttributes';
import './variant-selector.css';

interface Variant { sellingEnabled?: boolean; id: string; attributes?: VariantAttribute[]; available: number }
type Selection = Record<string, string>;
const VISIBLE_GROUP_VALUES = 8;
export function supportsAttributes(variants: Variant[]): boolean {
 const first = variants[0]?.attributes;
 if (!first?.length || new Set(first.map(a => a.optionId)).size !== first.length) return false;
 return variants.every(row => row.attributes?.length === first.length && new Set(row.attributes.map(a => a.optionId)).size === first.length && first.every(a => row.attributes!.some(b => b.optionId === a.optionId && !!b.valueId && !!b.value.trim())));
}
const hexColor = (attribute: VariantAttribute) => /^#[0-9a-f]{6}$/i.test(attribute.colorHex ?? '') ? attribute.colorHex! : null;

export default function VariantSelector({ variants, value, onChange }: { variants: Variant[]; value: string; onChange: (id: string) => void }) {
 const id = useId();
 const [chosen, setChosen] = useState<Selection>({});
 const [expanded, setExpanded] = useState<Set<string>>(new Set());
 const [notice, setNotice] = useState('');
 const options = variants[0]?.attributes ?? [];
 const selected = variants.find(row => row.id === value);
 const matches = (row: Variant, selection: Selection) => Object.entries(selection).every(([optionId, valueId]) => row.attributes?.some(a => a.optionId === optionId && a.valueId === valueId));
 function valuesOf(optionId: string) {
  const values = new Map<string, VariantAttribute>();
  for (const row of variants) for (const a of row.attributes ?? []) if (a.optionId === optionId && (!values.has(a.valueId) || (!hexColor(values.get(a.valueId)!) && hexColor(a)))) values.set(a.valueId, a);
  return [...values.values()];
 }
 function withSingleValues(selection: Selection): Selection {
  const next = { ...selection };
  for (const option of options) {
   const values = valuesOf(option.optionId);
   if (next[option.optionId] || values.length !== 1) continue;
   const candidate = { ...next, [option.optionId]: values[0].valueId };
   if (variants.some(row => row.available > 0 && matches(row, candidate))) next[option.optionId] = values[0].valueId;
  }
  return next;
 }
 const seed: Selection = selected?.attributes
  ? Object.fromEntries(selected.attributes.map(a => [a.optionId, a.valueId]))
  : Object.fromEntries(Object.entries(chosen).filter(([optionId, valueId]) => options.some(option => option.optionId === optionId) && valuesOf(optionId).some(attribute => attribute.valueId === valueId)));
 const current = withSingleValues(seed);
 const automaticId = options.length > 0 && options.every(option => current[option.optionId])
  ? variants.find(row => row.available > 0 && matches(row, current))?.id
  : undefined;
 useEffect(() => {
  if (!value && automaticId) onChange(automaticId);
 }, [value, automaticId, onChange]);
 function choose(index: number, valueId: string) {
  const next: Selection = {};
  for (const prior of options.slice(0,index)) if (current[prior.optionId]) next[prior.optionId] = current[prior.optionId];
  if (valueId) next[options[index].optionId] = valueId;
  const cleared: string[] = [];
  // Preserve later choices whenever the combination is still offered, including sold-out SKUs.
  for (const option of options.slice(index + 1)) {
   const previous = current[option.optionId];
   if (!previous) continue;
   const candidate = { ...next, [option.optionId]: previous };
   if (variants.some(row => matches(row,candidate))) next[option.optionId] = previous;
   else cleared.push(option.optionName.toLocaleLowerCase('vi-VN'));
  }
  const resolved = withSingleValues(next);
  setChosen(resolved);
  setNotice(cleared.length ? 'Vui lòng chọn lại ' + cleared.join(', ') + ' vì tổ hợp trước không được bán.' : '');
  const exact = options.every(option => resolved[option.optionId]) ? variants.find(row => matches(row,resolved)) : undefined;
  onChange(exact?.id ?? '');
 }
 function availability(index: number, attribute: VariantAttribute) {
  const selection: Selection = { [attribute.optionId]: attribute.valueId };
  for (const prior of options.slice(0,index)) if (current[prior.optionId]) selection[prior.optionId] = current[prior.optionId];
  const offered = variants.filter(row => matches(row,selection));
  return !offered.length ? 'missing' : offered.some(row => row.available > 0) ? 'available' : offered.every(row => row.sellingEnabled === false) ? 'paused' : 'out';
 }
 const pending = options.filter(option => !current[option.optionId]).map(option => option.optionName.toLocaleLowerCase('vi-VN'));
 return <div className="nx-variant-selector">
  {options.map((option,index) => {
   const values = valuesOf(option.optionId);
   const type = findSupportedAttribute(option.optionName)?.code;
   const grouped = !!type;
   const isExpanded = expanded.has(option.optionId);
   const visible = isExpanded ? values : values.filter((a,i) => i < VISIBLE_GROUP_VALUES || a.valueId === current[option.optionId]);
   if (!grouped) return <label key={option.optionId} htmlFor={id + index}><span>{option.optionName}</span><select id={id + index} value={current[option.optionId] ?? ''} onChange={event => choose(index,event.target.value)}><option value="">Chọn {option.optionName.toLocaleLowerCase('vi-VN')}</option>{values.map(a => {
    const state = availability(index,a);
    return <option key={a.valueId} value={a.valueId} disabled={state !== 'available'}>{a.value}{state === 'missing' ? ' — Không có phân loại này' : state === 'paused' ? ' — Tạm ngừng bán' : state === 'out' ? ' — Hết hàng' : ''}</option>;
   })}</select></label>;
   return <fieldset className="nx-variant-group" key={option.optionId}>
    <legend className="nx-variant-sr">{option.optionName}</legend>
    <div className="nx-variant-row">
    <div className="nx-variant-row-label" aria-hidden="true">{option.optionName}</div>
    <div className="nx-variant-row-body">
    <div className="nx-variant-choices" id={id + '-choices-' + index}>{visible.map(a => {
     const state = availability(index,a);
     const isColor = type === 'color';
     const color = isColor ? hexColor(a) : null;
     const colorHint = isColor && !color ? ' — Chưa chọn màu hiển thị' : '';
     const reason = state === 'missing' ? 'Không có phân loại này' : state === 'paused' ? 'Tạm ngừng bán' : state === 'out' ? 'Hết hàng' : '';
     return <label key={a.valueId} className="nx-variant-choice" data-selected={current[option.optionId] === a.valueId} data-state={state} data-color={isColor} data-color-missing={isColor && !color} title={a.value + colorHint + (reason ? ' — ' + reason : '')}>
      <input type="radio" name={id + option.optionId} checked={current[option.optionId] === a.valueId} value={a.valueId} disabled={state !== 'available'} onChange={() => choose(index,a.valueId)} />
      <span className="nx-variant-choice-face" data-wide={!isColor && a.value.length > 4} style={color ? { backgroundColor: color } : undefined} aria-hidden="true">{isColor ? '' : a.value}</span>
      {reason && <span className="nx-variant-choice-reason" aria-hidden="true">{reason}</span>}
      <span className="nx-variant-sr">{a.value}{colorHint}{reason ? ', ' + reason : ''}</span>
     </label>;
    })}</div>
    <div className="nx-variant-group-actions">
     {values.length > VISIBLE_GROUP_VALUES && (isExpanded || visible.length < values.length) && <button type="button" aria-expanded={isExpanded} aria-controls={id + '-choices-' + index} onClick={() => setExpanded(previous => { const next = new Set(previous); if (isExpanded) next.delete(option.optionId); else next.add(option.optionId); return next; })}>{isExpanded ? 'Thu gọn' : 'Xem thêm (' + (values.length - visible.length) + ')'}</button>}
    </div>
    </div>
    </div>
   </fieldset>;
  })}
  {pending.length > 0 && <p className="nx-variant-selection-hint" role="status">Chọn {pending.join(', ')} để tiếp tục.</p>}
  {notice && <p className="nx-variant-selection-hint" role="status">{notice}</p>}
 </div>;
}
