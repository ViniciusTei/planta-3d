import { Injectable, signal } from '@angular/core'
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  readonly catalog: Record<string, CatalogItem> = {  
    'gondola-padrao-0121': {
      id: 'gondola-padrao-0121',
      kind: 'gondola',
      name: 'Gôndola padrão 1,20m',
      assetRef: 'models/Box.glb',
      footprint: { width: 1, depth: 0.6, height: 1.8 },
      metadata: {}
    },
    'shelf-bags-01': {
      id: 'shelf-bags-01',
      kind: 'gondola',
      name: 'Prateleira com sacolas',
      assetRef: 'models/shelf-bags.glb',
      footprint: { width: 0.8, depth: 0.7, height: 0.9 },
      metadata: {}
    }
  }

  private readonly _instances = signal<PlacedInstance[]>([])
  readonly instances = this._instances.asReadonly()

  addInstance(params: {
    catalogItemId: string
    transform: Transform
    parentInstanceId?: string
    slotId?: string
  }): PlacedInstance {
    if (!this.catalog[params.catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${params.catalogItemId}`)
    }

    const instance: PlacedInstance = {
      id: crypto.randomUUID(),
      layoutId: 'layout-atual',  // fixo por enquanto — sem múltiplos layouts ainda
      ...params
    }

    this._instances.update(lista => [...lista, instance])
    return instance
  }

  removeInstance(instanceId: string) {
    this._instances.update(lista => lista.filter(i => i.id !== instanceId))
  }

  updateTransform(instanceId: string, transform: Transform) {
    this._instances.update(lista =>
      lista.map(i => i.id === instanceId ? { ...i, transform } : i)
    )
  }
}