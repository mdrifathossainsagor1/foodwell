CREATE TABLE IF NOT EXISTS restaurant_menu_categories (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL COLLATE NOCASE,
  created_at TEXT NOT NULL,
  UNIQUE (restaurant_id, name)
);

INSERT OR IGNORE INTO restaurant_menu_categories (id, restaurant_id, name, created_at)
SELECT lower(hex(randomblob(16))), restaurant_id, category, CURRENT_TIMESTAMP
FROM menu_items
GROUP BY restaurant_id, category;

CREATE TABLE IF NOT EXISTS tutorial_articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
