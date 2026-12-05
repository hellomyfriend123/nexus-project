import type { AuctionDraft, CreateAuctionRequest } from '../types/createAuction';
export function auctionTimes(draft: AuctionDraft, now = new Date()) {
  const start = draft.startNow ? new Date(now) : new Date(`${draft.startDate}T${draft.startTime}`);
  const end = new Date(start.getTime() + Number(draft.duration) * 86400000);
  return { start, end };
}
export function auctionFieldErrors(draft: AuctionDraft, now = new Date()): Partial<Record<keyof AuctionDraft, string>> {
  const errors: Partial<Record<keyof AuctionDraft, string>> = {};
  if (!draft.productId) errors.productId = 'Vui lòng chọn sản phẩm đấu giá.';
  if (!draft.skuId) errors.skuId = 'Vui lòng chọn phân loại SKU đấu giá.';
  const price = Number(draft.startingPrice);
  if (!Number.isFinite(price) || price <= 0) errors.startingPrice = 'Giá khởi điểm phải là số hữu hạn lớn hơn 0.';
  else if (!/^\d+(\.\d{1,2})?$/.test(draft.startingPrice.trim())) errors.startingPrice = 'Giá khởi điểm tối đa 2 chữ số thập phân.';
  else if (!Number.isSafeInteger(Math.round(price * 100))) errors.startingPrice = 'Giá khởi điểm vượt giới hạn xử lý chính xác của giao diện.';
  const { start, end } = auctionTimes(draft, now);
  if (!Number.isFinite(start.getTime())) errors.startDate = 'Vui lòng chọn ngày và giờ bắt đầu hợp lệ.';
  else if (!draft.startNow && start.getTime() <= now.getTime()) errors.startDate = 'Thời gian bắt đầu phải ở tương lai.';
  if (!Number.isInteger(Number(draft.duration)) || Number(draft.duration) <= 0 || (Number.isFinite(start.getTime()) && !Number.isFinite(end.getTime()))) errors.duration = 'Thời lượng đấu giá phải là số ngày nguyên lớn hơn 0.';
  return errors;
}
export function validateAuction(draft: AuctionDraft, now = new Date()): string[] {
  return Object.values(auctionFieldErrors(draft, now));
}
export function buildAuctionRequest(draft: AuctionDraft, now = new Date()): CreateAuctionRequest {
  const errors = validateAuction(draft, now);
  if (errors.length) throw new Error(errors.join(' '));
  const { start, end } = auctionTimes(draft, now);
  return { productId: draft.productId, skuId: draft.skuId, startingPrice: Number(draft.startingPrice), startTime: start.toISOString(), endTime: end.toISOString() };
}
