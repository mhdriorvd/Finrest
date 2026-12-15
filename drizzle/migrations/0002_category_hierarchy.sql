-- Add 2-level category hierarchy, grouping, emoji icon, favorite star, and sort ordering
ALTER TABLE categories ADD COLUMN parent_id TEXT REFERENCES categories(id) ON DELETE CASCADE;
ALTER TABLE categories ADD COLUMN group_name TEXT NOT NULL DEFAULT 'OTHERS';
ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT '';
ALTER TABLE categories ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_categories_user_parent ON categories(user_id, parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_user_group ON categories(user_id, type, group_name, sort_order);
