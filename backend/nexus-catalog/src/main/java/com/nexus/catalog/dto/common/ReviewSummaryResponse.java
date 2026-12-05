package com.nexus.catalog.dto.common;
import java.util.List;
/** Visible product reviews only. Distribution is ordered from five stars to one. */
public record ReviewSummaryResponse(double average, long total, List<Long> distribution) {}
