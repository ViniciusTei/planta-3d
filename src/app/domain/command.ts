import { LayoutStore } from './layout-store'

export interface Command {
  do(store: LayoutStore): void
  undo(store: LayoutStore): void
  label: string
}