from datasets import load_dataset, Image
import psycopg2
import os

DB_CONFIG = {
    "host": "localhost",
    "port": 5434,
    "database": "ai_edgesync",
    "user": "edgesync",
    "password": "edgesync123"
}

print("Connecting to Hugging Face dataset...")

ds = load_dataset(
    "Shopify/product-catalogue",
    split="train",
    streaming=True
)

ds = ds.cast_column("product_image", Image(decode=False))
ds = ds.cast_column("image", Image(decode=False))

print("Connecting to PostgreSQL...")

conn = psycopg2.connect(**DB_CONFIG)
cur = conn.cursor()

inserted = 0

for row in ds:
    title = row.get("product_title")

    if not title:
        continue

    description = row.get("product_description") or ""
    vendor = row.get("ground_truth_brand") or "Unknown"
    category = row.get("ground_truth_category") or "Uncategorized"

    cur.execute("""
        INSERT INTO products
        (external_id, title, description, vendor, category, price, currency)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (external_id) DO NOTHING
    """, (
        f"shopify_{inserted + 1}",
        title[:500],
        description,
        vendor,
        category,
        0,
        "INR"
    ))

    inserted += 1

    if inserted % 100 == 0:
        conn.commit()
        print(f"Processed {inserted} products")

    if inserted >= 1000:
        break

conn.commit()
cur.close()
conn.close()

print(f"Import completed. Processed: {inserted} products")