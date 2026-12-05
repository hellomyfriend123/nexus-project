import { useRef, useState } from 'react';
import type { CreateListingState } from '../hooks/useCreateListing';
import { LISTING_IMAGE_ACCEPT, MAX_LISTING_IMAGES } from '../services/listingMedia';

export default function ListingMedia({ hub }: { hub: CreateListingState }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const primary = hub.media.find(slot => slot.cover) ?? hub.media[0];
  const canAdd = hub.media.length < MAX_LISTING_IMAGES;
  return <div className="nx-listing-upload" data-dragging={dragging && !hub.submitting}
    onDragOver={event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); if (!hub.submitting) setDragging(true); } }}
    onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={event => { event.preventDefault(); setDragging(false); if (!hub.submitting) hub.addMedia(Array.from(event.dataTransfer.files)); }}>
    <input ref={input} type="file" accept={LISTING_IMAGE_ACCEPT} multiple hidden disabled={hub.submitting} aria-label="Chọn ảnh sản phẩm" aria-describedby="listing-image-help" onChange={event => { hub.addMedia(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
    {primary ? <div className="nx-listing-image-workspace">
      <figure className="nx-listing-primary-preview">
        <div className="nx-listing-primary-frame"><img src={primary.image} alt={'Ảnh bìa: ' + primary.label} /><span>Ảnh bìa</span></div>
        <figcaption title={primary.label}>{primary.label}</figcaption>
      </figure>
      <div className="nx-listing-image-choices">
        <div className="nx-listing-media-grid">
          {hub.media.map((slot, index) => <figure key={slot.id} className="nx-listing-media" data-primary={slot.id === primary.id}>
            <button type="button" className="nx-listing-choose-primary" aria-pressed={slot.id === primary.id} aria-label={'Đặt ảnh ' + (index + 1) + ' làm ảnh bìa: ' + slot.label} title={slot.id === primary.id ? 'Ảnh bìa hiện tại' : 'Đặt làm ảnh bìa'} onClick={() => hub.setPrimaryMedia(slot.id)}>
              <img src={slot.image} alt={slot.label} />
              {slot.id === primary.id && <span className="nx-listing-media-cover">Ảnh bìa</span>}
            </button>
            <button className="nx-listing-remove-image" type="button" aria-label={'Xóa ảnh ' + slot.label} onClick={() => hub.removeMedia(slot.id)}><i className="bi bi-trash" aria-hidden="true" /></button>
          </figure>)}
          {canAdd && <button type="button" className="nx-listing-media-add" onClick={() => input.current?.click()}><i className="bi bi-plus-lg" aria-hidden="true" /><strong>Thêm ảnh</strong></button>}
        </div>
      </div>
    </div> : <button type="button" className="nx-listing-upload-empty" onClick={() => input.current?.click()}>
      <span className="nx-listing-upload-icon"><i className="bi bi-images" aria-hidden="true" /></span>
      <strong>Thêm ảnh sản phẩm</strong>
      <span>Kéo thả ảnh vào đây hoặc bấm để chọn từ máy.</span>
    </button>}
    <p className="nx-listing-field-hint" id="listing-image-help">JPEG, PNG, WebP hoặc GIF · Tối đa 5 MB/ảnh · {hub.media.length}/{MAX_LISTING_IMAGES} ảnh</p>
  </div>;
}
