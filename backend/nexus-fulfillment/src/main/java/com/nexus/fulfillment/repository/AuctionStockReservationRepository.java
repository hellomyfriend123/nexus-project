package com.nexus.fulfillment.repository;
import com.nexus.fulfillment.entity.AuctionStockReservation;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.*;
public interface AuctionStockReservationRepository extends JpaRepository<AuctionStockReservation,UUID> {
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select r from AuctionStockReservation r where r.auctionId = :id")
 Optional<AuctionStockReservation> lockByAuctionId(@Param("id") UUID id);
 long countByInventoryIdAndState(UUID inventoryId, String state);
}
