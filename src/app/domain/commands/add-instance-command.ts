import { Command } from "../command";
import { LayoutStore } from "../layout-store";
import { PlacedInstance } from "../placed-instance";

export class AddInstanceCommand implements Command {
  label = 'Adicionar instância'
  constructor(private instance: PlacedInstance) {}

  do(store: LayoutStore) { store.restoreInstance(this.instance) }
  undo(store: LayoutStore) { store.removeInstance(this.instance.id) }
}