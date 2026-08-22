import { Injectable } from '@angular/core';
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  Color,
  DirectionalLight,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { BufferGeometryUtils, OrbitControls } from 'three/examples/jsm/Addons.js';
import { PlacedInstance, Transform } from '../domain/placed-instance';
import { CatalogItem } from '../domain/catalog-item';
import { ModelLoader } from './model-loader';

const CAPACIDADE_MAXIMA = 50;

@Injectable({
  providedIn: 'root',
})
export class SceneEngine {
  private scene!: Scene;
  private camera!: PerspectiveCamera;
  private renderer!: WebGLRenderer;
  private controls!: OrbitControls;
  private floor!: Mesh;
  private canvasSize!: { width: number; height: number };
  private instancedMeshes = new Map<string, InstancedMesh>();
  private instanceIndexById = new Map<string, { catalogItemId: string; index: number }>();
  private geometryCache = new Map<string, { geometry: BufferGeometry; material: Material }>();

  public async preloadCatalogItem(catalogItem: CatalogItem, modelLoader: ModelLoader) {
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

  public getManagedObjectIds(): string[] {
    return Array.from(this.instanceIndexById.keys());
  }

  public has(instaceId: string): boolean {
    return this.instanceIndexById.has(instaceId);
  }

  private composeMatrixFromTransform(transform: Transform): Matrix4 {
    const position = new Vector3(transform.position.x, transform.position.y, transform.position.z);
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    const scale = transform.scale
      ? new Vector3(transform.scale.x, transform.scale.y, transform.scale.z)
      : new Vector3(1, 1, 1);

    return new Matrix4().compose(position, quaternion, scale);
  }

  addInstance(instance: PlacedInstance, catalogItem: CatalogItem) {
    const ready = this.geometryCache.get(catalogItem.id);
    if (!ready) throw new Error(`Geometria de ${catalogItem.id} não foi pré-carregada`);

    let mesh = this.instancedMeshes.get(catalogItem.id);
    if (!mesh) {
      mesh = new InstancedMesh(ready.geometry, ready.material, CAPACIDADE_MAXIMA);
      mesh.count = 0;
      this.scene.add(mesh);
      this.instancedMeshes.set(catalogItem.id, mesh);
    }
    const index = mesh.count;
    mesh.count += 1;
    const matrix = this.composeMatrixFromTransform(instance.transform);
    mesh.setMatrixAt(index, matrix);
    mesh.instanceMatrix.needsUpdate = true; // OBRIGATÓRIO, senão a GPU não recebe a atualização
    this.instanceIndexById.set(instance.id, { catalogItemId: catalogItem.id, index });
  }

  updateTransform(instanceId: string, transform: Transform) {
    const ref = this.instanceIndexById.get(instanceId);
    if (!ref) throw new Error('Fail to find instance');
    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) throw new Error('Fail to find mesh');
    const matrix = this.composeMatrixFromTransform(transform);
    mesh.setMatrixAt(ref.index, matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  removeInstance(instanceId: string) {
    const ref = this.instanceIndexById.get(instanceId);
    if (!ref) throw new Error('Fail to find instance');

    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) throw new Error('Fail to find mesh');

    const lastIndex = mesh.count - 1;

    if (ref.index !== lastIndex) {
      // swap-remove: traz a matriz da última instância ativa pro índice que está liberando
      const lastMatrix = new Matrix4();
      mesh.getMatrixAt(lastIndex, lastMatrix);
      mesh.setMatrixAt(ref.index, lastMatrix);

      // atualiza QUEM tinha esse último índice — agora ele está no índice do removido
      const entradaMovida = [...this.instanceIndexById.entries()].find(
        ([, v]) => v.catalogItemId === ref.catalogItemId && v.index === lastIndex,
      );
      if (entradaMovida) entradaMovida[1].index = ref.index;
    }

    mesh.count -= 1;
    mesh.instanceMatrix.needsUpdate = true;
    this.instanceIndexById.delete(instanceId);
  }

  init(canvasElement: HTMLCanvasElement, containerElement: HTMLElement) {
    this.scene = new Scene();
    this.scene.background = new Color().setHex(0xd3d3d3);

    const rect = containerElement.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    this.canvasSize = {
      width,
      height,
    };

    this.camera = new PerspectiveCamera(
      50,
      this.canvasSize.width / this.canvasSize.height,
      0.1,
      1000,
    );
    this.camera.position.set(8, 8, 8);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new WebGLRenderer({ canvas: canvasElement, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.canvasSize.width, this.canvasSize.height);

    this.controls = new OrbitControls(this.camera, canvasElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 0, 0);

    const ambientLight = new AmbientLight(new Color().setHex(0xffffff), 2);
    const directionalLight = new DirectionalLight(new Color().setHex(0xffffff), 3);
    directionalLight.position.set(5, 10, 5);
    this.scene.add(ambientLight, directionalLight);

    const floorGeometry = new PlaneGeometry(20, 20);
    const floorMaterial = new MeshStandardMaterial({ color: new Color().setHex(0x696969) });
    this.floor = new Mesh(floorGeometry, floorMaterial);
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);

    this.observeResize(containerElement);

    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  private observeResize(containerElement: HTMLElement) {
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        console.log(`Element resized! Current dimensions: ${width}px x ${height}px`);
        this.canvasSize = {
          width,
          height,
        };
        this.camera.aspect = this.canvasSize.width / this.canvasSize.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.canvasSize.width, this.canvasSize.height);
      }
    });

    //Start observing the target element
    resizeObserver.observe(containerElement);
  }

  public addToScene(object3D: Object3D) {
    this.scene.add(object3D);
  }

  public dispose() {
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();

    this.disposeScene(this.scene, this.renderer);
  }

  private disposeScene(scene: Scene, renderer: WebGLRenderer) {
    if (!scene) return;

    // 1. Traverse the scene to find all meshes and components
    scene.traverse((object) => {
      if (object instanceof Mesh) {
        // Dispose Geometry
        if (object.geometry) {
          object.geometry.dispose();
        }

        // Dispose Material(s)
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach((material) => {
              material.dispose(); // Dispose the material itself

              // Dispose all textures assigned to this material
              for (const key in material) {
                if (material[key] && material[key].isTexture) {
                  material[key].dispose();
                }
              }
            });
          } else {
            object.material.dispose(); // Dispose the material itself

            // Dispose all textures assigned to this material
            for (const key in object.material) {
              if (object.material[key] && object.material[key].isTexture) {
                object.material[key].dispose();
              }
            }
          }
        }
      }
    });

    // 2. Remove all objects from the scene hierarchy
    while (scene.children.length > 0) {
      scene.remove(scene.children[0]);
    }

    // 3. Clear renderer cache if you are destroying the app instance
    if (renderer) {
      renderer.dispose();
      renderer.renderLists.dispose();
    }
  }
}
