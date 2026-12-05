package com.nexus.commerce.service;

import com.nexus.commerce.dto.internal.CreateAuctionOrderCommand;

import java.util.UUID;

/** Creates an idempotent commerce order for an auction winner. */
public interface AuctionOrderService {

    UUID create(CreateAuctionOrderCommand command);
}
