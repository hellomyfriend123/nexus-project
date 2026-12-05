import ListingColorValues from './ListingColorValues';
import DraftColorPicker from './DraftColorPicker';
import AttributeSuggestions from './AttributeSuggestions';
import { findSupportedAttribute, type SupportedAttribute } from '../../../shared/constants/supportedAttributes';
import { useId, useRef, useState } from 'react';
import type { CreateListingState } from '../hooks/useCreateListing';
import { attributesFor, normalizeOption, variantLabel, type VariantAttribute } from '../../../shared/utils/variantAttributes';
import type { ListingVariant } from '../types/createListing';

type OptionDraft = { name: string; values: string; colors?: Record<string,string> };
type PairDraft = { name: string; value: string; colorHex?: string };
const colorValues = (value: string) => [...new Set(value.split(',').map(name => name.trim()).filter(Boolean))];
function knownColors(hub: CreateListingState) {
 return Object.fromEntries(hub.variants.flatMap(row => row.attributes ?? []).filter(a => findSupportedAttribute(a.optionName)?.code === 'color' && a.colorHex).map(a => [normalizeOption(a.value), a.colorHex!]));
}
function suggestedName(hub: CreateListingState, definition: SupportedAttribute) {
  // Reuse the existing product's exact name so its option IDs are not silently remapped.
  return hub.variants.flatMap(row => row.attributes ?? []).find(attribute => findSupportedAttribute(attribute.optionName)?.code === definition.code)?.optionName ?? definition.label;
}
function addSuggestion<T extends { name: string }>(rows: T[], name: string, create: () => T): T[] {
  const definition = findSupportedAttribute(name);
  if (rows.some(row => normalizeOption(row.name) === normalizeOption(name) || (definition && findSupportedAttribute(row.name)?.code === definition.code))) return rows;
  const blank = rows.findIndex(row => !row.name.trim());
  if (blank >= 0) return rows.map((row,index) => index === blank ? { ...row, name } : row);
  return rows.length < 6 ? [...rows, { ...create(), name }] : rows;
}
export default function ListingOptions({ hub }: { hub: CreateListingState }) {
  const fieldsId = useId();
  const editorRef = useRef<HTMLDetailsElement>(null);
  const [options, setOptions] = useState<OptionDraft[]>([{ name: '', values: '' }]);
  const [preview, setPreview] = useState<VariantAttribute[][]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState('');
  function pickSuggestion(definition: SupportedAttribute) {
    const next = addSuggestion(options, suggestedName(hub, definition), () => ({ name: '', values: '' }));
    setOptions(next); setPreview([]); setSelected(new Set()); setError('');
    if (editorRef.current) editorRef.current.open = true;
    const index = next.findIndex(row => findSupportedAttribute(row.name)?.code === definition.code);
    requestAnimationFrame(() => editorRef.current?.querySelectorAll<HTMLInputElement>('[data-attribute-values]')[index]?.focus());
  }
  function build() {
    setError(''); setPreview([]);
    const parsed = options.map(o => ({ name: o.name.trim(), values: [...new Set(o.values.split(',').map(v => v.trim()).filter(Boolean))] }));
    if (parsed.some(o => !o.name || o.name.length > 40 || !o.values.length || o.values.some(v => v.length > 80)) || new Set(parsed.map(o => normalizeOption(o.name))).size !== parsed.length) { setError('Nhập tên thuộc tính khác nhau và các giá trị cách nhau bằng dấu phẩy.'); return; }
    if (parsed.reduce((n,o) => n * o.values.length, 1) > 100) { setError('Tối đa 100 tổ hợp mỗi lần. Hãy thu gọn các giá trị.'); return; }
    let combinations: { name: string; value: string }[][] = [[]];
    for (const option of parsed) combinations = combinations.flatMap(row => option.values.map(value => [...row, { name: option.name, value }]));
    const known = hub.variants.flatMap(row => row.attributes ?? []);
    const rows = combinations.map(row => attributesFor(row, known).map(attribute => {
      if (findSupportedAttribute(attribute.optionName)?.code !== 'color') return attribute;
      const option = options.find(item => normalizeOption(item.name) === normalizeOption(attribute.optionName));
      const colorHex = option?.colors?.[normalizeOption(attribute.value)] ?? attribute.colorHex;
      return colorHex ? { ...attribute, colorHex } : attribute;
    }));
    if (rows.some(row => variantLabel(row).length > 200)) { setError('Tên tổ hợp tối đa 200 ký tự.'); return; }
    setPreview(rows); setSelected(new Set());
  }
  return <div className="nx-listing-attribute-builder"><AttributeSuggestions names={options.map(row => row.name)} onPick={pickSuggestion} /><details ref={editorRef} className="nx-listing-options"><summary>Tạo phân loại từ thuộc tính (màu, kích thước…)</summary><p className="nx-listing-field-hint">Khai báo thuộc tính rồi chọn những tổ hợp thực sự bán. Giá và tồn kho nhập riêng cho từng SKU.</p>
    {options.map((option,index) => <div className="nx-listing-option-fields" key={index}><div className="nx-listing-option-field"><label className="nx-listing-label" htmlFor={fieldsId + '-name-' + index}>Thuộc tính</label><div className="nx-listing-input-wrap"><input id={fieldsId + '-name-' + index} maxLength={40} placeholder="VD: Màu sắc" value={option.name} onChange={event => { setPreview([]); setOptions(rows => rows.map((row,i) => i === index ? { ...row, name: event.target.value } : row)); }} /></div></div><div className="nx-listing-option-field"><label className="nx-listing-label" htmlFor={fieldsId + '-values-' + index}>Các giá trị</label><div className="nx-listing-input-wrap"><input id={fieldsId + '-values-' + index} data-attribute-values placeholder={findSupportedAttribute(option.name)?.valuesPlaceholder ?? "VD: Giá trị 1, Giá trị 2"} value={option.values} onChange={event => { setPreview([]); setOptions(rows => rows.map((row,i) => i === index ? { ...row, values: event.target.value } : row)); }} /></div></div><button type="button" className="nx-listing-btn" disabled={options.length === 1} onClick={() => { setOptions(rows => rows.filter((_,i) => i !== index)); setPreview([]); }}>Bỏ</button>{findSupportedAttribute(option.name)?.code === 'color' && <DraftColorPicker names={colorValues(option.values)} colors={{ ...knownColors(hub), ...option.colors }} disabled={hub.submitting} onSave={(name, hex) => {
      setOptions(rows => rows.map((row,i) => i === index ? { ...row, values: colorValues(row.values).some(value => normalizeOption(value) === normalizeOption(name)) ? row.values : [...colorValues(row.values), name].join(', '), colors: { ...row.colors, [normalizeOption(name)]: hex } } : row));
      setPreview([]); setSelected(new Set());
    }} />}</div>)} 
    <div className="nx-listing-option-actions"><button type="button" className="nx-listing-btn" disabled={options.length >= 6} onClick={() => { setOptions(rows => [...rows,{ name: '', values: '' }]); setPreview([]); }}>Thêm thuộc tính</button><button type="button" className="nx-listing-btn" onClick={build}>Xem tổ hợp</button></div>
    {error && <p className="nx-listing-sku-error" role="alert">{error}</p>}
    {preview.length > 0 && <><div className="nx-listing-combinations">{preview.map((row,index) => <label key={index}><input type="checkbox" checked={selected.has(index)} onChange={event => setSelected(current => { const next = new Set(current); if (event.target.checked) next.add(index); else next.delete(index); return next; })} /> {variantLabel(row)}</label>)}</div><button type="button" className="nx-listing-btn" disabled={!selected.size} onClick={() => { hub.addCombinations(preview.filter((_,i) => selected.has(i))); setPreview([]); }}>Thêm {selected.size} phân loại đã chọn</button></>}
  </details></div>;
}

export function ListingRowAttributes({ hub, row }: { hub: CreateListingState; row: ListingVariant }) {
  const fieldsId = useId();
  const editorRef = useRef<HTMLDetailsElement>(null);
  const [pairs, setPairs] = useState<PairDraft[]>([{ name: '', value: '' }]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const hasAttributes = !!row.attributes?.length;
  function resetDraft() {
    setPairs(row.attributes?.length ? row.attributes.map(a => ({ name: a.optionName, value: a.value, ...(a.colorHex ? { colorHex: a.colorHex } : {}) })) : [{ name: '', value: '' }]);
    setError('');
  }
  function editAttributes() {
    resetDraft(); setEditing(true);
  }
  function clearAttributes() {
    setPairs([]); setError(''); setEditing(true);
  }
  function applyAttributes() {
    if (pairs.some(p => !p.name.trim() || !p.value.trim()) || new Set(pairs.map(p => normalizeOption(p.name))).size !== pairs.length) {
      setError('Nhập đầy đủ tên, giá trị và không trùng thuộc tính.'); return;
    }
    const attributes = attributesFor(pairs, hub.variants.flatMap(v => v.attributes ?? [])).map((attribute,index) => findSupportedAttribute(attribute.optionName)?.code === 'color' && pairs[index].colorHex ? { ...attribute, colorHex: pairs[index].colorHex } : attribute);
    hub.assignAttributes(row.id, attributes);
    setError(''); setEditing(false);
    if (editorRef.current) editorRef.current.open = false;
  }
  if (hasAttributes && !editing) return <>
    <div className="nx-listing-attribute-summary">
      <span>{row.attributes!.map(a => a.optionName + ': ' + a.value).join(' · ')}</span>
      {!row.skuId && <button type="button" className="nx-listing-btn" disabled={hub.submitting} onClick={editAttributes}>Sửa thuộc tính</button>}
      <button type="button" className="nx-listing-btn" disabled={hub.submitting} onClick={clearAttributes}>Xóa tất cả thuộc tính</button>
    </div>
    <ListingColorValues hub={hub} row={row} />
  </>;
  return <details ref={editorRef} className="nx-listing-options" open={editing || undefined}>
    <summary>Gán thuộc tính cho phân loại này</summary>
    <AttributeSuggestions names={pairs.map(pair => pair.name)} onPick={definition => {
      const next = addSuggestion(pairs, suggestedName(hub, definition), () => ({ name: '', value: '' }));
      setPairs(next); setError('');
      const index = next.findIndex(pair => findSupportedAttribute(pair.name)?.code === definition.code);
      requestAnimationFrame(() => editorRef.current?.querySelectorAll<HTMLInputElement>('[data-attribute-value]')[index]?.focus());
    }} />
    {!pairs.length && <p className="nx-listing-field-hint" role="status">Chưa có thuộc tính. Nhấn Áp dụng để xác nhận xóa tất cả thuộc tính.</p>}
    {pairs.map((pair,index) => <div className="nx-listing-option-fields" key={index}>
      <div className="nx-listing-option-field">
        <label className="nx-listing-label" htmlFor={fieldsId + '-name-' + index}>Thuộc tính</label>
        <div className="nx-listing-input-wrap"><input id={fieldsId + '-name-' + index} maxLength={40} placeholder="VD: Màu sắc" value={pair.name} onChange={event => setPairs(rows => rows.map((p,i) => i === index ? { ...p, name: event.target.value } : p))} /></div>
      </div>
      <div className="nx-listing-option-field">
        <label className="nx-listing-label" htmlFor={fieldsId + '-value-' + index}>Giá trị</label>
        <div className="nx-listing-input-wrap"><input id={fieldsId + '-value-' + index} data-attribute-value maxLength={80} placeholder={findSupportedAttribute(pair.name)?.valuePlaceholder ?? "VD: Giá trị thuộc tính"} value={pair.value} onChange={event => setPairs(rows => rows.map((p,i) => i === index ? { ...p, value: event.target.value } : p))} /></div>
      </div>
      <button type="button" className="nx-listing-btn" onClick={() => { setPairs(rows => rows.filter((_,i) => i !== index)); setError(''); }}>Bỏ</button>
      {findSupportedAttribute(pair.name)?.code === 'color' && <DraftColorPicker attributeValue={pair.value} names={pair.value.trim() ? [pair.value.trim()] : []} colors={{ ...knownColors(hub), ...(pair.colorHex ? { [normalizeOption(pair.value)]: pair.colorHex } : {}) }} disabled={hub.submitting} onSave={(value, colorHex) => setPairs(rows => rows.map((item,i) => i === index ? { ...item, value, colorHex } : item))} />}
    </div>)}
    <div className="nx-listing-option-actions">
      {!!pairs.length && <button type="button" className="nx-listing-btn" disabled={hub.submitting} onClick={clearAttributes}>Xóa tất cả thuộc tính</button>}
      <button type="button" className="nx-listing-btn" disabled={pairs.length >= 6 || hub.submitting} onClick={() => setPairs(rows => [...rows,{ name: '', value: '' }])}>Thêm thuộc tính</button>
      <button type="button" className="nx-listing-btn" disabled={hub.submitting} onClick={() => { resetDraft(); setEditing(false); if (editorRef.current) editorRef.current.open = false; }}>Hủy</button>
      <button type="button" className="nx-listing-btn" disabled={hub.submitting} onClick={applyAttributes}>Áp dụng</button>
    </div>
    {error && <p className="nx-listing-sku-error" role="alert">{error}</p>}
  </details>;
}
