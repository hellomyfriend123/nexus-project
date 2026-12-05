package com.nexus.integration.auction;

import com.nexus.auction.service.AuctionSettlementService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class AuctionFulfillmentScheduler {

    private static final Logger log = LoggerFactory.getLogger(AuctionFulfillmentScheduler.class);

    private final AuctionSettlementService settlementService;
    private final AuctionFulfillmentProcessor processor;

    public AuctionFulfillmentScheduler(
            AuctionSettlementService settlementService,
            AuctionFulfillmentProcessor processor) {
        this.settlementService = settlementService;
        this.processor = processor;
    }

    @Scheduled(fixedDelayString = "${nexus.auction.fulfillment-interval-ms:15000}")
    public void processWonAuctions() {
        settlementService.findWonSettlementsPendingFulfillment().forEach(settlement -> {
            try {
                processor.process(settlement.getId());
            } catch (RuntimeException ex) {
                log.error("Không thể tạo đơn/vận đơn cho phiên đấu giá {}. Sẽ thử lại ở lần chạy sau.",
                        settlement.getAuctionId(), ex);
            }
        });
    }
}
