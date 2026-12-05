import type { CreateListingState } from '../hooks/useCreateListing';

export default function ListingBasicInfo({ hub }: { hub: CreateListingState }) {
  return <div className="nx-listing-basic-fields">
    <div>
      <label htmlFor="listing-title" className="nx-listing-label">Tên sản phẩm <em>*</em></label>
      <div className="nx-listing-input-wrap"><input id="listing-title" required maxLength={hub.titleMax} value={hub.draft.title} placeholder="VD: Áo khoác Hoodie Nexus" aria-describedby="listing-title-help" onChange={event => hub.updateDraft('title', event.target.value)} /><span className="nx-listing-counter">{hub.titleLength}/{hub.titleMax}</span></div>
    </div>
    <div>
      <label htmlFor="listing-category" className="nx-listing-label">Danh mục <em>*</em></label>
      <div className="nx-listing-select"><select id="listing-category" required value={hub.category} onChange={event => hub.setCategory(event.target.value)}><option value="">Chọn danh mục phù hợp</option>{hub.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
    </div>
  </div>;
}
