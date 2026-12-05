package com.nexus.integration;
import com.nexus.catalog.service.ProductDeletionGuard;
import com.nexus.fulfillment.service.SkuDeletionGuard;
import com.nexus.common.exception.BusinessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.util.UUID;
@Component
public class ListingDeletionGuard implements ProductDeletionGuard, SkuDeletionGuard {
 private final JdbcTemplate jdbc;
 public ListingDeletionGuard(JdbcTemplate jdbc) { this.jdbc = jdbc; }
 public void verifySkuDeletion(UUID id) { verify(id, false); }
 public void verifyProductDeletion(UUID id) { verify(id, true); }
 private void verify(UUID id, boolean product) {
  String column = product ? "product_id" : "sku_id";
  Long orders = jdbc.queryForObject("select count(*) from nexus_commerce.order_items i join nexus_commerce.orders o on o.id=i.order_id where i." + column + "=? and o.status in ('PENDING','CONFIRMED','SHIPPING')", Long.class, id);
  if (orders != null && orders > 0) throw new BusinessException("Không thể xóa khi có đơn hàng chưa hoàn tất. Bạn có thể tạm ngừng bán.");
  Long auctions = jdbc.queryForObject("select count(*) from nexus_auction.auctions a where a." + column + "=? and a.status in ('SCHEDULED','ACTIVE')", Long.class, id);
  Long held = jdbc.queryForObject("select count(*) from nexus_fulfillment.auction_stock_reservations r join nexus_fulfillment.inventories i on i.id=r.inventory_id join nexus_fulfillment.skus s on s.id=i.sku_id where " + (product ? "s.product_id" : "s.id") + "=? and r.state='HELD'", Long.class, id);
  if ((auctions != null && auctions > 0) || (held != null && held > 0)) throw new BusinessException("Không thể xóa khi phân loại đang có phiên đấu giá hoặc hàng đang được giữ cho đấu giá.");
 }
}
