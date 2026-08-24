import {
  BufferGeometry,
  Camera,
  Color,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Scene,
  Vector2,
} from 'three';
import { CatalogItem } from '../domain/catalog-item';
import { Transform } from '../domain/placed-instance';
import { cellToWorld, isInsideFloor, worldToCell } from '../domain/grid';
import { FloorController } from './floor-controller';

/** De onde vem a geometria do fantasma — na prática, o InstanceManager. */
export type GeometryProvider = (catalogItemId: string) => BufferGeometry | undefined;

const PASSO_ROTACAO = Math.PI / 2;

/**
 * Responsabilidade única: enquanto o usuário está posicionando uma peça, traduzir
 * a posição do mouse em um Transform encaixado na grade, mostrar o fantasma
 * translúcido lá e avisar quando a peça foi confirmada. Não conhece o domínio:
 * quem decide se a posição é válida é o `canPlace` que recebe de fora.
 */
export class PlacementController {
  private scene!: Scene;
  private getCamera!: () => Camera;
  private floor!: FloorController;
  private geometryProvider!: GeometryProvider;

  private readonly raycaster = new Raycaster();
  private readonly corValido = new Color(0x4ade80);
  private readonly corInvalido = new Color(0xf87171);
  private readonly material = new MeshStandardMaterial({
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  private catalogItem: CatalogItem | null = null;
  private ghost: Mesh | null = null;
  private rotationY = 0;
  private transformAtual: Transform | null = null;
  private valido = false;

  /** Avisa que a peça foi confirmada na posição atual. */
  public onPlace: (catalogItemId: string, transform: Transform) => void = () => {};
  /** Pergunta a quem entende de domínio se a peça cabe ali. */
  public canPlace: (catalogItemId: string, transform: Transform) => boolean = () => true;

  public init(
    scene: Scene,
    getCamera: () => Camera,
    floor: FloorController,
    geometryProvider: GeometryProvider,
  ) {
    this.scene = scene;
    this.getCamera = getCamera;
    this.floor = floor;
    this.geometryProvider = geometryProvider;
  }

  public isActive(): boolean {
    return this.catalogItem !== null;
  }

  public start(catalogItem: CatalogItem) {
    if (this.catalogItem?.id === catalogItem.id) return; // já está colocando esse item

    this.stop();
    const geometry = this.geometryProvider(catalogItem.id);
    if (!geometry) {
      console.warn(`Geometria de ${catalogItem.id} ainda não foi pré-carregada`);
      return;
    }

    this.catalogItem = catalogItem;
    this.rotationY = 0;
    this.transformAtual = null;
    this.valido = false;

    this.ghost = new Mesh(geometry, this.material);
    this.ghost.visible = false; // só aparece quando o mouse encostar no piso
    this.ghost.renderOrder = 3;
    this.scene.add(this.ghost);

    this.floor.enterPlacementMode();
  }

  public stop() {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null; // a geometria é do InstanceManager — não descartar aqui
    }
    this.catalogItem = null;
    this.transformAtual = null;
    this.valido = false;
    this.floor.exitPlacementMode();
  }

  /** Gira a peça em 90° antes de confirmar. */
  public rotate() {
    if (!this.isActive()) return;
    this.rotationY = (this.rotationY + PASSO_ROTACAO) % (Math.PI * 2);
    if (this.transformAtual) {
      this.aplicarTransform({ ...this.transformAtual, rotationY: this.rotationY });
    }
  }

  public updatePointer(normDeviceCoords: Vector2) {
    if (!this.catalogItem) return;

    this.raycaster.setFromCamera(normDeviceCoords, this.getCamera());
    const [intersecao] = this.raycaster.intersectObject(this.floor.raycastTarget);
    if (!intersecao) return this.esconder();

    const cell = worldToCell(intersecao.point.x, intersecao.point.z);
    if (!isInsideFloor(cell)) return this.esconder();

    const { x, z } = cellToWorld(cell);
    this.aplicarTransform({ position: { x, y: 0, z }, rotationY: this.rotationY });
  }

  /** Confirma a colocação na célula atual. Fora da grade ou em cima de outra peça, não faz nada. */
  public confirm() {
    if (!this.catalogItem || !this.transformAtual || !this.valido) return;
    this.onPlace(this.catalogItem.id, { ...this.transformAtual });
  }

  private aplicarTransform(transform: Transform) {
    if (!this.catalogItem || !this.ghost) return;

    this.transformAtual = transform;
    this.valido = this.canPlace(this.catalogItem.id, transform);

    this.ghost.position.set(transform.position.x, transform.position.y, transform.position.z);
    this.ghost.rotation.y = transform.rotationY;
    this.ghost.visible = true;
    this.material.color.copy(this.valido ? this.corValido : this.corInvalido);

    this.floor.moveHighlightTo(transform.position.x, transform.position.z);
    this.floor.setHighlightValid(this.valido);
  }

  private esconder() {
    this.transformAtual = null;
    this.valido = false;
    if (this.ghost) this.ghost.visible = false;
    this.floor.hideHighlight();
  }

  public dispose() {
    this.stop();
    this.material.dispose();
  }
}
