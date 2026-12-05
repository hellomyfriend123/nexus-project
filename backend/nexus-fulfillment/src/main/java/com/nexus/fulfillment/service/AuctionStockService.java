package com.nexus.fulfillment.service;
import com.nexus.fulfillment.entity.*;
import com.nexus.fulfillment.repository.*;
import com.nexus.fulfillment.enums.InventoryStatus;
import com.nexus.common.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
@Service @RequiredArgsConstructor @Transactional
public class AuctionStockService {
 private final SkuRepository skus;
 private final InventoryRepository inventories;
 private final AuctionStockReservationRepository reservations;
 public record Selection(UUID skuId, String code, String name) {}
 public Selection reserve(UUID auctionId, UUID sellerId, UUID productId, UUID skuId) {
  if (skuId == null) throw new BusinessException("Vui lòng chọn phân loại SKU đấu giá");
  Sku sku = skus.lockById(skuId).orElseThrow(() -> new BusinessException("Không tìm thấy SKU"));
  if (!sku.getProductId().equals(productId) || !sku.getSellerId().equals(sellerId)) throw new BusinessException("SKU không thuộc sản phẩm hoặc người bán này");
  if (!sku.isSellingEnabled()) throw new BusinessException("Phân loại đang tạm ngừng bán");
  Inventory row = inventories.lockBySkuId(skuId).stream().filter(i -> i.getAvailableQuantity() != null && i.getAvailableQuantity() > 0).findFirst().orElseThrow(() -> new BusinessException("Phân loại đã hết hàng"));
  row.setAvailableQuantity(row.getAvailableQuantity()-1); status(row); inventories.save(row);
  reservations.save(AuctionStockReservation.builder().auctionId(auctionId).inventoryId(row.getId()).state("HELD").build());
  return new Selection(skuId, sku.getSkuCode(), sku.getName());
 }
 public void release(UUID auctionId) { finish(auctionId, false); }
 public void consume(UUID auctionId) { finish(auctionId, true); }
 private void finish(UUID auctionId, boolean consume) {
  var reservation = reservations.lockByAuctionId(auctionId).orElse(null);
  if (reservation == null || !"HELD".equals(reservation.getState())) return;
  Inventory row = inventories.lockById(reservation.getInventoryId()).orElseThrow(() -> new BusinessException("Không tìm thấy tồn kho đã giữ"));
  if (consume) {
   if (row.getTotalQuantity() == null || row.getTotalQuantity() < 1) throw new BusinessException("Tồn tổng không đủ cho sản phẩm đã giữ");
   row.setTotalQuantity(row.getTotalQuantity()-1);
  } else row.setAvailableQuantity(Math.addExact(row.getAvailableQuantity(),1));
  status(row); inventories.save(row); reservation.setState(consume ? "CONSUMED" : "RELEASED"); reservations.save(reservation);
 }
 private void status(Inventory row) { int n = row.getAvailableQuantity(); row.setStatus(n <= 0 ? InventoryStatus.OUT_OF_STOCK : n <= 5 ? InventoryStatus.LOW_STOCK : InventoryStatus.IN_STOCK); }
 public void verifyAvailable(UUID productId, UUID skuId, int quantity) {
  if (skuId == null) {
   if (!skus.findAllByProductIdOrderByCreatedAtAsc(productId).isEmpty()) throw new BusinessException("Vui lòng chọn SKU để mua sản phẩm");
   return;
  }
  Sku sku = skus.lockById(skuId).orElseThrow(() -> new BusinessException("SKU không còn khả dụng"));
  if (!sku.getProductId().equals(productId)) throw new BusinessException("SKU không thuộc sản phẩm này");
  if (!sku.isSellingEnabled()) throw new BusinessException("Phân loại đang tạm ngừng bán");
  long available = inventories.lockBySkuId(skuId).stream().mapToLong(i -> i.getAvailableQuantity() == null ? 0 : i.getAvailableQuantity()).sum();
  if (quantity <= 0 || quantity > available) throw new BusinessException("Số lượng vượt tồn khả dụng của SKU; một phần hàng có thể đang được giữ cho đấu giá");
 }
}
