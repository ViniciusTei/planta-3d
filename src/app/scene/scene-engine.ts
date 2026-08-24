import { Injectable } from '@angular/core';
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  Object3D,
  PCFSoftShadowMap,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three';
import { PlacedInstance, Transform } from '../domain/placed-instance';
import { CatalogItem } from '../domain/catalog-item';
import { ModelLoader } from './model-loader';
import { CameraController } from './camera-controller';
import { InstanceManager } from './instance-manager';
import { GizmoController } from './gizmo-controller';
import { FloorController } from './floor-controller';
import { PlacementController } from './placement-controller';
import { FLOOR_HALF_SIZE } from '../domain/grid';

/** Quanto o mouse pode andar entre o pressionar e o soltar e ainda contar como clique (px). */
const LIMIAR_ARRASTO = 4;

/** Resolução do shadow map. Alto o bastante pra sombra não serrilhar num piso de 20m. */
const RESOLUCAO_SOMBRA = 2048;

/**
 * Responsabilidade única: compor a cena (renderer, luzes, chão) e orquestrar os
 * colaboradores especializados — CameraController cuida das câmeras,
 * InstanceManager cuida das instâncias renderizadas, GizmoController cuida da
 * manipulação, FloorController é dono do chão e PlacementController conduz a
 * colocação pelo mouse. A API pública daqui continua sendo o contrato que o
 * `scene.ts` consome.
 */
@Injectable({
  providedIn: 'root',
})
export class SceneEngine {
  private scene!: Scene;
  private renderer!: WebGLRenderer;
  private canvasSize!: { width: number; height: number };
  private cameraController!: CameraController;
  private instanceManager!: InstanceManager;
  private gizmoController!: GizmoController;
  private floorController!: FloorController;
  private placementController!: PlacementController;
  private canvasElement!: HTMLCanvasElement;

  public onGizmoDragEnd: (instanceId: string, from: Transform, to: Transform) => void = () => {};
  public onInstancePicked: (instanceId: string | null) => void = () => {};
  /** Avisa que o usuário confirmou a peça em uma célula do piso. */
  public onPlacementConfirmed: (catalogItemId: string, transform: Transform) => void = () => {};
  /** Avisa que o usuário desistiu de colocar a peça (Esc). */
  public onPlacementCancelled: () => void = () => {};
  /** Pergunta a quem entende de domínio se a peça cabe na célula. */
  public canPlaceAt: (catalogItemId: string, transform: Transform) => boolean = () => true;

  /** Entra no modo de colocação: grade visível e fantasma seguindo o mouse. */
  public startPlacement(catalogItem: CatalogItem) {
    this.detachGizmo();
    this.placementController.start(catalogItem);
    this.canvasElement.style.cursor = 'copy';
  }

  public cancelPlacement() {
    this.placementController.stop();
    this.canvasElement.style.cursor = '';
  }

  public attachGizmoTo(instanceId: string, transform: Transform) {
    this.instanceManager.clearHighlight();
    this.gizmoController.attachTo(instanceId, transform);
    this.instanceManager.highlight(instanceId);
  }

  public detachGizmo() {
    this.instanceManager.clearHighlight();
    this.gizmoController.detach();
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

    this.canvasElement = canvasElement;

    this.cameraController = new CameraController();
    this.cameraController.init(canvasElement, width, height);

    this.instanceManager = new InstanceManager(this.scene);

    this.renderer = new WebGLRenderer({ canvas: canvasElement, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.canvasSize.width, this.canvasSize.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    this.initGizmo(canvasElement);
    this.initLighting();

    this.floorController = new FloorController();
    this.floorController.init(this.scene);

    this.initPlacement(); // depende do piso, por isso vem depois dele
    this.initInput(canvasElement);

    this.observeResize(containerElement);

    this.renderer.setAnimationLoop(() => {
      this.cameraController.update();
      this.renderer.render(this.scene, this.cameraController.camera);
    });
  }

  /**
   * A luz hemisférica faz o papel da antiga ambiente, mas com gradiente: o topo
   * das peças recebe mais luz que a base, o que já dá volume. A direcional é a
   * única que projeta sombra — e é a sombra de contato que ancora a peça no chão.
   */
  private initLighting() {
    const hemisphereLight = new HemisphereLight(
      new Color().setHex(0xffffff), // céu
      new Color().setHex(0x9aa0a6), // rebote do chão
      1.5,
    );

    const directionalLight = new DirectionalLight(new Color().setHex(0xffffff), 2.2);
    directionalLight.position.set(8, 12, 6);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.set(RESOLUCAO_SOMBRA, RESOLUCAO_SOMBRA);

    // o frustum da sombra tem que abraçar o piso inteiro, senão a sombra corta no meio
    const sombra = directionalLight.shadow.camera;
    sombra.left = -FLOOR_HALF_SIZE;
    sombra.right = FLOOR_HALF_SIZE;
    sombra.top = FLOOR_HALF_SIZE;
    sombra.bottom = -FLOOR_HALF_SIZE;
    sombra.near = 0.5;
    sombra.far = 40;
    sombra.updateProjectionMatrix();

    // sem esses dois a sombra "vaza" pra cima da própria peça (shadow acne)
    directionalLight.shadow.bias = -0.0005;
    directionalLight.shadow.normalBias = 0.02;

    this.scene.add(hemisphereLight, directionalLight);
  }

  private initGizmo(canvasElement: HTMLCanvasElement) {
    this.gizmoController = new GizmoController();
    this.gizmoController.init(this.scene, this.cameraController.camera, canvasElement);

    // evita que arrastar o gizmo tambem gire a cmaera ao mesmo tempo
    this.gizmoController.onDraggingChanged = (dragging) => {
      this.cameraController.controls.enabled = !dragging;
    };

    this.gizmoController.onTransformChange = (instanceId, transform) => {
      this.updateTransform(instanceId, transform);
    };

    this.gizmoController.onDragEnd = (instanceId, from, to) => {
      this.onGizmoDragEnd(instanceId, from, to);
    };
  }

  private initPlacement() {
    this.placementController = new PlacementController();
    this.placementController.init(
      this.scene,
      () => this.cameraController.camera, // sempre a câmera ativa, mesmo depois do Tab
      this.floorController,
      (catalogItemId) => this.instanceManager.getGeometry(catalogItemId),
    );

    this.placementController.canPlace = (catalogItemId, transform) =>
      this.canPlaceAt(catalogItemId, transform);

    this.placementController.onPlace = (catalogItemId, transform) => {
      this.onPlacementConfirmed(catalogItemId, transform);
    };
  }

  private initInput(canvasElement: HTMLCanvasElement) {
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.placementController.isActive()) {
        this.onPlacementCancelled();
        return;
      }
      if (event.key === 'g') {
        this.gizmoController.setTranslateMode();
      }
      if (event.key === 'r') {
        // no modo de colocação o R gira o fantasma; fora dele, alterna o gizmo
        if (this.placementController.isActive()) {
          this.placementController.rotate();
        } else {
          this.gizmoController.setRotateMode();
        }
      }
      if (event.key === 'Tab') {
        event.preventDefault(); // Tab por padrão muda o foco do navegador — precisa suprimir isso
        this.gizmoController.setCamera(this.cameraController.toggleMode());
      }
    });

    let inicioDoClique: { x: number; y: number } | null = null;

    canvasElement.addEventListener('pointerdown', (event) => {
      inicioDoClique = { x: event.clientX, y: event.clientY };
    });

    canvasElement.addEventListener('pointermove', (event) => {
      if (!this.placementController.isActive()) return;
      this.placementController.updatePointer(this.toNormDeviceCoords(canvasElement, event));
    });

    canvasElement.addEventListener('pointerleave', () => {
      this.floorController.hideHighlight();
    });

    // só o soltar do mouse conta como clique — assim orbitar a câmera não coloca
    // nem desseleciona nada no meio do arrasto
    canvasElement.addEventListener('pointerup', (event) => {
      const inicio = inicioDoClique;
      inicioDoClique = null;
      if (!inicio || event.button !== 0) return;
      if (Math.hypot(event.clientX - inicio.x, event.clientY - inicio.y) > LIMIAR_ARRASTO) return;
      if (this.gizmoController.isDragging()) return;

      this.handleClick(this.toNormDeviceCoords(canvasElement, event));
    });
  }

  private handleClick(normDeviceCoords: Vector2) {
    if (this.placementController.isActive()) {
      this.placementController.confirm();
      return;
    }
    this.onInstancePicked(this.pickInstanceAt(normDeviceCoords));
  }

  private toNormDeviceCoords(canvasElement: HTMLCanvasElement, event: PointerEvent): Vector2 {
    const rect = canvasElement.getBoundingClientRect();
    return new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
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
    this.placementController.dispose();
    this.floorController.dispose();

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
