import {
  BufferGeometry,
  Color,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  Quaternion,
  Scene,
  Vector3,
} from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/Addons.js';
import { CatalogItem } from '../domain/catalog-item';
import { PlacedInstance, Transform } from '../domain/placed-instance';
import { InstanceRegistry } from './instance-registry';
import { ModelLoader } from './model-loader';

const CAPACIDADE_MAXIMA = 50;

/**
 * Responsabilidade única: transformar instâncias de catálogo em geometria
 * renderizada (InstancedMesh) — incluindo a cor de cada instância — e saber
 * ir e voltar entre um instanceId de domínio e a posição dele dentro de um
 * mesh (via InstanceRegistry).
 * A SceneEngine não sabe mais como uma instância vira triângulos na tela.
 */
export class InstanceManager {
  private geometryCache = new Map<string, { geometry: BufferGeometry; material: Material }>();
  private instancedMeshes = new Map<string, InstancedMesh>();
  private registry = new InstanceRegistry();

  private readonly baseColor = new Color(1, 1, 1);
  private readonly colorHighlight = new Color(0xffaa33);
  private highlightedRef: { catalogItemId: string; index: number } | null = null;

  constructor(private scene: Scene) {}

  public async preload(catalogItem: CatalogItem, modelLoader: ModelLoader) {
    if (this.geometryCache.has(catalogItem.id)) return;

    const model = await modelLoader.load(catalogItem.assetRef);
    model.updateMatrixWorld(true); // garante que matrixWorld de cada filho está calculada

    const geometriasParaFundir: BufferGeometry[] = [];
    let materialCompartilhado: Material | undefined;

    model.traverse((object) => {
      if (object instanceof Mesh) {
        const geometriaLocal = object.geometry.clone();
        geometriaLocal.applyMatrix4(object.matrixWorld);
        geometriasParaFundir.push(geometriaLocal);

        if (!materialCompartilhado) {
          materialCompartilhado = object.material as Material;
        }
      }
    });

    if (geometriasParaFundir.length === 0) {
      throw new Error(`Nenhuma malha encontrada em ${catalogItem.assetRef}`);
    }
    if (!materialCompartilhado) {
      throw new Error(`Nenhum material encontrado em ${catalogItem.assetRef}`);
    }

    const geometriaFinal = BufferGeometryUtils.mergeGeometries(geometriasParaFundir, false);

    // mesma correção de pivot de sempre, agora sobre a geometria já fundida
    geometriaFinal.computeBoundingBox();
    const minY = geometriaFinal.boundingBox!.min.y;
    geometriaFinal.translate(0, -minY, 0);

    this.geometryCache.set(catalogItem.id, {
      geometry: geometriaFinal,
      material: materialCompartilhado,
    });
  }

  /**
   * O three calcula a bounding sphere/box da InstancedMesh uma única vez e cacheia.
   * Como ela é o primeiro teste do raycast E do frustum culling, um cache velho faz
   * peça colocada longe virar não-clicável (e sumir da tela ao girar a câmera).
   * Zerar obriga o recálculo preguiçoso no próximo uso.
   */
  private invalidateBounds(mesh: InstancedMesh) {
    mesh.boundingSphere = null;
    mesh.boundingBox = null;
  }

  private composeMatrixFromTransform(transform: Transform): Matrix4 {
    const position = new Vector3(transform.position.x, transform.position.y, transform.position.z);
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    const scale = transform.scale
      ? new Vector3(transform.scale.x, transform.scale.y, transform.scale.z)
      : new Vector3(1, 1, 1);

    return new Matrix4().compose(position, quaternion, scale);
  }

  public add(instance: PlacedInstance, catalogItem: CatalogItem) {
    const ready = this.geometryCache.get(catalogItem.id);
    if (!ready) throw new Error(`Geometria de ${catalogItem.id} não foi pré-carregada`);

    let mesh = this.instancedMeshes.get(catalogItem.id);
    if (!mesh) {
      mesh = new InstancedMesh(ready.geometry, ready.material, CAPACIDADE_MAXIMA);
      mesh.count = 0;
      mesh.castShadow = true; // sem isso a peça não projeta sombra e parece flutuar
      mesh.receiveShadow = true; // peças vizinhas sombreiam umas às outras
      mesh.userData['catalogItemId'] = catalogItem.id; // necessário pra resolver o pick de volta pro instanceId
      this.scene.add(mesh);
      this.instancedMeshes.set(catalogItem.id, mesh);
    }
    const index = mesh.count;
    mesh.count += 1;
    const matrix = this.composeMatrixFromTransform(instance.transform);
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, this.baseColor);
    mesh.instanceColor!.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true; // OBRIGATÓRIO, senão a GPU não recebe a atualização
    this.invalidateBounds(mesh);
    this.registry.set(instance.id, catalogItem.id, index);
  }

  public updateTransform(instanceId: string, transform: Transform) {
    const ref = this.registry.getRef(instanceId);
    if (!ref) throw new Error('Fail to find instance');
    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) throw new Error('Fail to find mesh');
    const matrix = this.composeMatrixFromTransform(transform);
    mesh.setMatrixAt(ref.index, matrix);
    mesh.instanceMatrix.needsUpdate = true;
    this.invalidateBounds(mesh);
  }

  public remove(instanceId: string) {
    const ref = this.registry.getRef(instanceId);
    if (!ref) throw new Error('Fail to find instance');

    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) throw new Error('Fail to find mesh');

    const lastIndex = mesh.count - 1;

    if (ref.index !== lastIndex) {
      // swap-remove: traz a matriz da última instância ativa pro índice que está liberando
      const lastMatrix = new Matrix4();
      mesh.getMatrixAt(lastIndex, lastMatrix);
      mesh.setMatrixAt(ref.index, lastMatrix);

      const lastColor = new Color();
      mesh.getColorAt(lastIndex, lastColor);
      mesh.setColorAt(ref.index, lastColor);
      mesh.instanceColor!.needsUpdate = true;

      // atualiza QUEM tinha esse último índice — agora ele está no índice do removido
      const instanceIdMovido = this.registry.getInstanceId(ref.catalogItemId, lastIndex);
      if (instanceIdMovido) this.registry.reindex(instanceIdMovido, ref.index);
    }

    mesh.count -= 1;
    mesh.instanceMatrix.needsUpdate = true;
    this.invalidateBounds(mesh);
    this.registry.delete(instanceId);
  }

  /** Pinta a instância com a cor de seleção. Só uma instância fica destacada por vez. */
  public highlight(instanceId: string) {
    const ref = this.registry.getRef(instanceId);
    if (!ref) return;
    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) return;

    mesh.setColorAt(ref.index, this.colorHighlight);
    mesh.instanceColor!.needsUpdate = true;
    this.highlightedRef = ref;
  }

  public clearHighlight() {
    if (!this.highlightedRef) return;
    const mesh = this.instancedMeshes.get(this.highlightedRef.catalogItemId);
    if (mesh) {
      mesh.setColorAt(this.highlightedRef.index, this.baseColor);
      mesh.instanceColor!.needsUpdate = true;
    }
    this.highlightedRef = null;
  }

  public getManagedObjectIds(): string[] {
    return Array.from(this.registry.keys());
  }

  public has(instanceId: string): boolean {
    return this.registry.has(instanceId);
  }

  /** Geometria já fundida e com o pivot corrigido — o fantasma de colocação reusa a mesma. */
  public getGeometry(catalogItemId: string): BufferGeometry | undefined {
    return this.geometryCache.get(catalogItemId)?.geometry;
  }

  public getAllMeshes(): InstancedMesh[] {
    return Array.from(this.instancedMeshes.values());
  }

  /** Traduz um resultado de raycast (mesh + índice numérico da instância) de volta pro instanceId de domínio. */
  public resolveInstanceId(mesh: InstancedMesh, meshInstanceIndex: number): string | null {
    const catalogItemId = mesh.userData['catalogItemId'] as string | undefined;
    if (!catalogItemId) return null;
    return this.registry.getInstanceId(catalogItemId, meshInstanceIndex) ?? null;
  }
}
