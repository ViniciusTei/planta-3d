import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Scene } from './scene/scene';
import { CatalogPicker } from './catalog-picker/catalog-picker';
import { LayoutStore } from './domain/layout-store';
import { CommandHistory } from './domain/command-history';
import { RemoveInstanceCommand } from './domain/commands/remove-instance-command';

@Component({
  selector: 'app-root',
  imports: [Scene, CatalogPicker],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'handleKeydown($event)',
  },
})
export class App {
  layoutStore = inject(LayoutStore);
  commandHistory = inject(CommandHistory);

  handleKeydown(event: KeyboardEvent) {
    if (this.handleUndoRedo(event)) return;
    this.handleDelete(event);
  }

  /** Devolve `true` quando consumiu a tecla, pra que o resto do handler não rode junto. */
  private handleUndoRedo(event: KeyboardEvent): boolean {
    const ctrlOuCmd = event.ctrlKey || event.metaKey;
    if (!ctrlOuCmd || event.key.toLowerCase() !== 'z') return false;

    event.preventDefault();
    if (event.shiftKey) {
      this.commandHistory.redo(this.layoutStore);
    } else {
      this.commandHistory.undo(this.layoutStore);
    }
    return true;
  }

  private handleDelete(event: KeyboardEvent) {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;

    const selecionadoId = this.layoutStore.selectedInstanceId();
    if (!selecionadoId) return;

    const instancia = this.layoutStore.instances().find((i) => i.id === selecionadoId);
    if (!instancia) return;

    event.preventDefault();
    this.commandHistory.execute(new RemoveInstanceCommand(instancia), this.layoutStore);
  }
}
