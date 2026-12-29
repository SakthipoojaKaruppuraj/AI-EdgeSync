const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

async function parseJsonSafely(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function fetchHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/health`, { signal });
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }
  return response.json();
}

export async function fetchProducts({ search = '', category = '', signal } = {}) {
  const params = new URLSearchParams();
  const trimmedSearch = search.trim();
  const trimmedCategory = category.trim();

  if (trimmedSearch) {
    params.set('search', trimmedSearch);
  }
  if (trimmedCategory) {
    params.set('category', trimmedCategory);
  }

  const queryString = params.toString();
  const url = `${API_BASE_URL}/products${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, { signal });
  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(
      data?.error || `Failed to load products (HTTP ${response.status})`
    );
  }

  return {
    count: typeof data?.count === 'number' ? data.count : 0,
    products: Array.isArray(data?.products) ? data.products : [],
  };
}

export async function fetchCategories({ signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/categories`, { signal });
  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(
      data?.error || `Failed to load categories (HTTP ${response.status})`
    );
  }

  if (!Array.isArray(data)) return [];
  return data
    .map((item) => item?.category)
    .filter((cat) => typeof cat === 'string' && cat.trim().length > 0);
}

export async function fetchProductById(id, { signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/products/${id}`, { signal });
  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(
      data?.error || `Failed to load product details (HTTP ${response.status})`
    );
  }

  return data;
}

/**
 * Prepared checkout integration for the Express backend.
 * Does NOT invent a backend success response: if POST /api/orders is not yet
 * implemented (404 / 405 / 501), returns `{ outcome: 'endpoint_unavailable' }`
 * so the UI can display an explicit local preview placeholder.
 */
export async function submitOrder(orderPayload) {
  const response = await fetch(`${API_BASE_URL}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(orderPayload),
  });

  const data = await parseJsonSafely(response);

  if (
    response.status === 404 ||
    response.status === 405 ||
    response.status === 501
  ) {
    return {
      outcome: 'endpoint_unavailable',
      status: response.status,
      message:
        'The backend checkout endpoint (POST /api/orders) is not yet configured.',
    };
  }

  if (!response.ok) {
    throw new Error(
      data?.error || `Order submission failed (HTTP ${response.status})`
    );
  }

  return {
    outcome: 'created',
    order: data,
  };
}

export { API_BASE_URL };
