import json
import sqlite3
from datetime import datetime, timezone

from fastapi import HTTPException

from app.schemas.geometry import TransformDTO
from app.schemas.layout import LayoutDTO, LayoutWriteDTO, PlacedInstanceDTO


def get_layout(conn: sqlite3.Connection, layout_id: str) -> LayoutDTO:
    layout_row = conn.execute(
        "SELECT * FROM layouts WHERE id = ?", (layout_id,)
    ).fetchone()
    if layout_row is None:
        raise HTTPException(status_code=404, detail="Layout não encontrado")

    instance_rows = conn.execute(
        "SELECT * FROM placed_instances WHERE layout_id = ?", (layout_id,)
    ).fetchall()

    return LayoutDTO(
        id=layout_row["id"],
        store_id=layout_row["store_id"],
        version=layout_row["version"],
        updated_at=layout_row["updated_at"],
        instances=[_row_to_instance(row) for row in instance_rows],
    )


def _row_to_instance(row: sqlite3.Row) -> PlacedInstanceDTO:
    overrides_json = row["overrides_json"]
    return PlacedInstanceDTO(
        id=row["id"],
        catalog_item_id=row["catalog_item_id"],
        parent_instance_id=row["parent_instance_id"],
        slot_id=row["slot_id"],
        overrides=json.loads(overrides_json) if overrides_json else None,
        transform=TransformDTO(
            position={"x": row["pos_x"], "y": row["pos_y"], "z": row["pos_z"]},
            rotation_y=row["rotation_y"],
        ),
    )


def replace_layout(
    conn: sqlite3.Connection, layout_id: str, payload: LayoutWriteDTO
) -> LayoutDTO:
    now = datetime.now(timezone.utc).isoformat()

    with conn:
        # compare-and-swap: só incrementa se a version bater — fase 08
        cursor = conn.execute(
            """
            UPDATE layouts
               SET version = version + 1, updated_at = ?
             WHERE id = ? AND version = ?
            """,
            (now, layout_id, payload.version),
        )
        if cursor.rowcount == 0:
            exists = conn.execute(
                "SELECT 1 FROM layouts WHERE id = ?", (layout_id,)
            ).fetchone()
            if exists is None:
                raise HTTPException(status_code=404, detail="Layout não encontrado")
            raise HTTPException(
                status_code=409,
                detail="A versão enviada está desatualizada — recarregue o layout",
            )

        conn.execute("DELETE FROM placed_instances WHERE layout_id = ?", (layout_id,))
        conn.executemany(
            """
            INSERT INTO placed_instances (
                id, layout_id, catalog_item_id, pos_x, pos_y, pos_z,
                rotation_y, parent_instance_id, slot_id, overrides_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    inst.id, layout_id, inst.catalog_item_id,
                    inst.transform.position.x, inst.transform.position.y,
                    inst.transform.position.z, inst.transform.rotation_y,
                    inst.parent_instance_id, inst.slot_id,
                    json.dumps(inst.overrides) if inst.overrides else None,
                )
                for inst in payload.instances
            ],
        )

    return get_layout(conn, layout_id)


def update_instance_transform(
    conn: sqlite3.Connection, layout_id: str, instance_id: str, transform: TransformDTO
) -> None:
    with conn:
        cursor = conn.execute(
            """
            UPDATE placed_instances
               SET pos_x = ?, pos_y = ?, pos_z = ?, rotation_y = ?
             WHERE id = ? AND layout_id = ?
            """,
            (
                transform.position.x, transform.position.y, transform.position.z,
                transform.rotation_y, instance_id, layout_id,
            ),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Instância não encontrada")