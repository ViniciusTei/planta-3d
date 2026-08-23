import { Camera, MOUSE, OrthographicCamera, PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/examples/jsm/Addons.js';

/**
 * Responsabilidade única: possuir as câmeras e os controles de órbita,
 * alternar entre os modos de visualização e saber se redimensionar,
 * atualizar e descartar. A SceneEngine não sabe mais o que é uma
 * PerspectiveCamera ou uma OrthographicCamera — ela só conhece
 * `camera` e `controls`.
 */
export class CameraController {
  private perspectiveCamera!: PerspectiveCamera;
  private orthographicCamera!: OrthographicCamera;

  private perspectiveControls!: OrbitControls;
  private orthographicControls!: OrbitControls;

  private activeMode: 'perspectiva' | 'topo' = 'perspectiva';

  private readonly TAMANHO_VISIVEL_TOPO = 12; // metade da altura visível, em metros

  get camera(): Camera {
    return this.activeMode === 'perspectiva' ? this.perspectiveCamera : this.orthographicCamera;
  }

  get controls(): OrbitControls {
    return this.activeMode === 'perspectiva' ? this.perspectiveControls : this.orthographicControls;
  }

  public init(canvasElement: HTMLCanvasElement, width: number, height: number) {
    const aspect = width / height;

    this.perspectiveCamera = new PerspectiveCamera(50, aspect, 0.1, 1000);
    this.perspectiveCamera.position.set(8, 8, 8);
    this.perspectiveCamera.lookAt(0, 0, 0);

    this.orthographicCamera = new OrthographicCamera(
      -this.TAMANHO_VISIVEL_TOPO * aspect,
      this.TAMANHO_VISIVEL_TOPO * aspect,
      this.TAMANHO_VISIVEL_TOPO,
      -this.TAMANHO_VISIVEL_TOPO,
      0.1,
      1000,
    );
    this.orthographicCamera.position.set(0, 20, 0);
    this.orthographicCamera.up.set(0, 0, -1);
    this.orthographicCamera.lookAt(0, 0, 0);

    this.activeMode = 'perspectiva'; // começa no modo 3D de sempre

    this.perspectiveControls = new OrbitControls(this.perspectiveCamera, canvasElement);
    this.perspectiveControls.enableDamping = true;

    this.orthographicControls = new OrbitControls(this.orthographicCamera, canvasElement);
    this.orthographicControls.enableDamping = true;
    this.orthographicControls.enableRotate = false; // topo travado — só pan e zoom fazem sentido aqui
    this.orthographicControls.mouseButtons = {
      LEFT: MOUSE.PAN,
      MIDDLE: MOUSE.DOLLY,
      RIGHT: MOUSE.PAN,
    };
  }

  public update() {
    this.controls.update();
  }

  public resize(width: number, height: number) {
    const aspect = width / height;
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();
    this.orthographicCamera.left = -this.TAMANHO_VISIVEL_TOPO * aspect;
    this.orthographicCamera.right = this.TAMANHO_VISIVEL_TOPO * aspect;
    this.orthographicCamera.top = this.TAMANHO_VISIVEL_TOPO;
    this.orthographicCamera.bottom = -this.TAMANHO_VISIVEL_TOPO;
    this.orthographicCamera.updateProjectionMatrix();
  }

  public toggleMode(): Camera {
    this.activeMode = this.activeMode === 'perspectiva' ? 'topo' : 'perspectiva';
    return this.camera; // quem chamou (SceneEngine) usa isso pra reatribuir transformControls.camera
  }

  public dispose() {
    this.perspectiveControls.dispose();
    this.orthographicControls.dispose();
  }
}
