import { InstanceRegistry } from './instance-registry'

describe('InstanceRegistry', () => {
  it('vai e volta entre instanceId e o índice dentro do mesh', () => {
    const registry = new InstanceRegistry()
    registry.set('a', 'gondola', 0)

    expect(registry.getRef('a')).toEqual({ catalogItemId: 'gondola', index: 0 })
    expect(registry.getInstanceId('gondola', 0)).toBe('a')
  })

  it('reindex move o caminho de ida e o de volta juntos', () => {
    const registry = new InstanceRegistry()
    registry.set('a', 'gondola', 2)
    registry.reindex('a', 1)

    expect(registry.getRef('a')!.index).toBe(1)
    expect(registry.getInstanceId('gondola', 1)).toBe('a')
    expect(registry.getInstanceId('gondola', 2)).toBeUndefined()
  })

  // o swap-remove do InstanceManager reindexa a última instância PRA CIMA do índice que
  // está sendo liberado, e só depois apaga a removida — que ainda carrega aquele índice
  it('no swap-remove, apagar a instância removida não pode órfãnar quem herdou o índice', () => {
    const registry = new InstanceRegistry()
    registry.set('a', 'gondola', 0)
    registry.set('b', 'gondola', 1) // será removida
    registry.set('c', 'gondola', 2) // última: assume o índice de b

    registry.reindex('c', 1)
    registry.delete('b')

    expect(registry.getInstanceId('gondola', 1)).toBe('c')
    expect(registry.getRef('c')).toEqual({ catalogItemId: 'gondola', index: 1 })
    expect(registry.has('b')).toBe(false)
  })

  it('remover a última instância limpa a própria entrada reversa', () => {
    const registry = new InstanceRegistry()
    registry.set('a', 'gondola', 0)
    registry.delete('a')

    expect(registry.has('a')).toBe(false)
    expect(registry.getInstanceId('gondola', 0)).toBeUndefined()
  })
})
