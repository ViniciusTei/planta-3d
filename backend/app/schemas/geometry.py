from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

class CamelModel(BaseModel):
  model_config = ConfigDict(
    alias_generator=to_camel,
    populate_by_name=True,
  )

class Vec3DTO(CamelModel):
  x: float
  y: float
  z: float

class TransformDTO(CamelModel):
  position: Vec3DTO
  rotation_y: float = Field(ge=-3.14159, le=3.14159)
  scale: Vec3DTO | None = None