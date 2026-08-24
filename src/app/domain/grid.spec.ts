import { cellToWorld, isInsideFloor, snapToCellCenter, worldToCell } from './grid'

describe('worldToCell', () => {
  it('agrupa pontos do mesmo quadrado na mesma célula', () => {
    expect(worldToCell(0.1, 0.9)).toEqual({ col: 0, row: 0 })
    expect(worldToCell(0.9, 0.1)).toEqual({ col: 0, row: 0 })
  })

  it('trata coordenadas negativas sem cair na célula errada', () => {
    expect(worldToCell(-0.1, -0.1)).toEqual({ col: -1, row: -1 })
    expect(worldToCell(-1, -1)).toEqual({ col: -1, row: -1 })
  })
})

describe('cellToWorld', () => {
  it('devolve o centro da célula, não o canto', () => {
    expect(cellToWorld({ col: 0, row: 0 })).toEqual({ x: 0.5, z: 0.5 })
    expect(cellToWorld({ col: -1, row: 2 })).toEqual({ x: -0.5, z: 2.5 })
  })
})

describe('snapToCellCenter', () => {
  it('é estável: aplicar o snap no resultado do snap não move nada', () => {
    const primeiro = snapToCellCenter(3.27, -1.82)
    const segundo = snapToCellCenter(primeiro.x, primeiro.z)
    expect(segundo).toEqual(primeiro)
  })
})

describe('isInsideFloor', () => {
  it('aceita as células das bordas', () => {
    expect(isInsideFloor({ col: -10, row: -10 })).toBe(true)
    expect(isInsideFloor({ col: 9, row: 9 })).toBe(true)
  })

  it('recusa o que passou da borda', () => {
    expect(isInsideFloor({ col: -11, row: 0 })).toBe(false)
    expect(isInsideFloor({ col: 10, row: 0 })).toBe(false)
  })
})
