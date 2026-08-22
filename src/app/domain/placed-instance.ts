import { Vec3 } from "./catalog-item";

export interface Transform {
  position: Vec3
  rotationY: number
  scale?: Vec3
}

export interface PlacedInstance {
  id: string
  layoutId: string
  catalogItemId: string
  transform: Transform
  parentInstanceId?: string
  slotId?: string
  overrides?: Record<string, unknown>
}
