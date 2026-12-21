-- v3: indexes that make 50k-row search and paging stay fast.
CREATE INDEX IF NOT EXISTS idx_customers_created ON customers(created_at);
CREATE INDEX IF NOT EXISTS idx_customers_name_phone ON customers(name, phone);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
