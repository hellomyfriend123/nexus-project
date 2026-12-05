import { Link } from 'react-router-dom';

export interface InventoryOverviewProps {
  onAddProduct?: () => void;
}

export default function InventoryOverview({ onAddProduct }: InventoryOverviewProps) {
  return <div className="nx-stock-heading" style={{ justifyContent: 'flex-end' }}>{onAddProduct ? <button type="button" className="nx-stock-button nx-seller-primary" onClick={onAddProduct}><i className="bi bi-plus-lg" aria-hidden="true" />Thêm sản phẩm</button> : <Link className="nx-stock-button nx-seller-primary" to="/seller/products/new"><i className="bi bi-plus-lg" aria-hidden="true" />Thêm sản phẩm</Link>}</div>;
}
