package com.nexus.catalog.dto.seller;
import jakarta.validation.constraints.NotNull;
public record UpdateSellingRequest(@NotNull Boolean sellingEnabled) {}
