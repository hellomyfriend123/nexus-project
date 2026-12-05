package com.nexus.fulfillment.entity;
import com.nexus.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;
import java.util.UUID;
@Entity @Table(name="auction_stock_reservations", schema="nexus_fulfillment")
@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class AuctionStockReservation extends BaseEntity {
 @Column(name="auction_id", nullable=false, unique=true) private UUID auctionId;
 @Column(name="inventory_id", nullable=false) private UUID inventoryId;
 @Column(name="state", nullable=false, length=20) private String state;
}
