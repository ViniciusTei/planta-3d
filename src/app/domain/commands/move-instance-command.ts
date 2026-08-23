import { Command } from '../command'
import { LayoutStore } from '../layout-store'
import { Transform } from '../placed-instance'

export class MoveInstanceCommand implements Command {
  label = 'Mover instância'

  constructor(
    private instanceId: string,
    private from: Transform,
    private to: Transform,
  ) {}

  do(store: LayoutStore) { store.updateTransform(this.instanceId, this.to) }
  undo(store: LayoutStore) { store.updateTransform(this.instanceId, this.from) }
}