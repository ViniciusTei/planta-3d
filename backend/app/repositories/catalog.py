import json
import sqlite3

from app.schemas.catalog import CatalogItemDTO


def list_catalog_items(conn: sqlite3.Connection) -> list[CatalogItemDTO]:
    rows = conn.execute("SELECT * FROM catalog_items").fetchall()
    return [_row_to_dto(row) for row in rows]


def _row_to_dto(row: sqlite3.Row) -> CatalogItemDTO:
    data = dict(row)
    footprint = json.loads(data.pop("footprint_json"))
    slots_json = data.pop("slots_json")
    metadata_json = data.pop("metadata_json")
    return CatalogItemDTO(
        **data,
        footprint=footprint,
        slots=json.loads(slots_json) if slots_json else None,
        metadata=json.loads(metadata_json),
    )