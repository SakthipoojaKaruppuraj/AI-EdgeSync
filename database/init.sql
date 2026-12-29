
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(150) UNIQUE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    vendor VARCHAR(255),
    category VARCHAR(255),
    product_type VARCHAR(255),
    price NUMERIC(12,2) DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'INR',
    image_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_products_title
ON products USING gin (to_tsvector('english', title));

CREATE INDEX IF NOT EXISTS idx_products_category
ON products(category);
