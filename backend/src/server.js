
const express = require('express');
const cors = require('cors');
const http = require('http');
const { randomUUID } = require('crypto');
const { Server } = require('socket.io');
const pool = require('./db');

require('dotenv').config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*' },
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5001;

// Socket.IO connection
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Helper: publish order updates
function publishOrderUpdate(order) {
  io.emit('orderUpdated', order);
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'AI-EdgeSync backend running' });
});

// Database test
app.get('/api/db-test', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT current_database() AS database'
    );

    res.json({
      status: 'Database connected',
      database: result.rows[0].database,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Database connection failed' });
  }
});

// Get products with search and category filters
app.get('/api/products', async (req, res) => {
  try {
    const { search, category } = req.query;

    let query = 'SELECT * FROM products WHERE 1=1';
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      query += ` AND title ILIKE $${values.length}`;
    }

    if (category) {
      values.push(category);
      query += ` AND category = $${values.length}`;
    }

    query += ' ORDER BY id LIMIT 100';

    const result = await pool.query(query, values);

    res.json({
      count: result.rows.length,
      products: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch products' });
  }
});

// Get categories
app.get('/api/categories', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM products ORDER BY category'
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch categories' });
  }
});

// Get individual product
app.get('/api/products/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM products WHERE id = $1',
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch product' });
  }
});

// Place customer order and reserve stock
app.post('/api/orders', async (req, res) => {
  const {
    customerName,
    phoneNumber,
    deliveryAddress,
    deliveryNotes,
    items,
  } = req.body;

  if (
    !customerName?.trim() ||
    !phoneNumber?.trim() ||
    !deliveryAddress?.trim() ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return res.status(400).json({
      error: 'Customer details and order items are required.',
    });
  }

  const phone = phoneNumber.replace(/\s+/g, '');

  if (!/^\+?\d{7,15}$/.test(phone)) {
    return res.status(400).json({ error: 'Invalid phone number.' });
  }

  const quantityMap = new Map();

  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);

    if (
      !Number.isInteger(productId) ||
      productId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return res.status(400).json({
        error: 'Invalid product ID or quantity.',
      });
    }

    quantityMap.set(
      productId,
      (quantityMap.get(productId) || 0) + quantity
    );
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const aggregatedItems = [...quantityMap.entries()].map(
      ([productId, quantity]) => ({ productId, quantity })
    );

    const productIds = aggregatedItems.map(item => item.productId);

    // Lock products to prevent concurrent overselling
    const productResult = await client.query(
      `SELECT id, title, price, currency,
              stock_quantity, reserved_quantity
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(
      productResult.rows.map(product => [product.id, product])
    );

    if (productMap.size !== productIds.length) {
      throw Object.assign(
        new Error('One or more products were not found.'),
        { statusCode: 400 }
      );
    }

    // Validate stock
    for (const item of aggregatedItems) {
      const product = productMap.get(item.productId);
      const available =
        product.stock_quantity - product.reserved_quantity;

      if (available < item.quantity) {
        throw Object.assign(
          new Error(
            `Insufficient stock for ${product.title}. Available: ${available}`
          ),
          { statusCode: 409 }
        );
      }
    }

    // Create or update customer
    const customerResult = await client.query(
      `INSERT INTO customers (name, phone)
       VALUES ($1, $2)
       ON CONFLICT (phone)
       DO UPDATE SET name = EXCLUDED.name
       RETURNING id, name, phone`,
      [customerName.trim(), phone]
    );

    const customer = customerResult.rows[0];

    let subtotalCents = 0;
    const orderItems = [];

    for (const item of aggregatedItems) {
      const product = productMap.get(item.productId);
      const unitPriceCents = Math.round(Number(product.price) * 100);
      const lineTotalCents = unitPriceCents * item.quantity;

      subtotalCents += lineTotalCents;

      orderItems.push({
        productId: product.id,
        title: product.title,
        quantity: item.quantity,
        unitPrice: (unitPriceCents / 100).toFixed(2),
        lineTotal: (lineTotalCents / 100).toFixed(2),
      });

      // Reserve stock
      await client.query(
        `UPDATE products
         SET reserved_quantity = reserved_quantity + $2
         WHERE id = $1`,
        [product.id, item.quantity]
      );
    }

    const subtotal = (subtotalCents / 100).toFixed(2);
    const shippingFee = '0.00';
    const total = subtotal;
    const currency = productMap.get(productIds[0]).currency || 'INR';

    const orderNumber =
      `ORD-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;

    const orderResult = await client.query(
      `INSERT INTO orders (
        order_number, customer_id, delivery_address,
        delivery_notes, subtotal, shipping_fee,
        total, currency, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING id, order_number, status, created_at, updated_at`,
      [
        orderNumber,
        customer.id,
        deliveryAddress.trim(),
        deliveryNotes?.trim() || null,
        subtotal,
        shippingFee,
        total,
        currency,
        'Order Placed',
      ]
    );

    const order = orderResult.rows[0];

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items (
          order_id, product_id, product_title,
          quantity, unit_price, line_total
        )
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          order.id,
          item.productId,
          item.title,
          item.quantity,
          item.unitPrice,
          item.lineTotal,
        ]
      );
    }

    await client.query('COMMIT');

    const responseOrder = {
      id: order.id,
      orderId: order.order_number,
      status: order.status,
      created_at: order.created_at,
      updated_at: order.updated_at,
      subtotal,
      shippingFee,
      total,
      currency,
      customer: {
        name: customer.name,
        phone: customer.phone,
        address: deliveryAddress.trim(),
      },
      items: orderItems,
    };

    publishOrderUpdate(responseOrder);

    res.status(201).json(responseOrder);

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('Order creation failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.statusCode
        ? error.message
        : 'Unable to create order.',
    });
  } finally {
    client.release();
  }
});

// Retrieve an order with its items
app.get('/api/orders/:id', async (req, res) => {
  try {
    const orderResult = await pool.query(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE o.order_number = $1 OR o.id::text = $1`,
      [req.params.id]
    );

    if (!orderResult.rows.length) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderResult.rows[0];

    const itemsResult = await pool.query(
      `SELECT product_id, product_title, quantity,
              unit_price, line_total
       FROM order_items
       WHERE order_id = $1`,
      [order.id]
    );

    res.json({
      ...order,
      customer: {
        name: order.customer_name,
        phone: order.customer_phone,
        address: order.delivery_address,
      },
      items: itemsResult.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch order.' });
  }
});

// Get all orders (warehouse dashboard)
app.get('/api/orders', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       ORDER BY o.created_at DESC
       LIMIT 200`
    );

    res.json({
      count: result.rows.length,
      orders: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch orders.' });
  }
});

// Cancel order or complete picking
app.patch('/api/orders/:id/status', async (req, res) => {
  const { status } = req.body;

  if (!['Cancelled', 'Picking Completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const orderResult = await client.query(
      `SELECT * FROM orders
       WHERE order_number = $1 OR id::text = $1
       FOR UPDATE`,
      [req.params.id]
    );

    if (!orderResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderResult.rows[0];

    if (order.status !== 'Order Placed') {
      throw Object.assign(
        new Error('Order cannot be updated from its current status.'),
        { statusCode: 409 }
      );
    }

    const itemsResult = await client.query(
      `SELECT product_id, quantity
       FROM order_items
       WHERE order_id = $1
       ORDER BY product_id`,
      [order.id]
    );

    for (const item of itemsResult.rows) {
      const productResult = await client.query(
        `SELECT stock_quantity, reserved_quantity
         FROM products
         WHERE id = $1
         FOR UPDATE`,
        [item.product_id]
      );

      const product = productResult.rows[0];

      if (!product || product.reserved_quantity < item.quantity) {
        throw new Error('Reserved inventory is inconsistent.');
      }

      if (status === 'Cancelled') {
        await client.query(
          `UPDATE products
           SET reserved_quantity = reserved_quantity - $2
           WHERE id = $1`,
          [item.product_id, item.quantity]
        );
      } else {
        await client.query(
          `UPDATE products
           SET stock_quantity = stock_quantity - $2,
               reserved_quantity = reserved_quantity - $2
           WHERE id = $1`,
          [item.product_id, item.quantity]
        );
      }
    }

    const updatedResult = await client.query(
      `UPDATE orders
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, order_number, status, updated_at`,
      [status, order.id]
    );

    await client.query('COMMIT');

    const updatedOrder = updatedResult.rows[0];

    publishOrderUpdate(updatedOrder);

    res.json({
      message: 'Order status updated successfully.',
      order: updatedOrder,
    });

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('Status update failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.statusCode
        ? error.message
        : 'Unable to update order status.',
    });
  } finally {
    client.release();
  }
});

// Get current inventory
app.get('/api/inventory', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, stock_quantity, reserved_quantity,
              stock_quantity - reserved_quantity AS available_stock
       FROM products
       ORDER BY id`
    );

    res.json({
      count: result.rows.length,
      inventory: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch inventory.' });
  }
});

// Basic 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Start server
server.listen(PORT, () => {
  console.log(`AI-EdgeSync backend running on port ${PORT}`);
});
