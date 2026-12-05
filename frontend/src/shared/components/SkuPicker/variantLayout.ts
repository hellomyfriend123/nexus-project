import { supportsAttributes } from '../VariantSelector/VariantSelector';
import type { SkuChoice } from './SkuPicker';
import { findSupportedAttribute } from '../../constants/supportedAttributes';

const MAX_GROUP_VALUES = 20;

export type VariantLayout = 'attributes' | 'cards' | 'list';
export function chooseVariantLayout(variants: SkuChoice[], nameOf: (row: SkuChoice) => string): VariantLayout {
  if (supportsAttributes(variants)) {
    const options = variants[0].attributes!;
    const hasSupportedAttribute = options.some(option => findSupportedAttribute(option.optionName));
    if (hasSupportedAttribute) {
      // Count distinct values in each group, not the total SKU combinations.
      const oversizedGroup = options.some(option => new Set(
        variants.flatMap(row => row.attributes!.filter(attribute => attribute.optionId === option.optionId).map(attribute => attribute.valueId))
      ).size > MAX_GROUP_VALUES);
      return oversizedGroup ? 'list' : 'attributes';
    }
  }
  if (variants.length > 6 || variants.some(row => nameOf(row).length > 48)) return 'list';
  return 'cards';
}
