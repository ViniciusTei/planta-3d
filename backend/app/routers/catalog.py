import sqlite3
from fastapi import APIRouter, Depends

from app.db import get_db
from app.repositories import catalog as catalog_repo
from app.schemas.catalog import CatalogItemDTO

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("", response_model=list[CatalogItemDTO])
def list_catalog(conn: sqlite3.Connection = Depends(get_db)):
    return catalog_repo.list_catalog_items(conn)