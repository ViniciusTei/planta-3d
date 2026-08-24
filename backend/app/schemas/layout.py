from .geometry import CamelModel, TransformDTO

class PlacedInstanceDTO(CamelModel):
    id: str
    catalog_item_id: str
    transform: TransformDTO
    parent_instance_id: str | None = None
    slot_id: str | None = None
    overrides: dict | None = None

class LayoutDTO(CamelModel):
    id: str
    store_id: str
    version: int
    updated_at: str
    instances: list[PlacedInstanceDTO]

# o que o cliente ENVIA no PUT — sem id nem instances[].layoutId,
# que já vêm da URL, e version é só "a última que eu vi", nunca escrita direto
class LayoutWriteDTO(CamelModel):
    version: int
    instances: list[PlacedInstanceDTO]