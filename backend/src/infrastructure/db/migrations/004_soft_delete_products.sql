ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS products_active_idx ON products(id) WHERE deleted_at IS NULL;
