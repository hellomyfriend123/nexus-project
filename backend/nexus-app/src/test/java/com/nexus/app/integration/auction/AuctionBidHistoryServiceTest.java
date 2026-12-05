package com.nexus.app.integration.auction;

import com.nexus.auction.dto.common.AuctionResponse;
import com.nexus.auction.dto.common.BidResponse;
import com.nexus.auction.enums.AuctionStatus;
import com.nexus.auction.enums.BidStatus;
import com.nexus.auction.service.AuctionService;
import com.nexus.auction.service.BidService;
import com.nexus.common.api.PageResponse;
import com.nexus.common.exception.ForbiddenOperationException;
import com.nexus.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuctionBidHistoryServiceTest {

    private static final UUID AUCTION_ID = UUID.randomUUID();
    private static final UUID SELLER_ID = UUID.randomUUID();
    private static final UUID OTHER_SELLER_ID = UUID.randomUUID();
    private static final UUID BIDDER_ID = UUID.randomUUID();

    @Mock
    private AuctionService auctionService;

    @Mock
    private BidService bidService;

    @Mock
    private UserService userService;

    @InjectMocks
    private AuctionBidHistoryService service;

    @Test
    void findBids_returnsBidderNamesAndMarksOnlyTheHighestBid() {
        when(auctionService.getById(AUCTION_ID)).thenReturn(auction(SELLER_ID));
        when(bidService.findAcceptedBids(AUCTION_ID, PageRequest.of(0, 10)))
                .thenReturn(PageResponse.of(List.of(
                        bid(UUID.randomUUID(), "200"),
                        bid(UUID.randomUUID(), "100")), 0, 10, 2));
        when(userService.findBidderDisplayNames(Set.of(BIDDER_ID)))
                .thenReturn(Map.of(BIDDER_ID, "Nguyễn Văn A"));

        PageResponse<SellerAuctionBidResponse> result =
                service.findBids(SELLER_ID, AUCTION_ID, PageRequest.of(0, 10));

        assertEquals("Nguyễn Văn A", result.content().get(0).bidderName());
        assertTrue(result.content().get(0).highestBid());
        assertFalse(result.content().get(1).highestBid());
        assertEquals(Instant.parse("2026-01-01T09:30:00Z"), result.content().get(0).placedAt());
        assertEquals(2, result.totalElements());
        org.mockito.Mockito.verify(userService).findBidderDisplayNames(Set.of(BIDDER_ID));
    }

    @Test
    void findBids_rejectsOtherSellersBeforeReadingBidderIdentities() {
        when(auctionService.getById(AUCTION_ID)).thenReturn(auction(OTHER_SELLER_ID));

        assertThrows(ForbiddenOperationException.class,
                () -> service.findBids(SELLER_ID, AUCTION_ID, PageRequest.of(0, 10)));

        verifyNoInteractions(bidService, userService);
    }

    @Test
    void findPublicBids_masksBidderNamesAndMarksTheHighestBid() {
        when(auctionService.getById(AUCTION_ID)).thenReturn(auction(SELLER_ID));
        when(bidService.findAcceptedBids(AUCTION_ID, PageRequest.of(0, 10)))
                .thenReturn(PageResponse.of(List.of(bid(UUID.randomUUID(), "200")), 0, 10, 1));
        when(userService.findBidderDisplayNames(Set.of(BIDDER_ID)))
                .thenReturn(Map.of(BIDDER_ID, "Nguyễn Văn An"));

        PageResponse<PublicAuctionBidResponse> result =
                service.findPublicBids(AUCTION_ID, PageRequest.of(0, 10));

        assertEquals("Nguyễn A***", result.content().get(0).bidderName());
        assertTrue(result.content().get(0).highestBid());
    }

    private static AuctionResponse auction(UUID sellerId) {
        return new AuctionResponse(AUCTION_ID, UUID.randomUUID(), sellerId,
                new BigDecimal("100"), new BigDecimal("200"),
                Instant.parse("2026-01-01T10:00:00Z"), Instant.parse("2026-01-02T10:00:00Z"),
                AuctionStatus.ACTIVE, BIDDER_ID, 2, Instant.parse("2026-01-01T09:00:00Z"),
                Instant.parse("2026-01-01T09:00:00Z"));
    }

    private static BidResponse bid(UUID id, String amount) {
        return new BidResponse(id, AUCTION_ID, BIDDER_ID, new BigDecimal(amount), BidStatus.ACCEPTED,
                Instant.parse("2026-01-01T09:30:00Z"));
    }
}
