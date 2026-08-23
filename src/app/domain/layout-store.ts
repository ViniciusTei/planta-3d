import { computed, inject, Injectable, signal } from '@angular/core';
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';
import { CATALOG } from './catalog-data';
import { sign } from 'three/tsl';
import { CommandHistory } from './command-history';
import { AddInstanceCommand } from './commands/add-instance-command';

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  private commandHistory = inject(CommandHistory);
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

    const instancia = this.createInstanceData(catalogItemId, transform);
    this.commandHistory.execute(new AddInstanceCommand(instancia), this);
    this._selectedInstanceId.set(instancia.id);
    return instancia;
  }

  createInstanceData(catalogItemId: string, transform: Transform): PlacedInstance {
    if (!this.catalog[catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${catalogItemId}`);
    }
    return { id: crypto.randomUUID(), layoutId: 'layout-atual', catalogItemId, transform };
  }

  restoreInstance(instance: PlacedInstance) {
    this._instances.update(lista => [...lista, instance]);
  }
}
