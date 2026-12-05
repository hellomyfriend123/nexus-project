package com.nexus.fulfillment.dto.common;
import java.util.UUID;
/** Stable option/value identity with optional opaque color metadata. */
public record VariantAttribute(UUID optionId, String optionName, UUID valueId, String value, String colorHex) {
    public VariantAttribute(UUID optionId, String optionName, UUID valueId, String value) { this(optionId, optionName, valueId, value, null); }
}
