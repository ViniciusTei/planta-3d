import { Injectable } from '@angular/core'
import { Command } from './command'
import { LayoutStore } from './layout-store'

@Injectable({ providedIn: 'root' })
export class CommandHistory {
  private undoStack: Command[] = []
  private redoStack: Command[] = []

  execute(cmd: Command, store: LayoutStore) {
    cmd.do(store)
    this.undoStack.push(cmd)
    this.redoStack = []  // uma ação nova invalida qualquer redo pendente
  }

  undo(store: LayoutStore) {
    const cmd = this.undoStack.pop()
    if (!cmd) return
    cmd.undo(store)
    this.redoStack.push(cmd)
  }

  redo(store: LayoutStore) {
    const cmd = this.redoStack.pop()
    if (!cmd) return
    cmd.do(store)
    this.undoStack.push(cmd)
  }
}