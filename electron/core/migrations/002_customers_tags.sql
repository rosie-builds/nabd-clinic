-- v2: example additive migration — new column, old rows keep their data.
ALTER TABLE customers ADD COLUMN tags TEXT DEFAULT '';
