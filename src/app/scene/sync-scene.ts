import { PlacedInstance } from '../domain/placed-instance'
import { CatalogItem } from '../domain/catalog-item'

export interface SceneSyncTarget {
  getManagedObjectIds(): string[]
  has(instanceId: string): boolean
  addInstance(instance: PlacedInstance, catalogItem: CatalogItem): void
  updateTransform(instanceId: string, transform: PlacedInstance['transform']): void
  removeInstance(instanceId: string): void
}

export interface LayoutSnapshot {
  instances: PlacedInstance[]
  catalog: Record<string, CatalogItem>
}

export function syncScene(state: LayoutSnapshot, engine: SceneSyncTarget) {
  const desiredIds = new Set(state.instances.map(i => i.id))

  // remove da cena o que não existe mais no estado
  for (const managedId of engine.getManagedObjectIds()) {
    if (!desiredIds.has(managedId)) {
      engine.removeInstance(managedId)
    }
  }

  // adiciona o que é novo, atualiza o que já existe
  for (const instance of state.instances) {
    const catalogItem = state.catalog[instance.catalogItemId]
    if (!catalogItem) {
      console.warn(`Instância ${instance.id} referencia catalogItemId inexistente: ${instance.catalogItemId}`)
      continue
    }

    if (!engine.has(instance.id)) {
      engine.addInstance(instance, catalogItem)
    } else {
      engine.updateTransform(instance.id, instance.transform)
    }
  }
}