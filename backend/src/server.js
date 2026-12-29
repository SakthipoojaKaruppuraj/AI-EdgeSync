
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
// CUSTOMER READ-ONLY ORDER TRACKING
// --------------------------------------------------

app.get('/api/orders/track/:orderNumber', async (req, res) => {
  try {
    const rawOrderId = String(req.params.orderNumber || '').trim();

    // Validate Order ID format (prevent sequential integer enumeration)
    if (!/^ORD-[A-Z0-9-]+$/i.test(rawOrderId)) {
      return res.status(400).json({
        error: 'Please enter a valid Order ID (e.g., ORD-1798536325862-8DB26847).',
      });
    }

    const orderResult = await pool.query(
      `SELECT
          o.id,
          o.order_number,
          o.subtotal,
          o.shipping_fee,
          o.total,
          o.currency,
          o.status,
          o.packing_started_at,
          o.dispatched_at,
          o.created_at,
          o.updated_at,
          c.name AS customer_name,
          pt.id AS picking_task_id,
          pt.task_number AS picking_task_number,
          pt.status AS picking_task_status,
          pt.assigned_robot AS assigned_amr,
          pt.updated_at AS picking_task_updated_at,
          ar.status AS amr_status,
          EXISTS (
            SELECT 1
            FROM order_items oi
            JOIN order_item_batches oib ON oib.order_item_id = oi.id
            WHERE oi.order_id = o.id
          ) AS has_reserved_inventory
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       LEFT JOIN picking_tasks pt ON pt.order_id = o.id
       LEFT JOIN amr_robots ar ON ar.robot_code = pt.assigned_robot
       WHERE UPPER(o.order_number) = UPPER($1)
       LIMIT 1`,
      [rawOrderId]
    );

    if (!orderResult.rows.length) {
      return res.status(404).json({
        error: `Order ${rawOrderId} was not found.`,
      });
    }

    const row = orderResult.rows[0];

    const itemsResult = await pool.query(
      `SELECT
          oi.product_title,
          oi.quantity,
          oi.unit_price,
          oi.line_total
       FROM order_items oi
       WHERE oi.order_id = $1
       ORDER BY oi.id`,
      [row.id]
    );

    res.json({
      orderId: row.order_number,
      status: row.status,
      customerName: row.customer_name || 'Customer',
      subtotal: Number(row.subtotal || 0),
      shippingFee: Number(row.shipping_fee || 0),
      total: Number(row.total || 0),
      currency: row.currency || 'INR',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      packingStartedAt: row.packing_started_at || null,
      dispatchedAt: row.dispatched_at || null,
      hasReservedInventory: Boolean(row.has_reserved_inventory),
      pickingTask: row.picking_task_number
        ? {
            id: row.picking_task_id,
            taskNumber: row.picking_task_number,
            status: row.picking_task_status,
            assignedRobot: row.assigned_amr || null,
            amrStatus: row.amr_status || null,
            updatedAt: row.picking_task_updated_at || null,
          }
        : null,
      items: itemsResult.rows.map((item) => ({
        title: item.product_title,
        quantity: Number(item.quantity || 0),
        unitPrice: Number(item.unit_price || 0),
        lineTotal: Number(item.line_total || 0),
      })),
    });
  } catch (error) {
    console.error('Customer order tracking lookup failed:', error);
    res.status(500).json({
      error: 'Unable to retrieve order tracking details.',
    });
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
// CANCEL ORDER, COMPLETE PICKING, PACKING & DISPATCH
// --------------------------------------------------

app.patch('/api/orders/:id/status', async (req, res) => {
  const { status } = req.body;

  if (
    !['Cancelled', 'Picking Completed', 'Packing', 'Dispatched'].includes(
      status
    )
  ) {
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

    // Stage 2: Start Packing (Picking Completed -> Packing)
    if (status === 'Packing') {
      if (order.status !== 'Picking Completed') {
        const reason =
          order.status === 'Packing'
            ? 'Order is already in Packing.'
            : order.status === 'Dispatched'
              ? 'Order has already been Dispatched.'
              : 'Only orders with status Picking Completed can enter Packing.';
        throw Object.assign(new Error(reason), { statusCode: 409 });
      }

      const packingResult = await client.query(
        `UPDATE orders
         SET status = 'Packing',
             packing_started_at = COALESCE(packing_started_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, order_number, status, packing_started_at, dispatched_at, updated_at`,
        [order.id]
      );

      await client.query('COMMIT');

      const updatedOrder = packingResult.rows[0];
      publishOrderUpdate(updatedOrder);

      return res.json({
        message: 'Order moved to Packing.',
        order: updatedOrder,
      });
    }

    // Stage 2: Complete Packing / Dispatch (Packing -> Dispatched)
    if (status === 'Dispatched') {
      if (order.status !== 'Packing') {
        const reason =
          order.status === 'Dispatched'
            ? 'Order has already been Dispatched.'
            : 'Order must be in Packing before it can be Dispatched.';
        throw Object.assign(new Error(reason), { statusCode: 409 });
      }

      const dispatchResult = await client.query(
        `UPDATE orders
         SET status = 'Dispatched',
             dispatched_at = COALESCE(dispatched_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, order_number, status, packing_started_at, dispatched_at, updated_at`,
        [order.id]
      );

      await client.query('COMMIT');

      const updatedOrder = dispatchResult.rows[0];
      publishOrderUpdate(updatedOrder);

      return res.json({
        message: 'Order packing completed and dispatched.',
        order: updatedOrder,
      });
    }

    // Stage 1: Cancelled or Picking Completed (from Order Placed)
    if (order.status !== 'Order Placed') {
        throw Object.assign(
            new Error(
            'Order cannot be updated from its current status.'
            ),
            { statusCode: 409 }
        );
        }

        const pickingTaskResult = await client.query(
        `SELECT id, status, assigned_robot
        FROM picking_tasks
        WHERE order_id = $1
        FOR UPDATE`,
        [order.id]
        );

        if (!pickingTaskResult.rows.length) {
        throw Object.assign(
            new Error('Picking task not found for this order.'),
            { statusCode: 404 }
        );
        }

        const pickingTask = pickingTaskResult.rows[0];

        if (
        status === 'Picking Completed' &&
        pickingTask.status !== 'In Progress'
        ) {
        throw Object.assign(
            new Error(
            'AMR must reach the picking stage before picking can be completed.'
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

    // Release the assigned AMR after successful picking completion.
    if (
      status === 'Picking Completed' &&
      pickingTask.assigned_robot
    ) {
      await client.query(
        `UPDATE amr_robots
         SET status = 'Idle',
             workload = GREATEST(workload - 1, 0),
             updated_at = CURRENT_TIMESTAMP
         WHERE robot_code = $1
           AND status = 'Picking'`,
        [pickingTask.assigned_robot]
      );
    }

    await client.query('COMMIT');

    const updatedOrder = updatedResult.rows[0];

    publishOrderUpdate(updatedOrder);
    io.emit('pickingTaskUpdated', {
      taskId: pickingTask.id,
      orderId: order.id,
      orderNumber: updatedOrder.order_number,
      status: taskStatus,
      assignedRobot: pickingTask.assigned_robot,
    });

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
// AMR SIMULATION AND TASK ALLOCATION
// --------------------------------------------------

// Get all robots
app.get('/api/amrs', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM amr_robots
       ORDER BY id`
    );

    res.json({
      count: result.rows.length,
      robots: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch AMR robots.',
    });
  }
});

// Calculate robot suitability score.
// Higher score means a better candidate.
function calculateAMRScore(robot, targetX, targetY) {
  const battery = Number(robot.battery_level);
  const workload = Number(robot.workload);
  const reliability = Number(robot.reliability);

  const dx = Number(robot.position_x) - targetX;
  const dy = Number(robot.position_y) - targetY;
  const distance = Math.sqrt(dx * dx + dy * dy);

  const distanceScore = Math.max(
    0,
    100 - distance * 5
  );

  const workloadScore = Math.max(
    0,
    100 - workload * 25
  );

  return (
    battery * 0.35 +
    distanceScore * 0.25 +
    workloadScore * 0.20 +
    reliability * 0.20
  );
}

// Allocate one pending task to the best available AMR.
app.post('/api/amrs/allocate/:taskId', async (req, res) => {
  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const taskResult = await client.query(
      `SELECT *
       FROM picking_tasks
       WHERE id = $1
       FOR UPDATE`,
      [req.params.taskId]
    );

    if (!taskResult.rows.length) {
      throw Object.assign(
        new Error('Picking task not found.'),
        { statusCode: 404 }
      );
    }

    const task = taskResult.rows[0];

    if (task.status !== 'Pending') {
      throw Object.assign(
        new Error('Task is not pending allocation.'),
        { statusCode: 409 }
      );
    }

    // Lock available robots.
    const robotResult = await client.query(
      `SELECT *
       FROM amr_robots
       WHERE status = 'Idle'
         AND battery_level >= 20
       ORDER BY id
       FOR UPDATE`
    );

    if (!robotResult.rows.length) {
      throw Object.assign(
        new Error('No available AMR with sufficient battery.'),
        { statusCode: 409 }
      );
    }

    // Deterministic simulated warehouse destination.
    const targetX = (Number(task.id) % 10) + 1;
    const targetY = (Number(task.id) % 8) + 1;

    const candidates = robotResult.rows.map(robot => ({
      robot,
      score: calculateAMRScore(
        robot,
        targetX,
        targetY
      ),
    }));

    candidates.sort((a, b) => b.score - a.score);

    const selected = candidates[0];
    const robot = selected.robot;

    // Assign task and mark robot busy.
    await client.query(
      `UPDATE picking_tasks
       SET assigned_robot = $1,
           status = 'Assigned',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [robot.robot_code, task.id]
    );

    await client.query(
      `UPDATE amr_robots
       SET status = 'Busy',
           workload = workload + 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [robot.id]
    );

    await client.query('COMMIT');

    const assignment = {
      taskId: task.id,
      taskNumber: task.task_number,
      robotId: robot.id,
      robotCode: robot.robot_code,
      allocationScore: Number(selected.score.toFixed(2)),
      target: {
        x: targetX,
        y: targetY,
      },
      status: 'Assigned',
    };

    io.emit('amrAssigned', assignment);
    io.emit('pickingTaskUpdated', assignment);

    res.json({
      message: 'AMR successfully assigned.',
      assignment,
      candidates: candidates.map(candidate => ({
        robotCode: candidate.robot.robot_code,
        score: Number(candidate.score.toFixed(2)),
        battery: Number(candidate.robot.battery_level),
        workload: Number(candidate.robot.workload),
        reliability: Number(candidate.robot.reliability),
      })),
    });

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(rollbackError);
      }
    }

    console.error('AMR allocation failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.message || 'AMR allocation failed.',
    });
  } finally {
    if (client) client.release();
  }
});

// Allocate all pending tasks one by one.
app.post('/api/amrs/allocate-pending', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id
       FROM picking_tasks
       WHERE status = 'Pending'
       ORDER BY created_at, id`
    );

    const assignments = [];
    const failures = [];

    for (const task of result.rows) {
      try {
        const response = await fetch(
          `http://127.0.0.1:${PORT}/api/amrs/allocate/${task.id}`,
          { method: 'POST' }
        );

        const data = await response.json();

        if (response.ok) {
          assignments.push(data.assignment);
        } else {
          failures.push({
            taskId: task.id,
            error: data.error,
          });
        }
      } catch (error) {
        failures.push({
          taskId: task.id,
          error: error.message,
        });
      }
    }

    res.json({
      message: 'AMR allocation process completed.',
      assignedCount: assignments.length,
      failedCount: failures.length,
      assignments,
      failures,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to allocate pending tasks.',
    });
  }
});

// Simulate AMR movement and picking completion readiness.
app.post('/api/amrs/:robotCode/simulate', async (req, res) => {
  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const robotResult = await client.query(
      `SELECT *
       FROM amr_robots
       WHERE robot_code = $1
       FOR UPDATE`,
      [req.params.robotCode]
    );

    if (!robotResult.rows.length) {
      throw Object.assign(
        new Error('AMR robot not found.'),
        { statusCode: 404 }
      );
    }

    const robot = robotResult.rows[0];

    if (robot.status !== 'Busy') {
      throw Object.assign(
        new Error('Robot has no assigned task.'),
        { statusCode: 409 }
      );
    }

    const taskResult = await client.query(
      `SELECT *
       FROM picking_tasks
       WHERE assigned_robot = $1
         AND status = 'Assigned'
       ORDER BY created_at
       LIMIT 1
       FOR UPDATE`,
      [robot.robot_code]
    );

    if (!taskResult.rows.length) {
      throw Object.assign(
        new Error('No assigned picking task found.'),
        { statusCode: 404 }
      );
    }

    const task = taskResult.rows[0];

    const targetX = (Number(task.id) % 10) + 1;
    const targetY = (Number(task.id) % 8) + 1;

    const dx = targetX - Number(robot.position_x);
    const dy = targetY - Number(robot.position_y);
    const distance = Math.sqrt(dx * dx + dy * dy);

    const batteryUsed = Math.max(
      1,
      Math.ceil(distance * 0.5)
    );

    const remainingBattery = Math.max(
      0,
      Number(robot.battery_level) - batteryUsed
    );

    // Simulated movement to the picking location.
    await client.query(
      `UPDATE amr_robots
       SET position_x = $1,
           position_y = $2,
           battery_level = $3,
           status = 'Picking',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [
        targetX,
        targetY,
        remainingBattery,
        robot.id,
      ]
    );

    await client.query(
      `UPDATE picking_tasks
       SET status = 'In Progress',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [task.id]
    );

    await client.query('COMMIT');

    const movement = {
      robotCode: robot.robot_code,
      taskNumber: task.task_number,
      from: {
        x: Number(robot.position_x),
        y: Number(robot.position_y),
      },
      to: {
        x: targetX,
        y: targetY,
      },
      distance: Number(distance.toFixed(2)),
      batteryUsed,
      remainingBattery,
      status: 'Picking',
    };

    io.emit('amrMovement', movement);

    res.json({
      message: 'AMR movement simulation completed.',
      movement,
    });

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(rollbackError);
      }
    }

    res.status(error.statusCode || 500).json({
      error: error.message || 'AMR simulation failed.',
    });
  } finally {
    if (client) client.release();
  }
});


// --------------------------------------------------
// MULTI-AMR TASK NEGOTIATION
// --------------------------------------------------

app.post('/api/amrs/negotiate/:taskId', async (req, res) => {
  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const taskResult = await client.query(
      `SELECT *
       FROM picking_tasks
       WHERE id = $1
       FOR UPDATE`,
      [req.params.taskId]
    );

    if (!taskResult.rows.length) {
      throw Object.assign(
        new Error('Picking task not found.'),
        { statusCode: 404 }
      );
    }

    const task = taskResult.rows[0];

    if (task.status !== 'Pending') {
      throw Object.assign(
        new Error('Only pending tasks can enter negotiation.'),
        { statusCode: 409 }
      );
    }

    // Each idle robot independently evaluates the task.
    const robotResult = await client.query(
      `SELECT *
       FROM amr_robots
       WHERE status = 'Idle'
         AND battery_level >= 20
       ORDER BY id
       FOR UPDATE`
    );

    if (!robotResult.rows.length) {
      throw Object.assign(
        new Error('No eligible robots available for negotiation.'),
        { statusCode: 409 }
      );
    }

    const targetX = (Number(task.id) % 10) + 1;
    const targetY = (Number(task.id) % 8) + 1;

    const proposals = [];

    for (const robot of robotResult.rows) {
      const dx = Number(robot.position_x) - targetX;
      const dy = Number(robot.position_y) - targetY;

      const distance = Math.sqrt(dx * dx + dy * dy);

      const score = calculateAMRScore(
        robot,
        targetX,
        targetY
      );

      const proposal = {
        robotId: robot.id,
        robotCode: robot.robot_code,
        score: Number(score.toFixed(2)),
        distance: Number(distance.toFixed(2)),
        battery: Number(robot.battery_level),
        workload: Number(robot.workload),
        reliability: Number(robot.reliability),
      };

      proposals.push(proposal);

      await client.query(
        `INSERT INTO amr_task_bids (
          task_id, robot_id, bid_score,
          estimated_distance, battery_at_bid,
          workload_at_bid, bid_status
        )
        VALUES ($1,$2,$3,$4,$5,$6,'Proposed')
        ON CONFLICT (task_id, robot_id)
        DO UPDATE SET
          bid_score = EXCLUDED.bid_score,
          estimated_distance = EXCLUDED.estimated_distance,
          battery_at_bid = EXCLUDED.battery_at_bid,
          workload_at_bid = EXCLUDED.workload_at_bid,
          bid_status = 'Proposed',
          proposed_at = CURRENT_TIMESTAMP`,
        [
          task.id,
          robot.id,
          proposal.score,
          proposal.distance,
          proposal.battery,
          proposal.workload,
        ]
      );
    }

    // Select the highest-scoring proposal.
    proposals.sort((a, b) => b.score - a.score);

    const winner = proposals[0];

    await client.query(
      `UPDATE amr_task_bids
       SET bid_status = CASE
         WHEN robot_id = $1 THEN 'Won'
         ELSE 'Rejected'
       END
       WHERE task_id = $2`,
      [winner.robotId, task.id]
    );

    await client.query(
      `UPDATE picking_tasks
       SET assigned_robot = $1,
           status = 'Assigned',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [winner.robotCode, task.id]
    );

    await client.query(
      `UPDATE amr_robots
       SET status = 'Busy',
           workload = workload + 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [winner.robotId]
    );

    await client.query('COMMIT');

    const negotiation = {
      taskId: task.id,
      taskNumber: task.task_number,
      target: { x: targetX, y: targetY },
      proposals,
      winner: {
        robotId: winner.robotId,
        robotCode: winner.robotCode,
        score: winner.score,
      },
      status: 'Negotiation Completed',
    };

    io.emit('amrNegotiation', negotiation);
    io.emit('amrAssigned', negotiation);

    res.json({
      message: 'Multi-AMR negotiation completed.',
      negotiation,
    });

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(rollbackError);
      }
    }

    console.error('AMR negotiation failed:', error);

    res.status(error.statusCode || 500).json({
      error: error.message || 'AMR negotiation failed.',
    });
  } finally {
    if (client) client.release();
  }
});

// View bids for a picking task.
app.get('/api/amrs/bids/:taskId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          b.id,
          b.task_id,
          r.robot_code,
          b.bid_score,
          b.estimated_distance,
          b.battery_at_bid,
          b.workload_at_bid,
          b.bid_status,
          b.proposed_at
       FROM amr_task_bids b
       JOIN amr_robots r ON r.id = b.robot_id
       WHERE b.task_id = $1
       ORDER BY b.bid_score DESC`,
      [req.params.taskId]
    );

    res.json({
      count: result.rows.length,
      bids: result.rows,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Unable to fetch AMR bids.',
    });
  }
});


// BATCH 9: AMR failure detection and automatic recovery
app.post('/api/amrs/:robotCode/fail/:taskId', async (req, res) => {
  const { robotCode, taskId } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const taskResult = await client.query(
      `SELECT * FROM picking_tasks
       WHERE id = $1
       FOR UPDATE`,
      [taskId]
    );

    if (taskResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Picking task not found.' });
    }

    const task = taskResult.rows[0];

    if (
      task.assigned_robot !== robotCode ||
      !['Assigned', 'In Progress'].includes(task.status)
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Robot is not assigned to this active task.'
      });
    }

    const robotResult = await client.query(
      `SELECT * FROM amr_robots
       WHERE robot_code = $1
       FOR UPDATE`,
      [robotCode]
    );

    if (robotResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'AMR not found.' });
    }

    // Mark the failed robot unavailable.
    await client.query(
      `UPDATE amr_robots
       SET status = 'Failed',
           workload = GREATEST(workload - 1, 0),
           updated_at = CURRENT_TIMESTAMP
       WHERE robot_code = $1`,
      [robotCode]
    );

    // Release the task for reassignment.
    await client.query(
      `UPDATE picking_tasks
       SET status = 'Pending',
           assigned_robot = NULL
       WHERE id = $1`,
      [taskId]
    );

    await client.query('COMMIT');

    // Trigger negotiation with the remaining available robots.
    const port = process.env.PORT || 5001;
    const negotiationResponse = await fetch(
      `http://localhost:${port}/api/amrs/negotiate/${taskId}`,
      { method: 'POST' }
    );

    const negotiation = await negotiationResponse.json();

    if (!negotiationResponse.ok) {
      return res.status(503).json({
        message: 'Robot failure detected. Task released but reassignment failed.',
        failedRobot: robotCode,
        taskId: Number(taskId),
        negotiation
      });
    }

    return res.json({
      message: 'AMR failure detected and task recovery completed.',
      failedRobot: robotCode,
      taskId: Number(taskId),
      recovery: negotiation
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('AMR failure recovery error:', error);

    return res.status(500).json({
      message: 'AMR failure recovery failed.',
      error: error.message
    });
  } finally {
    client.release();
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
