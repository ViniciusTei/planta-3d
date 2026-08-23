import { PlacedInstance, Transform } from './placed-instance'
import { CatalogItem } from './catalog-item'

export interface AABB {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export function getAABB(transform: Transform, footprint: CatalogItem['footprint']): AABB {
  const halfWidth = footprint.width / 2
  const halfDepth = footprint.depth / 2
  return {
    minX: transform.position.x - halfWidth,
    maxX: transform.position.x + halfWidth,
    minZ: transform.position.z - halfDepth,
    maxZ: transform.position.z + halfDepth,
  }
}

export function overlaps(a: AABB, b: AABB): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ
}

export function intersectsAny(
  candidateInstanceId: string,
  candidateCatalogItemId: string,
  candidateTransform: Transform,
  instances: PlacedInstance[],
  catalog: Record<string, CatalogItem>,
): boolean {
  const candidateItem = catalog[candidateCatalogItemId]
  if (!candidateItem) return false

  const candidateBox = getAABB(candidateTransform, candidateItem.footprint)

  return instances
    .filter(i => i.id !== candidateInstanceId)  // nunca compara a instância com ela mesma
    .some(other => {
      const otherItem = catalog[other.catalogItemId]
      return otherItem ? overlaps(candidateBox, getAABB(other.transform, otherItem.footprint)) : false
    })
}