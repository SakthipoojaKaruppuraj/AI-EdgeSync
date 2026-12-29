ALTER TABLE products
ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 50
CHECK (stock_quantity >= 0);

ALTER TABLE products
ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER NOT NULL DEFAULT 0
CHECK (
    reserved_quantity >= 0
    AND reserved_quantity <= stock_quantity
);

CREATE INDEX IF NOT EXISTS idx_products_stock
ON products(stock_quantity, reserved_quantity);