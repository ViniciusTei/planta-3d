from typing import Literal
from .geometry import Vec3DTO, CamelModel

CatalogKind = Literal[
    "gondola", "freezer", "geladeira", "checkout",
    "estrutura", "equipamento", "personagem", "produto",
]


class Footprint(CamelModel):
    width: float
    depth: float
    height: float


class SlotDefinition(CamelModel):
    id: str
    local_position: Vec3DTO
    accepts_kind: Literal["produto"]
    max_items: int


class CatalogItemDTO(CamelModel):
    id: str
    kind: CatalogKind
    name: str
    asset_ref: str
    footprint: Footprint
    slots: list[SlotDefinition] | None = None
    metadata: dict = {}