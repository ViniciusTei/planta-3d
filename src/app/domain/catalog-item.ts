export interface Vec3 { x: number; y: number; z: number }

interface SlotDefinition {
  id: string
  localPosition: Vec3
  acceptsKind: 'produto'
  maxItems: number
}

export interface CatalogItem {
  id: string
  kind: 'gondola' | 'freezer' | 'geladeira' | 'checkout' | 'estrutura' | 'equipamento' | 'personagem' | 'produto'
  name: string
  assetRef: string
  footprint: { width: number; depth: number; height: number }
  slots?: SlotDefinition[]
  metadata: Record<string, unknown>
}
