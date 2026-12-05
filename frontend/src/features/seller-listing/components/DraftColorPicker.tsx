import { useState } from 'react';
import ColorPickerPopover from '../../../shared/components/ColorPicker/ColorPickerPopover';
import { normalizeOption } from '../../../shared/utils/variantAttributes';

interface Props { names: string[]; colors: Record<string,string>; onSave: (name: string, hex: string) => void; disabled?: boolean; attributeValue?: string }
export default function DraftColorPicker({ names, colors, onSave, disabled, attributeValue }: Props) {
 const [name, setName] = useState('');
 const [hex, setHex] = useState<string>();
 const [saved, setSaved] = useState('');
 if (attributeValue !== undefined) {
  const valueName = attributeValue.trim();
  return <div className="nx-listing-draft-color">
   <ColorPickerPopover name={valueName} value={colors[normalizeOption(valueName)]} disabled={disabled || !valueName} label="Chọn màu" onApply={value => onSave(valueName, value)} />
   <p className="nx-listing-field-hint">{valueName ? 'Tên màu dùng giá trị thuộc tính. Chọn sắc màu rồi nhấn Áp dụng.' : 'Nhập tên màu vào ô Giá trị trước khi chọn sắc màu.'}</p>
  </div>;
 }
 const colorName = name || (names.length === 1 ? names[0] : '');
 const selectedHex = hex ?? colors[normalizeOption(colorName)];
 const existing = names.some(value => normalizeOption(value) === normalizeOption(colorName));
 return <div className="nx-listing-draft-color">
  <div className="nx-listing-draft-color-actions">
   <ColorPickerPopover name={colorName} value={selectedHex} editableName names={names} colors={colors} disabled={disabled} label="Chọn màu" onApply={(value, selectedName) => { setName(selectedName); setHex(value); setSaved(''); }} />
   <button type="button" className="nx-listing-btn" disabled={disabled || !colorName.trim() || !selectedHex} onClick={() => { if (selectedHex) { onSave(colorName.trim(), selectedHex); setSaved('Đã thêm màu ' + colorName.trim()); } }}>{existing ? 'Cập nhật màu' : 'Thêm màu'}</button>
  </div>
  <p className="nx-listing-field-hint">Áp dụng sắc màu trong bảng chọn, sau đó {existing ? 'cập nhật' : 'thêm'} màu vào thuộc tính.</p>
  <p className="nx-listing-field-hint" role="status">{saved}</p>
 </div>;
}
