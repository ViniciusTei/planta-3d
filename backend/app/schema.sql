CREATE TABLE IF NOT EXISTS stores (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog_items (
    id             TEXT PRIMARY KEY,
    kind           TEXT NOT NULL CHECK (kind IN (
                       'gondola', 'freezer', 'geladeira', 'checkout',
                       'estrutura', 'equipamento', 'personagem', 'produto'
                   )),
    name           TEXT NOT NULL,
    asset_ref      TEXT NOT NULL,
    footprint_json TEXT NOT NULL,
    slots_json     TEXT,
    metadata_json  TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS layouts (
    id         TEXT PRIMARY KEY,
    store_id   TEXT NOT NULL REFERENCES stores(id),
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS placed_instances (
    id                 TEXT PRIMARY KEY,
    layout_id          TEXT NOT NULL REFERENCES layouts(id) ON DELETE CASCADE,
    catalog_item_id    TEXT NOT NULL REFERENCES catalog_items(id) ON DELETE RESTRICT,
    pos_x              REAL NOT NULL,
    pos_y              REAL NOT NULL DEFAULT 0,
    pos_z              REAL NOT NULL,
    rotation_y         REAL NOT NULL DEFAULT 0,
    parent_instance_id TEXT REFERENCES placed_instances(id) ON DELETE CASCADE,
    slot_id            TEXT,
    overrides_json     TEXT
);

CREATE INDEX IF NOT EXISTS idx_instances_layout  ON placed_instances(layout_id);
CREATE INDEX IF NOT EXISTS idx_instances_catalog ON placed_instances(catalog_item_id);
CREATE INDEX IF NOT EXISTS idx_instances_parent  ON placed_instances(parent_instance_id);