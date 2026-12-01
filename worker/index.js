const ALLOWED_ORIGINS = new Set([
  'https://aurelia-coffee-gajaananth08.web.app',
  'https://aurelia-coffee-gajaananth08.firebaseapp.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const PRODUCTS = new Map([
  ['velvet-espresso', { name: 'Velvet Espresso', unitPriceCents: 40000 }],
  ['golden-hour', { name: 'Golden Hour', unitPriceCents: 50000 }],
  ['midnight-mocha', { name: 'Midnight Mocha', unitPriceCents: 60000 }],
]);

function jsonResponse(body, status, origin) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  });

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
  }

  return new Response(JSON.stringify(body), { status, headers });
}

function validateOrder(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Please send a valid order.' };
  }

  if (typeof body.website === 'string' && body.website.trim()) {
    return { error: 'Please try sending your request again.' };
  }

  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  if (customerName.length < 2 || customerName.length > 80) {
    return { error: 'Enter your name (2 to 80 characters).' };
  }

  const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  const isPhone = /^\+?[\d\s().-]{7,24}$/.test(contact);
  if (contact.length > 254 || (!isEmail && !isPhone)) {
    return { error: 'Enter a valid email address or phone number.' };
  }

  if (body.fulfillment !== 'pickup' && body.fulfillment !== 'delivery') {
    return { error: 'Choose pickup or delivery.' };
  }

  const deliveryAddress = typeof body.deliveryAddress === 'string'
    ? body.deliveryAddress.trim()
    : '';
  if (body.fulfillment === 'delivery' && (deliveryAddress.length < 8 || deliveryAddress.length > 300)) {
    return { error: 'Enter a delivery address (8 to 300 characters).' };
  }

  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (notes.length > 500) {
    return { error: 'Keep order notes under 500 characters.' };
  }

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > PRODUCTS.size) {
    return { error: 'Add at least one coffee to your order.' };
  }

  const seenProducts = new Set();
  let totalQuantity = 0;
  let subtotalCents = 0;
  const items = [];

  for (const item of body.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { error: 'One of the selected coffees is invalid.' };
    }

    const product = PRODUCTS.get(item.productId);
    if (!product || seenProducts.has(item.productId)) {
      return { error: 'One of the selected coffees is invalid.' };
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 12) {
      return { error: 'Coffee quantities must be between 1 and 12.' };
    }

    seenProducts.add(item.productId);
    totalQuantity += item.quantity;
    if (totalQuantity > 12) {
      return { error: 'An order can contain up to 12 items.' };
    }

    subtotalCents += product.unitPriceCents * item.quantity;
    items.push({
      productId: item.productId,
      productName: product.name,
      quantity: item.quantity,
      unitPriceCents: product.unitPriceCents,
    });
  }

  return {
    order: {
      customerName,
      contact,
      fulfillment: body.fulfillment,
      deliveryAddress: body.fulfillment === 'delivery' ? deliveryAddress : null,
      notes,
      subtotalCents,
      items,
    },
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ error: 'This origin is not allowed.' }, 403, null);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
          'Vary': 'Origin',
        },
      });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/api/orders') {
      return jsonResponse({ error: 'Not found.' }, 404, origin);
    }
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed.' }, 405, origin);
    }

    const contentType = request.headers.get('Content-Type') || '';
    if (!contentType.toLowerCase().startsWith('application/json')) {
      return jsonResponse({ error: 'Send order details as JSON.' }, 415, origin);
    }

    const declaredLength = Number(request.headers.get('Content-Length') || 0);
    if (declaredLength > 8192) {
      return jsonResponse({ error: 'The order request is too large.' }, 413, origin);
    }

    let body;
    try {
      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).length > 8192) {
        return jsonResponse({ error: 'The order request is too large.' }, 413, origin);
      }
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: 'Please send valid JSON order details.' }, 400, origin);
    }

    const result = validateOrder(body);
    if (result.error) {
      return jsonResponse({ error: result.error }, 400, origin);
    }
    if (!env.ORDERS_DB) {
      console.error('Orders database binding is missing.');
      return jsonResponse({ error: 'Orders are temporarily unavailable. Please try again later.' }, 503, origin);
    }

    const orderId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const { order } = result;
    const statements = [
      env.ORDERS_DB.prepare(
        `INSERT INTO orders
          (id, customer_name, contact, fulfillment, delivery_address, notes, subtotal_cents, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        orderId,
        order.customerName,
        order.contact,
        order.fulfillment,
        order.deliveryAddress,
        order.notes,
        order.subtotalCents,
        createdAt,
      ),
      ...order.items.map((item) => env.ORDERS_DB.prepare(
        `INSERT INTO order_items
          (order_id, product_id, product_name, quantity, unit_price_cents)
         VALUES (?, ?, ?, ?, ?)`,
      ).bind(orderId, item.productId, item.productName, item.quantity, item.unitPriceCents)),
    ];

    try {
      await env.ORDERS_DB.batch(statements);
    } catch (error) {
      console.error('Could not save an order request.', error);
      return jsonResponse({ error: 'We could not save your request. Please try again later.' }, 500, origin);
    }

    return jsonResponse({
      orderId,
      status: 'pending',
      subtotalCents: order.subtotalCents,
      message: 'Your order request was received. We will confirm the details with you soon.',
    }, 201, origin);
  },
};
