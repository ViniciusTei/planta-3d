import { Injectable } from '@angular/core';
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Euler,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { TransformControls } from 'three/examples/jsm/Addons.js';
import { PlacedInstance, Transform } from '../domain/placed-instance';
import { CatalogItem } from '../domain/catalog-item';
import { ModelLoader } from './model-loader';
import { CameraController } from './camera-controller';
import { InstanceManager } from './instance-manager';

/**
 * Responsabilidade única: compor a cena (renderer, luzes, chão, gizmo) e
 * orquestrar os colaboradores especializados — CameraController cuida das
 * câmeras, InstanceManager cuida das instâncias renderizadas. A API pública
 * daqui continua sendo o contrato que o `scene.ts` consome.
 */
@Injectable({
  providedIn: 'root',
})
export class SceneEngine {
  private scene!: Scene;
  private renderer!: WebGLRenderer;
  private floor!: Mesh;
  private canvasSize!: { width: number; height: number };
  private cameraController!: CameraController;
  private instanceManager!: InstanceManager;

  private gizmoProxy = new Object3D();
  private transformControls!: TransformControls;
  private selectedInstanceId: string | null = null;
  private transformOnDrag: Transform | null = null;
  private readonly CELL_SIZE = 0.1;

  public onGizmoDragEnd: (instanceId: string, from: Transform, to: Transform) => void = () => {};
  public onInstancePicked: (instanceId: string | null) => void = () => {};

  public attachGizmoTo(instanceId: string, transform: Transform) {
    this.instanceManager.clearHighlight();
    this.selectedInstanceId = instanceId;
    this.gizmoProxy.position.set(transform.position.x, transform.position.y, transform.position.z);
    this.gizmoProxy.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    this.transformControls.attach(this.gizmoProxy);
    this.instanceManager.highlight(instanceId);
  }

  public detachGizmo() {
    this.instanceManager.clearHighlight();
    this.selectedInstanceId = null;
    this.transformControls.detach();
  }

  public async preloadCatalogItem(catalogItem: CatalogItem, modelLoader: ModelLoader) {
    return this.instanceManager.preload(catalogItem, modelLoader);
  }

  public getManagedObjectIds(): string[] {
    return this.instanceManager.getManagedObjectIds();
  }

  public has(instanceId: string): boolean {
    return this.instanceManager.has(instanceId);
  }

  public addInstance(instance: PlacedInstance, catalogItem: CatalogItem) {
    this.instanceManager.add(instance, catalogItem);
  }

  public updateTransform(instanceId: string, transform: Transform) {
    this.instanceManager.updateTransform(instanceId, transform);
  }

  public removeInstance(instanceId: string) {
    this.instanceManager.remove(instanceId);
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

    this.instanceManager = new InstanceManager(this.scene);

    this.renderer = new WebGLRenderer({ canvas: canvasElement, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.canvasSize.width, this.canvasSize.height);

    this.initGizmo(canvasElement);
    this.initInput(canvasElement);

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

  private initGizmo(canvasElement: HTMLCanvasElement) {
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
  }

  private initInput(canvasElement: HTMLCanvasElement) {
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

  public pickInstanceAt(normDeviceCoords: Vector2): string | null {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(normDeviceCoords, this.cameraController.camera);

    const meshes = this.instanceManager.getAllMeshes();
    const intersects = raycaster.intersectObjects(meshes);

    if (intersects.length === 0) return null;

    const first = intersects[0];
    if (first.instanceId === undefined) return null;

    return this.instanceManager.resolveInstanceId(first.object as InstancedMesh, first.instanceId);
  }
}
