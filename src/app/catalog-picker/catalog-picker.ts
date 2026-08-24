import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LayoutStore } from '../domain/layout-store';

@Component({
  selector: 'app-catalog-picker',
  imports: [],
  templateUrl: './catalog-picker.html',
  styleUrl: './catalog-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPicker {
  layoutStore = inject(LayoutStore)

  public getCatalog() {
    return Object.values(this.layoutStore.catalog())
  }

  public togglePlacement(catalogItemId: string) {
    this.layoutStore.togglePlacement(catalogItemId)
  }
}
