import { computed, Injectable, signal } from '@angular/core';
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';
import { CATALOG } from './catalog-data';
import { sign } from 'three/tsl';

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  readonly catalog: Record<string, CatalogItem> = CATALOG;

  private readonly _instances = signal<PlacedInstance[]>([]);
  readonly instances = this._instances.asReadonly();

  readonly selectedCatalogItemId = computed(() => {
    const id = this._selectedInstanceId();
    return this._instances().find(i => i.id === id)?.catalogItemId ?? null
  });

  private readonly _selectedInstanceId = signal<string | null>(null);
  readonly selectedInstanceId = this._selectedInstanceId.asReadonly();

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
    if (this._selectedInstanceId() === instanceId) {
      this._selectedInstanceId.set(null)
    }
  }

  updateTransform(instanceId: string, transform: Transform) {
    this._instances.update((lista) =>
      lista.map((i) => (i.id === instanceId ? { ...i, transform } : i)),
    );
  }

  selectInstance(instanceId: string | null) {
    this._selectedInstanceId.set(instanceId);
  }

  placeNewInstance(catalogItemId: string): PlacedInstance {
    if (!this.catalog[catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${catalogItemId}`);
    }

    // espalha os itens novos numa grade simples, só pra não nascerem
    // todos empilhados exatamente na origem — não substitui o AABB, é só ponto de partida
    const indice = this._instances().length;
    const espaco = 1.5;
    const porLinha = 5;
    const transform: Transform = {
      position: {
        x: (indice % porLinha) * espaco,
        y: 0,
        z: Math.floor(indice / porLinha) * espaco,
      },
      rotationY: 0,
    };

    const instancia = this.addInstance({ catalogItemId, transform });
    this._selectedInstanceId.set(instancia.id);
    return instancia;
  }
}
