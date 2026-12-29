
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

// --------------------------------------------------
// SOCKET.IO
// --------------------------------------------------

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

function publishOrderUpdate(order) {
  io.emit('orderUpdated', order);
}

function makeOrderNumber() {
  return `ORD-${Date.now()}-${randomUUID()
    .slice(0, 8)
    .toUpperCase()}`;
}

function makeTaskNumber() {
  return `PICK-${Date.now()}-${randomUUID()
    .slice(0, 6)
    .toUpperCase()}`;
}

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({ status: 'AI-EdgeSync backend running' });
});

// --------------------------------------------------
// DATABASE TEST
// --------------------------------------------------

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
    res.status(500).json({
      error: 'Database connection failed',
    });
  }
});

// --------------------------------------------------
// PRODUCTS
// --------------------------------------------------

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
    res.status(500).json({
      error: 'Unable to fetch products',
    });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM products ORDER BY category'
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch categories',
    });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM products WHERE id = $1',
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: 'Product not found',
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch product',
    });
  }
});

// --------------------------------------------------
// PLACE ORDER + FEFO ALLOCATION + PICKING TASK
// --------------------------------------------------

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
    return res.status(400).json({
      error: 'Invalid phone number.',
    });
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

  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    const aggregatedItems = [...quantityMap.entries()]
      .map(([productId, quantity]) => ({
        productId,
        quantity,
      }))
      .sort((a, b) => a.productId - b.productId);

    const productIds = aggregatedItems.map(
      item => item.productId
    );

    // Lock product records.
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
      productResult.rows.map(product => [
        product.id,
        product,
      ])
    );

    if (productMap.size !== productIds.length) {
      throw Object.assign(
        new Error('One or more products were not found.'),
        { statusCode: 400 }
      );
    }

    // Validate product-level available inventory.
    for (const item of aggregatedItems) {
      const product = productMap.get(item.productId);

      const available =
        Number(product.stock_quantity) -
        Number(product.reserved_quantity);

      if (available < item.quantity) {
        throw Object.assign(
          new Error(
            `Insufficient stock for ${product.title}. Available: ${available}`
          ),
          { statusCode: 409 }
        );
      }
    }

    // Customer creation/update.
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
    const allocations = [];

    // Calculate order totals.
    for (const item of aggregatedItems) {
      const product = productMap.get(item.productId);

      const unitPriceCents = Math.round(
        Number(product.price) * 100
      );

      const lineTotalCents =
        unitPriceCents * item.quantity;

      subtotalCents += lineTotalCents;

      orderItems.push({
        productId: product.id,
        title: product.title,
        quantity: item.quantity,
        unitPrice: (unitPriceCents / 100).toFixed(2),
        lineTotal: (lineTotalCents / 100).toFixed(2),
      });
    }

    const subtotal = (subtotalCents / 100).toFixed(2);
    const shippingFee = '0.00';
    const total = subtotal;

    const currency =
      productMap.get(productIds[0]).currency || 'INR';

    // Create order.
    const orderNumber = makeOrderNumber();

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

    // Insert order items and allocate batches using FEFO.
    for (const item of orderItems) {
      const itemResult = await client.query(
        `INSERT INTO order_items (
          order_id, product_id, product_title,
          quantity, unit_price, line_total
        )
        VALUES ($1,$2,$3,$4,$5,$6)
        RETURNING id`,
        [
          order.id,
          item.productId,
          item.title,
          item.quantity,
          item.unitPrice,
          item.lineTotal,
        ]
      );

      const orderItemId = itemResult.rows[0].id;

      // Earliest expiry date first.
      // Expired batches are excluded.
      // Lock batches to prevent concurrent allocation.
      const batchResult = await client.query(
        `SELECT id, batch_code, quantity,
                reserved_quantity, expiry_date
         FROM inventory_batches
         WHERE product_id = $1
           AND expiry_date >= CURRENT_DATE
           AND quantity > reserved_quantity
         ORDER BY expiry_date ASC, id ASC
         FOR UPDATE`,
        [item.productId]
      );

      let remaining = item.quantity;

      for (const batch of batchResult.rows) {
        if (remaining <= 0) break;

        const available =
          Number(batch.quantity) -
          Number(batch.reserved_quantity);

        const allocated = Math.min(
          remaining,
          available
        );

        if (allocated <= 0) continue;

        // Reserve selected batch.
        await client.query(
          `UPDATE inventory_batches
           SET reserved_quantity = reserved_quantity + $2
           WHERE id = $1`,
          [batch.id, allocated]
        );

        // Record order-to-batch allocation.
        await client.query(
          `INSERT INTO order_item_batches (
            order_item_id, batch_id, quantity
          )
          VALUES ($1,$2,$3)`,
          [orderItemId, batch.id, allocated]
        );

        allocations.push({
          orderItemId,
          productId: item.productId,
          productTitle: item.title,
          batchId: batch.id,
          batchCode: batch.batch_code,
          expiryDate: batch.expiry_date,
          quantity: allocated,
        });

        remaining -= allocated;
      }

      // Roll back if batch inventory cannot fulfil the order.
      if (remaining > 0) {
        throw Object.assign(
          new Error(
            `Insufficient unexpired batch stock for ${item.title}. Shortage: ${remaining}`
          ),
          { statusCode: 409 }
        );
      }

      // Keep product-level inventory synchronized.
      await client.query(
        `UPDATE products
         SET reserved_quantity = reserved_quantity + $2
         WHERE id = $1`,
        [item.productId, item.quantity]
      );
    }

    // Create one picking task for this order.
    const taskNumber = makeTaskNumber();

    const taskResult = await client.query(
      `INSERT INTO picking_tasks (
        order_id, task_number, status
      )
      VALUES ($1,$2,$3)
      RETURNING id, task_number, status, created_at`,
      [order.id, taskNumber, 'Pending']
    );

    const pickingTask = taskResult.rows[0];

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
      fefoAllocations: allocations,
      pickingTask,
    };

    publishOrderUpdate(responseOrder);

    res.status(201).json(responseOrder);

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }

    console.error('Order creation failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.statusCode
        ? error.message
        : 'Unable to create order.',
    });
  } finally {
    if (client) client.release();
  }
});

// --------------------------------------------------
// GET SINGLE ORDER WITH FEFO ALLOCATIONS
// --------------------------------------------------

app.get('/api/orders/:id', async (req, res) => {
  try {
    const orderResult = await pool.query(
      `SELECT o.*, c.name AS customer_name,
              c.phone AS customer_phone
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE o.order_number = $1 OR o.id::text = $1`,
      [req.params.id]
    );

    if (!orderResult.rows.length) {
      return res.status(404).json({
        error: 'Order not found.',
      });
    }

    const order = orderResult.rows[0];

    const itemsResult = await pool.query(
      `SELECT
          oi.id,
          oi.product_id,
          oi.product_title,
          oi.quantity,
          oi.unit_price,
          oi.line_total,
          COALESCE(
            json_agg(
              json_build_object(
                'batchId', b.id,
                'batchCode', b.batch_code,
                'expiryDate', b.expiry_date,
                'quantity', oib.quantity
              )
            ) FILTER (WHERE b.id IS NOT NULL),
            '[]'::json
          ) AS batch_allocations
       FROM order_items oi
       LEFT JOIN order_item_batches oib
         ON oib.order_item_id = oi.id
       LEFT JOIN inventory_batches b
         ON b.id = oib.batch_id
       WHERE oi.order_id = $1
       GROUP BY oi.id
       ORDER BY oi.id`,
      [order.id]
    );

    const taskResult = await pool.query(
      `SELECT id, task_number, status,
              assigned_robot, created_at, updated_at
       FROM picking_tasks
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
      pickingTasks: taskResult.rows,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch order.',
    });
  }
});

// --------------------------------------------------
// GET ALL ORDERS
// --------------------------------------------------

app.get('/api/orders', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          o.*,
          c.name AS customer_name,
          c.phone AS customer_phone,
          pt.task_number,
          pt.status AS picking_task_status
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       LEFT JOIN picking_tasks pt ON pt.order_id = o.id
       ORDER BY o.created_at DESC
       LIMIT 200`
    );

    res.json({
      count: result.rows.length,
      orders: result.rows,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch orders.',
    });
  }
});

// --------------------------------------------------
// CANCEL ORDER OR COMPLETE PICKING
// --------------------------------------------------

app.patch('/api/orders/:id/status', async (req, res) => {
  const { status } = req.body;

  if (!['Cancelled', 'Picking Completed'].includes(status)) {
    return res.status(400).json({
      error: 'Invalid order status.',
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    const orderResult = await client.query(
      `SELECT *
       FROM orders
       WHERE order_number = $1 OR id::text = $1
       FOR UPDATE`,
      [req.params.id]
    );

    if (!orderResult.rows.length) {
      throw Object.assign(
        new Error('Order not found.'),
        { statusCode: 404 }
      );
    }

    const order = orderResult.rows[0];

    if (order.status !== 'Order Placed') {
      throw Object.assign(
        new Error(
          'Order cannot be updated from its current status.'
        ),
        { statusCode: 409 }
      );
    }

    const itemsResult = await client.query(
      `SELECT id, product_id, quantity
       FROM order_items
       WHERE order_id = $1
       ORDER BY product_id, id`,
      [order.id]
    );

    // Lock all affected products in consistent order.
    const productIds = [
      ...new Set(
        itemsResult.rows.map(item => item.product_id)
      ),
    ].sort((a, b) => a - b);

    const productResult = await client.query(
      `SELECT id, stock_quantity, reserved_quantity
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(
      productResult.rows.map(product => [
        product.id,
        product,
      ])
    );

    for (const item of itemsResult.rows) {
      const product = productMap.get(item.product_id);

      if (
        !product ||
        Number(product.reserved_quantity) < Number(item.quantity)
      ) {
        throw new Error(
          'Product reservation is inconsistent.'
        );
      }

      // Get the exact batches allocated to this order item.
      const allocationResult = await client.query(
        `SELECT
            oib.batch_id,
            oib.quantity,
            b.quantity AS batch_quantity,
            b.reserved_quantity AS batch_reserved
         FROM order_item_batches oib
         JOIN inventory_batches b
           ON b.id = oib.batch_id
         WHERE oib.order_item_id = $1
         ORDER BY b.id
         FOR UPDATE OF b`,
        [item.id]
      );

      const allocatedTotal = allocationResult.rows.reduce(
        (sum, allocation) => sum + Number(allocation.quantity),
        0
      );

      if (allocatedTotal !== Number(item.quantity)) {
        throw new Error(
          'Batch allocation is inconsistent for order item.'
        );
      }

      for (const allocation of allocationResult.rows) {
        const allocated = Number(allocation.quantity);

        if (
          Number(allocation.batch_reserved) < allocated
        ) {
          throw new Error(
            'Batch reserved inventory is inconsistent.'
          );
        }

        if (status === 'Cancelled') {
          // Release batch reservation.
          await client.query(
            `UPDATE inventory_batches
             SET reserved_quantity = reserved_quantity - $2
             WHERE id = $1`,
            [allocation.batch_id, allocated]
          );
        } else {
          // Picking completed: consume actual batch stock.
          if (
            Number(allocation.batch_quantity) < allocated
          ) {
            throw new Error(
              'Insufficient batch stock to complete picking.'
            );
          }

          await client.query(
            `UPDATE inventory_batches
             SET quantity = quantity - $2,
                 reserved_quantity = reserved_quantity - $2
             WHERE id = $1`,
            [allocation.batch_id, allocated]
          );
        }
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
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, order_number, status, updated_at`,
      [status, order.id]
    );

    const taskStatus =
      status === 'Cancelled' ? 'Cancelled' : 'Completed';

    await client.query(
      `UPDATE picking_tasks
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE order_id = $2`,
      [taskStatus, order.id]
    );

    await client.query('COMMIT');

    const updatedOrder = updatedResult.rows[0];

    publishOrderUpdate(updatedOrder);

    res.json({
      message: 'Order status updated successfully.',
      order: updatedOrder,
    });

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }

    console.error('Status update failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.statusCode
        ? error.message
        : 'Unable to update order status.',
    });
  } finally {
    if (client) client.release();
  }
});

// --------------------------------------------------
// INVENTORY SUMMARY
// --------------------------------------------------

app.get('/api/inventory', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title,
              stock_quantity,
              reserved_quantity,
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
    res.status(500).json({
      error: 'Unable to fetch inventory.',
    });
  }
});

// --------------------------------------------------
// BATCH INVENTORY WITH FEFO ORDER
// --------------------------------------------------

app.get('/api/inventory/batches', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          b.id,
          b.product_id,
          p.title AS product_title,
          b.batch_code,
          b.quantity,
          b.reserved_quantity,
          b.quantity - b.reserved_quantity AS available_stock,
          b.expiry_date,
          CASE
            WHEN b.expiry_date < CURRENT_DATE THEN 'Expired'
            WHEN b.quantity = b.reserved_quantity THEN 'Out of Stock'
            ELSE 'Available'
          END AS batch_status
       FROM inventory_batches b
       JOIN products p ON p.id = b.product_id
       ORDER BY b.product_id, b.expiry_date, b.id`
    );

    res.json({
      count: result.rows.length,
      batches: result.rows,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch batch inventory.',
    });
  }
});

// --------------------------------------------------
// PICKING TASKS
// --------------------------------------------------

app.get('/api/picking-tasks', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          pt.*,
          o.order_number,
          o.status AS order_status
       FROM picking_tasks pt
       JOIN orders o ON o.id = pt.order_id
       ORDER BY pt.created_at DESC`
    );

    res.json({
      count: result.rows.length,
      tasks: result.rows,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch picking tasks.',
    });
  }
});

// --------------------------------------------------
// 404 HANDLER
// --------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    error: 'API endpoint not found.',
  });
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

server.listen(PORT, () => {
  console.log(
    `AI-EdgeSync backend running on port ${PORT}`
  );
});
