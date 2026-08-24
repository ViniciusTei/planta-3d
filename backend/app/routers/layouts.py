import sqlite3
from fastapi import APIRouter, Depends

from app.db import get_db
from app.repositories import layouts as layouts_repo
from app.schemas.geometry import TransformDTO
from app.schemas.layout import LayoutDTO, LayoutWriteDTO

router = APIRouter(prefix="/layouts", tags=["layouts"])


@router.get("/{layout_id}", response_model=LayoutDTO)
def get_layout(layout_id: str, conn: sqlite3.Connection = Depends(get_db)):
    return layouts_repo.get_layout(conn, layout_id)


@router.put("/{layout_id}", response_model=LayoutDTO)
def save_layout(
    layout_id: str,
    payload: LayoutWriteDTO,
    conn: sqlite3.Connection = Depends(get_db),
):
    return layouts_repo.replace_layout(conn, layout_id, payload)


# autosave: payload mínimo, sem devolver o layout inteiro de volta
@router.patch("/{layout_id}/instances/{instance_id}", status_code=204)
def update_instance_transform(
    layout_id: str,
    instance_id: str,
    transform: TransformDTO,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    layouts_repo.update_instance_transform(conn, layout_id, instance_id, transform)