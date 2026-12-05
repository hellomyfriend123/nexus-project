import type { InventoryState } from '../hooks/useInventory';
import SellerListFilters from '../../seller-hub/components/SellerListFilters';

export default function InventoryFilters({ hub }: { hub: InventoryState }) {
  const categories = [...new Map(hub.products.filter(product => product.categoryId).map(product => [product.categoryId, product.category])).entries()];
  return (
    <SellerListFilters inventory label="Bộ lọc sản phẩm" query={hub.query} onQueryChange={hub.setQuery}
      searchLabel="Tìm tên sản phẩm hoặc SKU">
      <select aria-label="Danh mục" value={hub.category} onChange={event => hub.setCategory(event.target.value)}>
        <option value="all">Tất cả danh mục</option>
        {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <select aria-label="Trạng thái sản phẩm" value={hub.productStatus} onChange={event => hub.setProductStatus(event.target.value)}>
        <option value="all">Tất cả trạng thái</option>
        <option value="ACTIVE">Đang bán</option>
        <option value="PAUSED">Tạm ngừng bán</option>
        <option value="DRAFT">Bản nháp</option>
        <option value="INACTIVE">Ngừng kinh doanh</option>
      </select>
      <select aria-label="Tình trạng tồn kho" value={hub.tab} onChange={event => hub.setTab(event.target.value)}>
        <option value="all">Tất cả tồn kho</option>
        <option value="listed">Còn hàng</option>
        <option value="low">Sắp hết hàng (1–5)</option>
        <option value="out">Hết hàng</option>
      </select>
      <select aria-label="Sắp xếp sản phẩm" value={hub.sort} onChange={event => hub.setSort(event.target.value)}>
        <option value="name">Tên A–Z</option>
        <option value="price-asc">Giá thấp đến cao</option>
        <option value="price-desc">Giá cao đến thấp</option>
        <option value="stock">Tồn kho ít nhất</option>
      </select>
    </SellerListFilters>
  );
}
