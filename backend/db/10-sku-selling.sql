-- Existing SKUs remain enabled; product-level restrictions still apply.
ALTER TABLE nexus_fulfillment.skus
    ADD COLUMN IF NOT EXISTS selling_enabled BOOLEAN NOT NULL DEFAULT true;
