
export const API_BASE_URL =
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

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        data?.message ||
        `API request failed: ${endpoint} (HTTP ${response.status})`
    );
  }

  return data;
}

// CUSTOMER STOREFRONT APIs

export async function fetchHealth(signal) {
  return apiRequest('/health', { signal });
}

export async function fetchProducts({
  search = '',
  category = '',
  signal,
} = {}) {
  const params = new URLSearchParams();
  const trimmedSearch = search.trim();
  const trimmedCategory = category.trim();

  if (trimmedSearch) params.set('search', trimmedSearch);
  if (trimmedCategory) params.set('category', trimmedCategory);

  const queryString = params.toString();

  const data = await apiRequest(
    `/products${queryString ? `?${queryString}` : ''}`,
    { signal }
  );

  return {
    count: typeof data?.count === 'number' ? data.count : 0,
    products: Array.isArray(data?.products) ? data.products : [],
  };
}

export async function fetchCategories({ signal } = {}) {
  const data = await apiRequest('/categories', { signal });

  if (!Array.isArray(data)) return [];

  return data
    .map((item) => item?.category)
    .filter((category) => typeof category === 'string' && category.trim());
}

export async function fetchProductById(id, { signal } = {}) {
  return apiRequest(`/products/${encodeURIComponent(id)}`, { signal });
}

export async function submitOrder(orderPayload) {
  const data = await apiRequest('/orders', {
    method: 'POST',
    body: JSON.stringify(orderPayload),
  });

  return {
    outcome: 'created',
    order: data,
  };
}

// WAREHOUSE DATA APIs

export async function fetchWarehouseOrders({ signal } = {}) {
  const data = await apiRequest('/orders', { signal });
  return Array.isArray(data?.orders) ? data.orders : [];
}

export async function fetchWarehouseOrderById(id, { signal } = {}) {
  return apiRequest(`/orders/${encodeURIComponent(id)}`, { signal });
}

export async function trackCustomerOrder(orderId, { signal } = {}) {
  return apiRequest(`/orders/track/${encodeURIComponent(orderId)}`, { signal });
}

export async function fetchInventory({ signal } = {}) {
  const data = await apiRequest('/inventory', { signal });
  return Array.isArray(data?.inventory) ? data.inventory : [];
}

export async function fetchInventoryBatches({ signal } = {}) {
  const data = await apiRequest('/inventory/batches', { signal });
  return Array.isArray(data?.batches) ? data.batches : [];
}

export async function fetchPickingTasks({ signal } = {}) {
  const data = await apiRequest('/picking-tasks', { signal });
  return Array.isArray(data?.tasks) ? data.tasks : [];
}

export async function fetchAmrs({ signal } = {}) {
  const data = await apiRequest('/amrs', { signal });
  return Array.isArray(data?.robots) ? data.robots : [];
}

// AMR NEGOTIATION APIs


export async function fetchAmrBids(taskId, { signal } = {}) {
  const data = await apiRequest(
    `/amrs/bids/${encodeURIComponent(taskId)}`,
    { signal }
  );

  return {
    count: data?.count || 0,
    bids: Array.isArray(data?.bids) ? data.bids : [],
  };
}


export async function negotiateAmrTask(taskId) {
  return apiRequest(`/amrs/negotiate/${encodeURIComponent(taskId)}`, {
    method: 'POST',
  });
}

export async function simulateAmrMovement(robotCode) {
  return apiRequest(
    `/amrs/${encodeURIComponent(robotCode)}/simulate`,
    { method: 'POST' }
  );
}

export async function simulateAmrFailure(robotCode, taskId) {
  return apiRequest(
    `/amrs/${encodeURIComponent(robotCode)}/fail/${encodeURIComponent(taskId)}`,
    { method: 'POST' }
  );
}

// ORDER STATUS API

export async function updateOrderStatus(orderId, status) {
  return apiRequest(`/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
