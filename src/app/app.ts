import { Component, HostListener, inject, signal } from '@angular/core';
import { Scene } from './scene/scene'
import { CatalogPicker } from './catalog-picker/catalog-picker';
import { LayoutStore } from './domain/layout-store';
import { CommandHistory } from './domain/command-history';

@Component({
  selector: 'app-root',
  imports: [Scene, CatalogPicker],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  layoutStore = inject(LayoutStore);
  commandHistory = inject(CommandHistory);

  @HostListener('document:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent) {
    const ctrlOuCmd = event.ctrlKey || event.metaKey;
    if (!ctrlOuCmd || event.key.toLowerCase() !== 'z') return;

    event.preventDefault();
    if (event.shiftKey) {
      this.commandHistory.redo(this.layoutStore);
    } else {
      this.commandHistory.undo(this.layoutStore);
    }
  }
}
