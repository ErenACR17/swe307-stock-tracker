-- This is an empty migration.
CREATE UNIQUE INDEX uq_low_stock_alerts_open_product ON low_stock_alerts (product_id) WHERE is_resolved = false;
