ALTER TABLE plans ADD COLUMN max_branches INTEGER NOT NULL DEFAULT 0
  CHECK (max_branches >= 0);

ALTER TABLE plans ADD COLUMN max_staff INTEGER NOT NULL DEFAULT 0
  CHECK (max_staff >= 0);
