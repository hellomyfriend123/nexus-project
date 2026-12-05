ALTER TABLE nexus_fulfillment.skus ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
