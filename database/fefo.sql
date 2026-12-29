
-- 1. Inventory batches with expiry dates
CREATE TABLE IF NOT EXISTS inventory_batches (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id),
    batch_code VARCHAR(60) UNIQUE NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    reserved_quantity INTEGER NOT NULL DEFAULT 0
        CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity),
    expiry_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_batches_fefo
ON inventory_batches(product_id, expiry_date);

-- 2. Track which batches are reserved for each order item
CREATE TABLE IF NOT EXISTS order_item_batches (
    id SERIAL PRIMARY KEY,
    order_item_id INTEGER NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
    batch_id INTEGER NOT NULL REFERENCES inventory_batches(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);

-- 3. Picking tasks for future AMR allocation
CREATE TABLE IF NOT EXISTS picking_tasks (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id),
    task_number VARCHAR(60) UNIQUE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    assigned_robot VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_picking_tasks_status
ON picking_tasks(status);

-- 4. Seed three demo batches per product.
-- Existing product stock is divided across three batches.
INSERT INTO inventory_batches
    (product_id, batch_code, quantity, reserved_quantity, expiry_date)
SELECT
    p.id,
    'BATCH-' || p.id || '-A',
    20,
    0,
    CURRENT_DATE + INTERVAL '30 days'
FROM products p
WHERE NOT EXISTS (
    SELECT 1 FROM inventory_batches b WHERE b.product_id = p.id
);

INSERT INTO inventory_batches
    (product_id, batch_code, quantity, reserved_quantity, expiry_date)
SELECT
    p.id,
    'BATCH-' || p.id || '-B',
    20,
    0,
    CURRENT_DATE + INTERVAL '90 days'
FROM products p
WHERE NOT EXISTS (
    SELECT 1 FROM inventory_batches b
    WHERE b.product_id = p.id
    AND b.batch_code = 'BATCH-' || p.id || '-B'
);

INSERT INTO inventory_batches
    (product_id, batch_code, quantity, reserved_quantity, expiry_date)
SELECT
    p.id,
    'BATCH-' || p.id || '-C',
    10,
    0,
    CURRENT_DATE + INTERVAL '180 days'
FROM products p
WHERE NOT EXISTS (
    SELECT 1 FROM inventory_batches b
    WHERE b.product_id = p.id
    AND b.batch_code = 'BATCH-' || p.id || '-C'
);
