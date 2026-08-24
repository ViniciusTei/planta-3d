import { PlacedInstance } from '../domain/placed-instance';
import { LayoutDTO, LayoutWriteDTO, PlacedInstanceDTO } from './layout-dto';

export function toPlacedInstance(dto: PlacedInstanceDTO, layoutId: string): PlacedInstance {
  return {
    id: dto.id,
    layoutId,
    catalogItemId: dto.catalogItemId,
    transform: dto.transform,
    parentInstanceId: dto.parentInstanceId ?? undefined,
    slotId: dto.slotId ?? undefined,
    overrides: dto.overrides ?? undefined,
  };
}

export function toPlacedInstances(layout: LayoutDTO): PlacedInstance[] {
  return layout.instances.map((dto) => toPlacedInstance(dto, layout.id));
}

// sentido inverso, pro PUT (fase 05)
export function toPlacedInstanceDTO(instance: PlacedInstance): PlacedInstanceDTO {
  return {
    id: instance.id,
    catalogItemId: instance.catalogItemId,
    transform: instance.transform,
    parentInstanceId: instance.parentInstanceId ?? null,
    slotId: instance.slotId ?? null,
    overrides: instance.overrides ?? null,
  };
}