import type { ReactNode } from 'react';
import type { SkuChoice } from './SkuPicker';
export interface VariantCardsProps {
  variants: SkuChoice[];
  labelledBy: string;
  renderChoice: (row: SkuChoice) => ReactNode;
}
export default function VariantCards({ variants, labelledBy, renderChoice }: VariantCardsProps) {
  return <div className="nx-sku-picker__choices" role="radiogroup" aria-labelledby={labelledBy}>{variants.map(renderChoice)}</div>;
}
