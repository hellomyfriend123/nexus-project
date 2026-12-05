package com.nexus.app.integration.auction;

import com.nexus.auction.dto.common.AuctionResponse;
import com.nexus.auction.dto.common.BidResponse;
import com.nexus.auction.service.AuctionService;
import com.nexus.auction.service.BidService;
import com.nexus.common.api.PageResponse;
import com.nexus.common.exception.ForbiddenOperationException;
import com.nexus.user.service.UserService;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AuctionBidHistoryService {

    private static final String UNKNOWN_BIDDER = "Người dùng không xác định";

    private final AuctionService auctionService;
    private final BidService bidService;
    private final UserService userService;

    public AuctionBidHistoryService(AuctionService auctionService, BidService bidService, UserService userService) {
        this.auctionService = auctionService;
        this.bidService = bidService;
        this.userService = userService;
    }

    public PageResponse<SellerAuctionBidResponse> findBids(UUID sellerId, UUID auctionId, Pageable pageable) {
        AuctionResponse auction = auctionService.getById(auctionId);
        if (!sellerId.equals(auction.sellerId())) {
            throw new ForbiddenOperationException("Bạn chỉ được xem lịch sử trả giá của phiên đấu giá của mình");
        }

        PageResponse<BidResponse> bids = bidService.findAcceptedBids(auctionId, pageable);
        Set<UUID> bidderIds = bids.content().stream()
                .map(BidResponse::bidderId)
                .collect(Collectors.toSet());
        Map<UUID, String> bidderNames = userService.findBidderDisplayNames(bidderIds);

        List<SellerAuctionBidResponse> content = bids.content().stream()
                .map(bid -> new SellerAuctionBidResponse(
                        bid.id(),
                        bid.auctionId(),
                        bid.bidderId(),
                        bidderNames.getOrDefault(bid.bidderId(), UNKNOWN_BIDDER),
                        bid.amount(),
                        bid.status(),
                        bid.placedAt(),
                        bid.bidderId().equals(auction.highestBidderId())
                                && bid.amount().compareTo(auction.currentPrice()) == 0))
                .toList();

        return new PageResponse<>(content, bids.page(), bids.size(), bids.totalElements(),
                bids.totalPages(), bids.first(), bids.last());
    }

    public PageResponse<PublicAuctionBidResponse> findPublicBids(UUID auctionId, Pageable pageable) {
        AuctionResponse auction = auctionService.getById(auctionId);
        PageResponse<BidResponse> bids = bidService.findAcceptedBids(auctionId, pageable);
        Set<UUID> bidderIds = bids.content().stream()
                .map(BidResponse::bidderId)
                .collect(Collectors.toSet());
        Map<UUID, String> bidderNames = userService.findBidderDisplayNames(bidderIds);

        List<PublicAuctionBidResponse> content = bids.content().stream()
                .map(bid -> new PublicAuctionBidResponse(
                        bid.id(),
                        bid.auctionId(),
                        bid.bidderId(),
                        maskName(bidderNames.get(bid.bidderId())),
                        bid.amount(),
                        bid.status(),
                        bid.placedAt(),
                        bid.bidderId().equals(auction.highestBidderId())
                                && bid.amount().compareTo(auction.currentPrice()) == 0))
                .toList();

        return new PageResponse<>(content, bids.page(), bids.size(), bids.totalElements(),
                bids.totalPages(), bids.first(), bids.last());
    }

    private static String maskName(String name) {
        if (name == null || name.isBlank()) {
            return "Người đấu giá";
        }
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, 1).toUpperCase(Locale.ROOT) + "***";
        }
        String givenNameInitial = parts[parts.length - 1].substring(0, 1).toUpperCase(Locale.ROOT);
        return parts[0] + " " + givenNameInitial + "***";
    }
}
