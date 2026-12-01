CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL CHECK (length(customer_name) BETWEEN 2 AND 80),
  contact TEXT NOT NULL CHECK (length(contact) BETWEEN 5 AND 254),
  fulfillment TEXT NOT NULL CHECK (fulfillment IN ('pickup', 'delivery')),
  delivery_address TEXT,
  notes TEXT NOT NULL DEFAULT '',
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TEXT NOT NULL,
  CHECK (
    (fulfillment = 'pickup' AND delivery_address IS NULL)
    OR (fulfillment = 'delivery' AND length(delivery_address) BETWEEN 8 AND 300)
  )
);

CREATE TABLE order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 12),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents > 0)
);

CREATE INDEX orders_created_at_idx ON orders(created_at DESC);
CREATE INDEX orders_status_created_at_idx ON orders(status, created_at DESC);
