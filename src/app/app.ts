import { Component, signal } from '@angular/core';
import { Scene } from './scene/scene'
import { CatalogPicker } from './catalog-picker/catalog-picker';

@Component({
  selector: 'app-root',
  imports: [Scene, CatalogPicker],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('planta-3d');
}
