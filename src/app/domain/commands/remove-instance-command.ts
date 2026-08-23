import { Command } from "../command";
import { LayoutStore } from "../layout-store";
import { PlacedInstance } from "../placed-instance";

export class RemoveInstanceCommand implements Command {
  label = 'Remover instância'
  constructor(private instance: PlacedInstance) {}  // captura o objeto INTEIRO antes de remover

  do(store: LayoutStore) { store.removeInstance(this.instance.id) }
  undo(store: LayoutStore) { store.restoreInstance(this.instance) }
}