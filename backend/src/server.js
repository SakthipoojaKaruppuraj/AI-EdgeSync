
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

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
    res.status(500).json({ error: error.message });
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
    res.status(500).json({ error: error.message });
  }
});

// Get product categories
app.get('/api/categories', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM products ORDER BY category'
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get individual product
app.get('/api/products/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM products WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`AI-EdgeSync backend running on port ${PORT}`);
});
