import {
  CanvasTexture,
  Color,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
} from 'three';
import { CELL_SIZE, FLOOR_HALF_SIZE } from '../domain/grid';

/**
 * Responsabilidade única: tudo que é o chão — a superfície que recebe sombra, o
 * ladrilho quadriculado por cima dela e o realce da célula sob o cursor. A
 * SceneEngine não monta mais o piso na mão; ela só pede o alvo de raycast daqui.
 */
export class FloorController {
  private surface!: Mesh;
  private tiles!: Mesh;
  private highlight!: Mesh;

  private surfaceMaterial!: MeshStandardMaterial;
  private tilesMaterial!: MeshBasicMaterial;
  private highlightMaterial!: MeshBasicMaterial;

  private readonly corValido = new Color(0x4ade80);
  private readonly corInvalido = new Color(0xf87171);

  /** O ladrilho vive sempre visível, mas só ganha contraste durante a colocação. */
  private readonly OPACIDADE_DISCRETA = 0.4;
  private readonly OPACIDADE_COLOCACAO = 1;

  // o ladrilho e o realce ficam logo acima da superfície pra não brigar por z-fighting
  private readonly ALTURA_LADRILHO = 0.002;
  private readonly ALTURA_REALCE = 0.004;

  /** O plano contra o qual o PlacementController faz o raycast do mouse. */
  public get raycastTarget(): Mesh {
    return this.surface;
  }

  public init(scene: Scene) {
    const lado = FLOOR_HALF_SIZE * 2;

    this.surfaceMaterial = new MeshStandardMaterial({
      color: new Color().setHex(0x8f8f8f), // claro o bastante pra sombra de contato aparecer
      roughness: 0.95,
      metalness: 0,
    });
    this.surface = new Mesh(new PlaneGeometry(lado, lado), this.surfaceMaterial);
    this.surface.rotation.x = -Math.PI / 2;
    this.surface.receiveShadow = true; // é isso que ancora as peças no chão

    this.tilesMaterial = new MeshBasicMaterial({
      map: this.criarTexturaXadrez(),
      transparent: true,
      opacity: this.OPACIDADE_DISCRETA,
      depthWrite: false, // sobrepõe a superfície sem escrever no z-buffer
    });
    this.tiles = new Mesh(new PlaneGeometry(lado, lado), this.tilesMaterial);
    this.tiles.rotation.x = -Math.PI / 2;
    this.tiles.position.y = this.ALTURA_LADRILHO;
    this.tiles.renderOrder = 1;

    this.highlightMaterial = new MeshBasicMaterial({
      color: this.corValido,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.highlight = new Mesh(new PlaneGeometry(CELL_SIZE, CELL_SIZE), this.highlightMaterial);
    this.highlight.rotation.x = -Math.PI / 2;
    this.highlight.position.y = this.ALTURA_REALCE;
    this.highlight.visible = false;
    this.highlight.renderOrder = 2;

    scene.add(this.surface, this.tiles, this.highlight);
  }

  /**
   * Uma textura de 2x2 pixels repetida cobre o piso inteiro: cada pixel vira uma
   * célula, então o xadrez nasce alinhado com a grade de `domain/grid`.
   */
  private criarTexturaXadrez(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const contexto = canvas.getContext('2d')!;

    const claro = 'rgba(255, 255, 255, 0.22)';
    const escuro = 'rgba(0, 0, 0, 0.22)';
    contexto.fillStyle = claro;
    contexto.fillRect(0, 0, 1, 1);
    contexto.fillRect(1, 1, 1, 1);
    contexto.fillStyle = escuro;
    contexto.fillRect(1, 0, 1, 1);
    contexto.fillRect(0, 1, 1, 1);

    const textura = new CanvasTexture(canvas);
    textura.wrapS = RepeatWrapping;
    textura.wrapT = RepeatWrapping;
    textura.magFilter = NearestFilter; // sem isso o xadrez vira um degradê borrado
    textura.minFilter = LinearFilter;
    const repeticoes = (FLOOR_HALF_SIZE * 2) / CELL_SIZE / 2; // cada repetição cobre 2 células
    textura.repeat.set(repeticoes, repeticoes);
    return textura;
  }

  public enterPlacementMode() {
    this.tilesMaterial.opacity = this.OPACIDADE_COLOCACAO;
  }

  public exitPlacementMode() {
    this.tilesMaterial.opacity = this.OPACIDADE_DISCRETA;
    this.hideHighlight();
  }

  public moveHighlightTo(x: number, z: number) {
    this.highlight.position.set(x, this.ALTURA_REALCE, z);
    this.highlight.visible = true;
  }

  public hideHighlight() {
    this.highlight.visible = false;
  }

  public setHighlightValid(valido: boolean) {
    this.highlightMaterial.color.copy(valido ? this.corValido : this.corInvalido);
  }

  public dispose() {
    this.surface.geometry.dispose();
    this.surfaceMaterial.dispose();
    this.tiles.geometry.dispose();
    this.tilesMaterial.map?.dispose();
    this.tilesMaterial.dispose();
    this.highlight.geometry.dispose();
    this.highlightMaterial.dispose();
  }
}
