import { inject, Injectable } from '@angular/core';
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  Camera,
  Color,
  DirectionalLight,
  Euler,
  InstancedMesh,
  Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  BufferGeometryUtils,
  OrbitControls,
  TransformControls,
} from 'three/examples/jsm/Addons.js';
import { PlacedInstance, Transform } from '../domain/placed-instance';
import { CatalogItem } from '../domain/catalog-item';
import { ModelLoader } from './model-loader';
import { InstanceRegistry } from './instance-registry';
import { CameraController } from './camera-controller';

const CAPACIDADE_MAXIMA = 50;

@Injectable({
  providedIn: 'root',
})
export class SceneEngine {
  private scene!: Scene;
  private cameraController!: CameraController;
  private renderer!: WebGLRenderer;
  private floor!: Mesh;
  private canvasSize!: { width: number; height: number };
  private instancedMeshes = new Map<string, InstancedMesh>();
  private geometryCache = new Map<string, { geometry: BufferGeometry; material: Material }>();
  private registry = new InstanceRegistry();
  private gizmoProxy = new Object3D();
  private transformControls!: TransformControls;
  private selectedInstanceId: string | null = null;
  private readonly CELL_SIZE = 0.1;
  private transformOnDrag: Transform | null = null;
  public onGizmoDragEnd: (instanceId: string, from: Transform, to: Transform) => void = () => {};
  public onInstancePicked: (instanceId: string | null) => void = () => {};
  private readonly baseColor = new Color(1, 1, 1);
  private readonly colorHighlight = new Color(0xffaa33);
  private highlightedRef: { catalogItemId: string; index: number } | null = null;

  private highlightInstance(instanceId: string) {
    const ref = this.registry.getRef(instanceId);
    if (!ref) return;
    const mesh = this.instancedMeshes.get(ref.catalogItemId);
    if (!mesh) return;

    mesh.setColorAt(ref.index, this.colorHighlight);
    mesh.instanceColor!.needsUpdate = true;
    this.highlightedRef = ref;
  }

  private clearHighlight() {
    if (!this.highlightedRef) return;
    const mesh = this.instancedMeshes.get(this.highlightedRef.catalogItemId);
    if (mesh) {
      mesh.setColorAt(this.highlightedRef.index, this.baseColor);
      mesh.instanceColor!.needsUpdate = true;
    }
    this.highlightedRef = null;
  }

  public attachGizmoTo(instanceId: string, transform: Transform) {
    this.clearHighlight();
    this.selectedInstanceId = instanceId;
    this.gizmoProxy.position.set(transform.position.x, transform.position.y, transform.position.z);
    this.gizmoProxy.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    this.transformControls.attach(this.gizmoProxy);
    this.highlightInstance(instanceId);
  }

  public detachGizmo() {
    this.clearHighlight();
    this.selectedInstanceId = null;
    this.transformControls.detach();
  }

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
    return Array.from(this.registry.keys());
  }

  public has(instaceId: string): boolean {
    return this.registry.has(instaceId);
  }

  private composeMatrixFromTransform(transform: Transform): Matrix4 {
    const position = new Vector3(transform.position.x, transform.position.y, transform.position.z);
    const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    const scale = transform.scale
      ? new Vector3(transform.scale.x, transform.scale.y, transform.scale.z)
      : new Vector3(1, 1, 1);

    return new Matrix4().compose(position, quaternion, scale);
  }

  public addInstance(instance: PlacedInstance, catalogItem: CatalogItem) {
    const ready = this.geometryCache.get(catalogItem.id);
    if (!ready) throw new Error(`Geometria de ${catalogItem.id} não foi pré-carregada`);

    let mesh = this.instancedMeshes.get(catalogItem.id);
    if (!mesh) {
      mesh = new InstancedMesh(ready.geometry, ready.material, CAPACIDADE_MAXIMA);
      mesh.count = 0;
      mesh.userData['catalogItemId'] = catalogItem.id;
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
  }

  public removeInstance(instanceId: string) {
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

      // atualiza QUEM tinha esse último índice agora ele está no índice do removido
      const movedInstanceId = this.registry.getInstanceId(ref.catalogItemId, lastIndex);
      if (movedInstanceId) this.registry.reindex(movedInstanceId, ref.index);
    }

    mesh.count -= 1;
    mesh.instanceMatrix.needsUpdate = true;
    this.registry.delete(instanceId);
  }

  public init(canvasElement: HTMLCanvasElement, containerElement: HTMLElement) {
    this.scene = new Scene();
    this.scene.background = new Color().setHex(0xd3d3d3);

    const rect = containerElement.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    this.canvasSize = {
      width,
      height,
    };

    this.cameraController = new CameraController();
    this.cameraController.init(canvasElement, width, height);

    this.renderer = new WebGLRenderer({ canvas: canvasElement, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.canvasSize.width, this.canvasSize.height);

    this.transformControls = new TransformControls(this.cameraController.camera, canvasElement);
    this.transformControls.showX = false;
    this.transformControls.translationSnap = this.CELL_SIZE;
    this.transformControls.rotationSnap = MathUtils.degToRad(15);

    // evita que arrastar o gizmo tambem gire a cmaera ao mesmo tempo
    this.transformControls.addEventListener('dragging-changed', (event) => {
      this.cameraController.controls.enabled = !event.value;

      if (event.value) {
        // arrasto começando — guarda o ponto de partida
        this.transformOnDrag = this.decomposeProxyTransform();
      } else if (this.selectedInstanceId && this.transformOnDrag) {
        // arrasto terminando — avisa quem estiver ouvindo, com os dois transforms
        const transformFinal = this.decomposeProxyTransform();
        this.onGizmoDragEnd(this.selectedInstanceId, this.transformOnDrag, transformFinal);
        this.transformOnDrag = null;
      }
    });

    this.transformControls.addEventListener('objectChange', () => {
      if (!this.selectedInstanceId) return;
      const transformAtual = this.decomposeProxyTransform();
      this.updateTransform(this.selectedInstanceId, transformAtual);
    });

    this.scene.add(this.transformControls.getHelper());
    this.scene.add(this.gizmoProxy);

    window.addEventListener('keydown', (event) => {
      if (event.key === 'g') {
        this.transformControls.setMode('translate');
        this.transformControls.showY = false;
      }
      if (event.key === 'r') {
        this.transformControls.setMode('rotate');
        this.transformControls.showX = false;
        this.transformControls.showZ = false;
      }
      if (event.key === 'Tab') {
        event.preventDefault(); // Tab por padrão muda o foco do navegador — precisa suprimir isso
        this.cameraController.toggleMode();
      }
    });

    canvasElement.addEventListener('pointerdown', (event) => {
      const rect = canvasElement.getBoundingClientRect();
      const ndc = new Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const instanceId = this.pickInstanceAt(ndc);
      this.onInstancePicked(instanceId);
    });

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
      this.cameraController.update();
      this.renderer.render(this.scene, this.cameraController.camera);
    });
  }

  private decomposeProxyTransform(): Transform {
    const euler = new Euler().setFromQuaternion(this.gizmoProxy.quaternion, 'YXZ');
    return {
      position: {
        x: this.gizmoProxy.position.x,
        y: this.gizmoProxy.position.y,
        z: this.gizmoProxy.position.z,
      },
      rotationY: euler.y,
    };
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
        this.cameraController.resize(this.canvasSize.width, this.canvasSize.height);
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
    this.cameraController.dispose();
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

  private catalogItemIdByMesh(mesh: InstancedMesh): string | undefined {
    return mesh.userData['catalogItemId'] as string | undefined;
  }

  public pickInstanceAt(normDeviceCoords: Vector2): string | null {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(normDeviceCoords, this.cameraController.camera);

    const meshes = Array.from(this.instancedMeshes.values());
    const intersects = raycaster.intersectObjects(meshes);

    if (intersects.length === 0) return null;

    const first = intersects[0];
    if (first.instanceId === undefined) return null;

    const catalogItemId = this.catalogItemIdByMesh(first.object as InstancedMesh);
    if (!catalogItemId) return null;

    return this.registry.getInstanceId(catalogItemId, first.instanceId) ?? null;
  }
}
