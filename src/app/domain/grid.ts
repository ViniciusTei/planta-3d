/**
 * Responsabilidade única: a matemática do piso quadriculado. Tudo aqui é função
 * pura — nenhuma dependência de three.js ou de Angular — pra que a regra de
 * "onde essa peça pousa" possa ser testada sem subir uma cena.
 */

/** Lado da célula, em metros. Os modelos do catálogo são desenhados em tiles de 1m. */
export const CELL_SIZE = 1

/** Metade do lado do piso, em metros — o piso é um quadrado centrado na origem. */
export const FLOOR_HALF_SIZE = 10

export interface Cell {
  col: number
  row: number
}

/** Descobre em qual célula um ponto do mundo caiu. */
export function worldToCell(x: number, z: number): Cell {
  return {
    col: Math.floor(x / CELL_SIZE),
    row: Math.floor(z / CELL_SIZE),
  }
}

/** Devolve o centro da célula, que é onde a peça de fato pousa. */
export function cellToWorld(cell: Cell): { x: number; z: number } {
  return {
    x: cell.col * CELL_SIZE + CELL_SIZE / 2,
    z: cell.row * CELL_SIZE + CELL_SIZE / 2,
  }
}

/** Atalho para o caminho completo: ponto solto do mouse -> centro da célula. */
export function snapToCellCenter(x: number, z: number): { x: number; z: number } {
  return cellToWorld(worldToCell(x, z))
}

export function isInsideFloor(cell: Cell): boolean {
  const limite = FLOOR_HALF_SIZE / CELL_SIZE
  return cell.col >= -limite && cell.col < limite && cell.row >= -limite && cell.row < limite
}
