import { SUPPORTED_ATTRIBUTES, findSupportedAttribute, type SupportedAttribute } from '../../../shared/constants/supportedAttributes';

export default function AttributeSuggestions({ names, onPick }: { names: string[]; onPick: (attribute: SupportedAttribute) => void }) {
  const chosen = new Set(names.map(name => findSupportedAttribute(name)?.code).filter(Boolean));
  const full = names.length >= 6 && names.every(name => name.trim());
  return <div className="nx-listing-attribute-suggestions" role="group" aria-label="Thuộc tính gợi ý">
    <p className="nx-listing-attribute-suggestions-title">Thuộc tính gợi ý</p>
    <div className="nx-listing-attribute-suggestions-actions">{SUPPORTED_ATTRIBUTES.map(attribute => {
      const added = chosen.has(attribute.code);
      return <button type="button" key={attribute.code} disabled={added || full} aria-label={(added ? 'Đã thêm ' : 'Thêm thuộc tính ') + attribute.label} onClick={() => onPick(attribute)}><span aria-hidden="true">{added ? '✓' : '+'}</span> {attribute.label}</button>;
    })}</div>
    <p className="nx-listing-field-hint">Chọn gợi ý để nhập giá trị. Bạn vẫn có thể thêm thuộc tính riêng. Tối đa 6 thuộc tính.</p>
  </div>;
}
