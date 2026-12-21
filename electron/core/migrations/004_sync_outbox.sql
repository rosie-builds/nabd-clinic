-- v4: the outbox a future server sync will read. Every local write appends one
-- row here, so syncing becomes "send the outbox", not "rewrite the app".
CREATE TABLE IF NOT EXISTS sync_outbox (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,  -- local send order, not a synced id
  entity      TEXT NOT NULL,
  row_id      TEXT NOT NULL,
  op          TEXT NOT NULL,           -- insert | update | delete
  payload     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending ON sync_outbox(sent_at, created_at);
CREATE INDEX IF NOT EXISTS idx_customers_deleted ON customers(deleted_at);
CREATE INDEX IF NOT EXISTS idx_invoices_deleted ON invoices(deleted_at);
