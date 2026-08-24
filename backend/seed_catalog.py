import json

from app.db import get_connection

ITEMS = [
    {
        "id": "shelf-bags-01",
        "kind": "gondola",
        "name": "Prateleira com sacolas",
        "asset_ref": "models/kenney_mini-market/Models/GLB/shelf-bags.glb",
        "footprint": {"width": 0.8, "depth": 0.7, "height": 0.89},
        "metadata": {"previewImage": "models/kenney_mini-market/Previews/shelf-bags.png"},
    },
    {
        "id": "freezer-01",
        "kind": "freezer",
        "name": "Freezer horizontal",
        "asset_ref": "models/kenney_mini-market/Models/GLB/freezer.glb",
        "footprint": {"width": 0.8, "depth": 0.6, "height": 0.35},
        "metadata": {"previewImage": "models/kenney_mini-market/Previews/freezer.png"},
    },
    {
        "id": "cash-register-01",
        "kind": "checkout",
        "name": "Caixa registradora",
        "asset_ref": "models/kenney_mini-market/Models/GLB/cash-register.glb",
        "footprint": {"width": 0.85, "depth": 0.85, "height": 0.59},
        "metadata": {"previewImage": "models/kenney_mini-market/Previews/cash-register.png"},
    },
]


def seed() -> None:
    conn = get_connection()
    with conn:
        conn.execute(
            "INSERT OR IGNORE INTO stores (id, name) VALUES (?, ?)",
            ("store-1", "Loja piloto"),
        )
        conn.execute(
            """
            INSERT OR IGNORE INTO layouts (id, store_id, version, updated_at)
            VALUES (?, ?, 1, datetime('now'))
            """,
            ("layout-atual", "store-1"),
        )
        conn.executemany(
            """
            INSERT OR IGNORE INTO catalog_items
                (id, kind, name, asset_ref, footprint_json, metadata_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    item["id"], item["kind"], item["name"], item["asset_ref"],
                    json.dumps(item["footprint"]), json.dumps(item["metadata"]),
                )
                for item in ITEMS
            ],
        )
    conn.close()


if __name__ == "__main__":
    seed()