import { Component, inject } from '@angular/core';
import { LayoutStore } from '../domain/layout-store';

@Component({
  selector: 'app-catalog-picker',
  imports: [],
  templateUrl: './catalog-picker.html',
  styleUrl: './catalog-picker.scss',
})
export class CatalogPicker {
  layoutStore = inject(LayoutStore)

  public getCatalog() {
    return Object.values(this.layoutStore.catalog)
  }

  public getCatalogItem(catalogItemId: string) {
    return this.layoutStore.selectOnly(catalogItemId)
  }
}
