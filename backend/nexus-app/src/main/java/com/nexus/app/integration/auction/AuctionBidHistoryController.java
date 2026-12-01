package com.nexus.app.integration.auction;

import com.nexus.common.api.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auction/auctions")
@Tag(name = "Auction — Common", description = "Lịch sử bid có tên hiển thị công khai đã ẩn danh")
public class AuctionBidHistoryController {

    private final AuctionBidHistoryService auctionBidHistoryService;

    public AuctionBidHistoryController(AuctionBidHistoryService auctionBidHistoryService) {
        this.auctionBidHistoryService = auctionBidHistoryService;
    }

    @GetMapping("/{id}/bid-history")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Lịch sử bid với bí danh người đặt giá, số tiền, thời gian và bid cao nhất")
    public PageResponse<PublicAuctionBidResponse> bidHistory(@PathVariable UUID id, Pageable pageable) {
        return auctionBidHistoryService.findPublicBids(id, pageable);
    }
}
