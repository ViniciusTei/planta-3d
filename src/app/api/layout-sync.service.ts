import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { debounceTime, filter, firstValueFrom, switchMap } from 'rxjs';

import { CURRENT_LAYOUT_ID, LayoutStore } from '../domain/layout-store';
import { Transform } from '../domain/placed-instance';
import { LayoutApiService } from './layout-api.service';
import { LayoutWriteDTO } from './layout-dto';
import { toPlacedInstanceDTO, toPlacedInstances } from './layout-mapper';

@Injectable({ providedIn: 'root' })
export class LayoutSyncService {
  private api = inject(LayoutApiService);
  private store = inject(LayoutStore);

  private readonly _isLoading = signal(true);
  readonly isLoading = this._isLoading.asReadonly();

  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  constructor() {
    toObservable(this.store.lastTransformChange)
      .pipe(
        filter(
          (change): change is { instanceId: string; transform: Transform } => change !== null,
        ),
        debounceTime(400),
        switchMap((change) =>
          this.api.patchInstanceTransform(CURRENT_LAYOUT_ID, change.instanceId, change.transform),
        ),
        takeUntilDestroyed(),
      )
      .subscribe({ error: (err) => console.error('Autosave falhou', err) });
  }

  async load(): Promise<void> {
    this._isLoading.set(true);
    this._error.set(null);
    try {
      const [catalogItems, layout] = await Promise.all([
        firstValueFrom(this.api.getCatalog()),
        firstValueFrom(this.api.getLayout(CURRENT_LAYOUT_ID)),
      ]);
      this.store.setCatalog(Object.fromEntries(catalogItems.map((item) => [item.id, item])));
      this.store.applyServerLayout(toPlacedInstances(layout), layout.version);
    } catch (err) {
      this._error.set('Não foi possível carregar o layout.');
      console.error(err);
    } finally {
      this._isLoading.set(false);
    }
  }

  async save(): Promise<void> {
    const payload: LayoutWriteDTO = {
      version: this.store.version(),
      instances: this.store.instances().map(toPlacedInstanceDTO),
    };

    try {
      const updated = await firstValueFrom(this.api.saveLayout(CURRENT_LAYOUT_ID, payload));
      this.store.applyServerLayout(toPlacedInstances(updated), updated.version);
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 409) {
        console.warn('Versão desatualizada — recarregando o layout do servidor');
        await this.load();
        return;
      }
      console.error('Falha ao salvar o layout', err);
    }
  }
}