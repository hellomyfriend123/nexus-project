import { useState } from 'react';
import VariantCards, { type VariantCardsProps } from './VariantCards';
const normalize = (text: string) => text.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });
interface Props extends VariantCardsProps { controlId: string; value: string; nameOf: (row: import('./SkuPicker').SkuChoice) => string; showInventoryDetails: boolean }
export default function VariantList({ variants, controlId, value, nameOf, showInventoryDetails, renderChoice }: Props) {
 const [query, setQuery] = useState('');
 const searchLabel = showInventoryDetails ? 'Tìm tên phân loại hoặc mã SKU' : 'Tìm phân loại';
 const matches = variants.filter(row => normalize(nameOf(row) + (showInventoryDetails ? ' ' + row.code : '')).includes(normalize(query)));
 const selected = variants.find(row => row.id === value);
 return <>
      {<div className="nx-sku-picker__search"><label htmlFor={controlId + '-search'} className="nx-sku-picker__sr">{searchLabel}</label><input id={controlId + '-search'} type="search" autoComplete="off" value={query} placeholder={searchLabel} onChange={event => setQuery(event.target.value)} />{query && <button type="button" onClick={() => setQuery('')}>Xóa tìm kiếm</button>}</div>}
      {<p className="nx-sku-picker__count" role="status">{matches.length} / {variants.length} phân loại</p>}
      {selected && !matches.some(row => row.id === selected.id) && <p className="nx-sku-picker__selection">Đã chọn: <strong>{nameOf(selected)}</strong> · {money.format(selected.price)}</p>}
      <VariantCards variants={matches} labelledBy={controlId + '-label'} renderChoice={renderChoice} />
      {!matches.length && <p className="nx-sku-picker__empty" role="status">Không tìm thấy phân loại phù hợp. Thử tên khác hoặc xóa tìm kiếm.</p>}
 </>;
}
