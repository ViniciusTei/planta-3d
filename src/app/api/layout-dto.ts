import { Transform } from '../domain/placed-instance';

export interface PlacedInstanceDTO {
  id: string;
  catalogItemId: string;
  transform: Transform;
  parentInstanceId: string | null;
  slotId: string | null;
  overrides: Record<string, unknown> | null;
}

export interface LayoutDTO {
  id: string;
  storeId: string;
  version: number;
  updatedAt: string;
  instances: PlacedInstanceDTO[];
}

export interface LayoutWriteDTO {
  version: number;
  instances: PlacedInstanceDTO[];
}