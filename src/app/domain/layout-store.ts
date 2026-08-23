import { computed, Injectable, signal } from '@angular/core';
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';
import { CATALOG } from './catalog-data';

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  readonly catalog: Record<string, CatalogItem> = CATALOG

  private readonly _instances = signal<PlacedInstance[]>([]);
  readonly instances = this._instances.asReadonly();

  readonly selectedCatalogItemId = computed(() => this._instances()[0]?.catalogItemId ?? null);

  selectOnly(catalogItemId: string) {
    if (!this.catalog[catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${catalogItemId}`);
    }

    this._instances.set([]);
    this.addInstance({
      catalogItemId,
      transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
    });
  }

  addInstance(params: {
    catalogItemId: string;
    transform: Transform;
    parentInstanceId?: string;
    slotId?: string;
  }): PlacedInstance {
    if (!this.catalog[params.catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${params.catalogItemId}`);
    }

    const instance: PlacedInstance = {
      id: crypto.randomUUID(),
      layoutId: 'layout-atual', // fixo por enquanto — sem múltiplos layouts ainda
      ...params,
    };

    this._instances.update((lista) => [...lista, instance]);
    return instance;
  }

  removeInstance(instanceId: string) {
    this._instances.update((lista) => lista.filter((i) => i.id !== instanceId));
  }

  updateTransform(instanceId: string, transform: Transform) {
    this._instances.update((lista) =>
      lista.map((i) => (i.id === instanceId ? { ...i, transform } : i)),
    );
  }

  selectInstance(instanceId: string | null) {
    if (!instanceId) null
    return this._instances().find(i => i.id === instanceId)
  }

}
