import { Injectable, signal } from '@angular/core';
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';

@Injectable({
  providedIn: 'root',
})
export class LayoutStore {
  readonly catalog: Record<string, CatalogItem> = {
    'gondola-padrao': {
      id: 'gondola-padrao-0121',
      kind: 'gondola',
      name: 'Gôndola padrão 1,20m',
      assetRef: 'models/Box.glb',
      footprint: { width: 1, depth: 0.6, height: 1.8 },
      metadata: {}
    }
  }

  instances = signal([] as PlacedInstance[])

  public addInstance(instance: { catalogItemId: string; transform: Transform }) {
    const newInstance = {
      id: 'placed-instance',
      layoutId: 'layout-id',
      ...instance,
    } as PlacedInstance
    
    const catalogItemExists =
      Object
        .entries(this.catalog)
        .find(([_, item]) => item.id === newInstance.catalogItemId)
    if (!catalogItemExists) {
      throw new Error('Catalog Item does not exists')
    }

    this.instances.update(old => [...old, newInstance])
    return newInstance
  }
}
