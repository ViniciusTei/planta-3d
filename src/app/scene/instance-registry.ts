export class InstanceRegistry {
  private byInstanceId = new Map<string, { catalogItemId: string; index: number }>()
  private byIndex = new Map<string, string>() // chave no formato `${catalogItemId}:${index}`

  private key(catalogItemId: string, index: number) {
    return `${catalogItemId}:${index}`
  }

  public set(instanceId: string, catalogItemId: string, index: number) {
    this.byInstanceId.set(instanceId, { catalogItemId, index })
    this.byIndex.set(this.key(catalogItemId, index), instanceId)
  }

  public getRef(instanceId: string) {
    return this.byInstanceId.get(instanceId)
  }

  public has(instanceId: string) {
    return this.byInstanceId.has(instanceId)
  }

  public delete(instanceId:string) {
    const ref = this.byInstanceId.get(instanceId)
    if (ref) this.byIndex.delete(this.key(ref.catalogItemId, ref.index))
    this.byInstanceId.delete(instanceId)
  }

  public keys() {
    return this.byInstanceId.keys()
  }

  public reindex(instanceId: string, newIndex: number) {
    const ref = this.byInstanceId.get(instanceId)
    if (!ref) return

    this.byIndex.delete(this.key(ref.catalogItemId, ref.index))  // limpa a entrada reversa antiga
    ref.index = newIndex
    this.byIndex.set(this.key(ref.catalogItemId, newIndex), instanceId)  // grava a nova
  }

  public getInstanceId(catalogItemId: string, index: number) {
    return this.byIndex.get(this.key(catalogItemId, index))
  }

}