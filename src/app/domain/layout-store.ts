import { computed, inject, Injectable, signal } from '@angular/core';
import { CatalogItem } from './catalog-item';
import { PlacedInstance, Transform } from './placed-instance';
import { CommandHistory } from './command-history';
import { AddInstanceCommand } from './commands/add-instance-command';

export const CURRENT_LAYOUT_ID = 'layout-atual'

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  private commandHistory = inject(CommandHistory);
  private readonly _catalog = signal<Record<string, CatalogItem>>({});
  readonly catalog = this._catalog.asReadonly();

  private readonly _version = signal(1);
  readonly version = this._version.asReadonly();

  private readonly _lastTransformChange = 
    signal<{ instanceId: string; transform: Transform } | null>(null);
  readonly lastTransformChange = this._lastTransformChange.asReadonly();

  setCatalog(catalog: Record<string, CatalogItem>) {
    this._catalog.set(catalog);
  }

  applyServerLayout(instances: PlacedInstance[], version: number) {
    this._instances.set(instances)
    this._version.set(version);
  }

  private readonly _instances = signal<PlacedInstance[]>([]);
  readonly instances = this._instances.asReadonly();

  readonly selectedCatalogItemId = computed(() => {
    const id = this._selectedInstanceId();
    return this._instances().find(i => i.id === id)?.catalogItemId ?? null
  });

  private readonly _selectedInstanceId = signal<string | null>(null);
  readonly selectedInstanceId = this._selectedInstanceId.asReadonly();

  /** Qual item do catálogo está "na mão" do usuário, esperando um clique no piso. */
  private readonly _placementCatalogItemId = signal<string | null>(null);
  readonly placementCatalogItemId = this._placementCatalogItemId.asReadonly();

  selectOnly(catalogItemId: string) {
    if (!this.catalog()[catalogItemId]) {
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
    if (!this.catalog()[params.catalogItemId]) {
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
    this._lastTransformChange.set({ instanceId, transform })
  }

  selectInstance(instanceId: string | null) {
    if (instanceId) this._placementCatalogItemId.set(null); // selecionar e colocar são modos exclusivos
    this._selectedInstanceId.set(instanceId);
  }

  /** Coloca o item "na mão" do usuário — a peça só entra no layout quando ele clicar no piso. */
  startPlacement(catalogItemId: string) {
    if (!this.catalog()[catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${catalogItemId}`);
    }
    this._selectedInstanceId.set(null);
    this._placementCatalogItemId.set(catalogItemId);
  }

  cancelPlacement() {
    this._placementCatalogItemId.set(null);
  }

  /** Clicar de novo no mesmo item do catálogo larga a peça em vez de reiniciar o modo. */
  togglePlacement(catalogItemId: string) {
    if (this._placementCatalogItemId() === catalogItemId) {
      this.cancelPlacement();
      return;
    }
    this.startPlacement(catalogItemId);
  }

  /**
   * Confirma a peça na posição escolhida pelo mouse. Não seleciona a instância nova:
   * o modo de colocação continua ativo pra permitir colocar várias em sequência.
   */
  placeAt(catalogItemId: string, transform: Transform): PlacedInstance {
    const instancia = this.createInstanceData(catalogItemId, transform);
    this.commandHistory.execute(new AddInstanceCommand(instancia), this);
    return instancia;
  }

  createInstanceData(catalogItemId: string, transform: Transform): PlacedInstance {
    if (!this.catalog()[catalogItemId]) {
      throw new Error(`catalogItemId desconhecido: ${catalogItemId}`);
    }
    return { id: crypto.randomUUID(), layoutId: 'layout-atual', catalogItemId, transform };
  }

  restoreInstance(instance: PlacedInstance) {
    this._instances.update(lista => [...lista, instance]);
  }
}
