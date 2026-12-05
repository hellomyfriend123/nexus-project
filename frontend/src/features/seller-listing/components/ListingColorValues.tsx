import ColorPickerPopover from '../../../shared/components/ColorPicker/ColorPickerPopover';
import { findSupportedAttribute } from '../../../shared/constants/supportedAttributes';
import type { CreateListingState } from '../hooks/useCreateListing';
import type { ListingVariant } from '../types/createListing';

export default function ListingColorValues({ hub, row }: { hub: CreateListingState; row: ListingVariant }) {
 const colors = row.attributes?.filter(attribute => findSupportedAttribute(attribute.optionName)?.code === 'color') ?? [];
 return <>{colors.map(attribute => <div className="nx-listing-color-value" key={attribute.valueId}>
  <ColorPickerPopover name={attribute.value} value={attribute.colorHex ?? undefined} disabled={hub.submitting} label="Chọn màu hiển thị" onApply={hex => hub.updateVariantColor(attribute.valueId, hex)} />
  <p className="nx-listing-field-hint">Màu áp dụng cho mọi SKU có cùng giá trị “{attribute.value}”.</p>
 </div>)}</>;
}
