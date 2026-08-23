import { overlaps, intersectsAny } from './collision'
describe('overlaps', () => {

  it('detecta sobreposição real', () => {
    const a = { minX: 0, maxX: 2, minZ: 0, maxZ: 2 }
    const b = { minX: 1, maxX: 3, minZ: 1, maxZ: 3 }
    expect(overlaps(a, b)).toBe(true)
  })

  it('não detecta sobreposição quando as caixas estão separadas', () => {
    const a = { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }
    const b = { minX: 5, maxX: 6, minZ: 5, maxZ: 6 }
    expect(overlaps(a, b)).toBe(false)
  })

  it('caixas apenas encostando na borda não contam como sobreposição', () => {
    const a = { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }
    const b = { minX: 1, maxX: 2, minZ: 0, maxZ: 1 }  // b começa exatamente onde a termina
    expect(overlaps(a, b)).toBe(false)
  })
})

describe('intersectsAny', () => {
  it('nunca compara a instância candidata com ela mesma', () => {
    const instancia = instanceFake('a', 'gondola-1', { position: { x: 0, y: 0, z: 0 }, rotationY: 0 })
    const resultado = intersectsAny('a', 'gondola-1', instancia.transform, [instancia], catalogFake)
    expect(resultado).toBe(false)
  })
})