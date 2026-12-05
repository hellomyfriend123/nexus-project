import { useId } from 'react';
import VariantSelector from '../VariantSelector/VariantSelector';
import type { VariantAttribute } from '../../utils/variantAttributes';
import './sku-picker.css';
import VariantCards from './VariantCards';
import VariantList from './VariantList';
import { chooseVariantLayout } from './variantLayout';

export interface SkuChoice {
  id: string;
  name: string;
  code: string;
  price: number;
  available: number;
  sellingEnabled?: boolean;
  attributes?: VariantAttribute[];
}
interface Props {
  variants: SkuChoice[];
  value: string;
  onChange: (id: string) => void;
  id?: string;
  label?: string;
  priceLabel?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Seller tools show stock counts and codes; storefronts use availability labels. */
  showInventoryDetails?: boolean;
  availabilityLabel?: string;
}
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });

export default function SkuPicker({ variants, value, onChange, id, label = 'Phân loại sản phẩm', priceLabel = 'Giá bán', invalid = false, describedBy, showInventoryDetails = true, availabilityLabel }: Props) {
  const controlId = useId();
  const names = new Map(variants.map((row, index) => [row.id, row.name.trim() || (showInventoryDetails ? row.code : 'Phân loại ' + (index + 1))]));
  const nameOf = (row: SkuChoice) => names.get(row.id)!;
  const layout = chooseVariantLayout(variants, nameOf);
  function choice(row: SkuChoice) {
    return <label key={row.id} className="nx-sku-picker__choice" data-selected={row.id === value} data-unavailable={row.available < 1}>
      <input type="radio" name={controlId} value={row.id} checked={row.id === value} disabled={row.available < 1} onChange={() => onChange(row.id)} />
      <span className="nx-sku-picker__identity"><strong>{nameOf(row)}</strong>{showInventoryDetails && <small>{row.code}</small>}<span className="nx-sku-picker__stock">{row.sellingEnabled === false ? 'Tạm ngừng bán' : availabilityLabel ?? (row.available > 0 ? showInventoryDetails ? 'Còn ' + row.available + ' sản phẩm' : 'Còn hàng' : 'Hết hàng')}</span></span>
      <span className="nx-sku-picker__price"><small>{priceLabel}</small><strong>{money.format(row.price)}</strong></span>
    </label>;
  }
  return <div id={id} className="nx-sku-picker" role="group" tabIndex={-1} aria-label={label} aria-invalid={invalid} aria-describedby={describedBy} data-layout={layout}>
    {layout === 'attributes' ? <VariantSelector variants={variants} value={value} onChange={onChange} /> : <>
      <span className="nx-sku-picker__label" id={controlId + '-label'}>{label}</span>
      {layout === 'list' ? <VariantList variants={variants} value={value} controlId={controlId} labelledBy={controlId + '-label'} nameOf={nameOf} showInventoryDetails={showInventoryDetails} renderChoice={choice} /> : <VariantCards variants={variants} labelledBy={controlId + '-label'} renderChoice={choice} />}
    </>}
  </div>;
}
