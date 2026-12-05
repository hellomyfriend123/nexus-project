package com.nexus.app.integration.auction;

import com.nexus.common.api.PageResponse;
import com.nexus.common.security.SecurityUtils;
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
@RequestMapping("/api/v1/seller/auction/auctions")
@Tag(name = "Auction — Seller", description = "Thông tin đấu giá dành riêng cho seller")
public class SellerAuctionBidController {

    private final AuctionBidHistoryService auctionBidHistoryService;

    public SellerAuctionBidController(AuctionBidHistoryService auctionBidHistoryService) {
        this.auctionBidHistoryService = auctionBidHistoryService;
    }

    @GetMapping("/{id}/bids")
    @PreAuthorize("hasRole('SELLER')")
    @Operation(summary = "Lịch sử bid có tên người trả giá của phiên thuộc seller")
    public PageResponse<SellerAuctionBidResponse> bidHistory(@PathVariable UUID id, Pageable pageable) {
        return auctionBidHistoryService.findBids(SecurityUtils.currentUserId(), id, pageable);
    }
}
