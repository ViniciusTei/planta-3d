import { Camera, Euler, MathUtils, Object3D, Scene, Vector3 } from 'three';
import { TransformControls } from 'three/examples/jsm/Addons.js';
import { Transform } from '../domain/placed-instance';

/**
 * Responsabilidade única: possuir o gizmo de manipulação (TransformControls) e
 * o Object3D-proxy que ele arrasta, traduzindo movimento de mouse em Transform
 * de domínio. A SceneEngine não sabe mais o que é um TransformControls — ela só
 * liga os avisos daqui a quem precisa deles.
 */
export class GizmoController {
  private readonly proxy = new Object3D();
  private transformControls!: TransformControls;
  private selectedInstanceId: string | null = null;
  private transformOnDrag: Transform | null = null;
  private readonly CELL_SIZE = 0.1;

  /** Avisa que o arrasto começou/terminou — quem ouve trava a câmera enquanto isso. */
  public onDraggingChanged: (dragging: boolean) => void = () => {};
  /** Avisa a cada passo do arrasto — quem ouve reflete isso na instância renderizada. */
  public onTransformChange: (instanceId: string, transform: Transform) => void = () => {};
  /** Avisa quando o arrasto termina, com o ponto de partida e o de chegada. */
  public onDragEnd: (instanceId: string, from: Transform, to: Transform) => void = () => {};

  public init(scene: Scene, camera: Camera, canvasElement: HTMLCanvasElement) {
    this.transformControls = new TransformControls(camera, canvasElement);
    this.transformControls.showX = false;
    this.transformControls.translationSnap = this.CELL_SIZE;
    this.transformControls.rotationSnap = MathUtils.degToRad(15);

    // evita que arrastar o gizmo tambem gire a cmaera ao mesmo tempo
    this.transformControls.addEventListener('dragging-changed', (event) => {
      const dragging = Boolean(event.value); // o evento do three tipa `value` como unknown
      this.onDraggingChanged(dragging);

      if (dragging) {
        // arrasto começando — guarda o ponto de partida
        this.transformOnDrag = this.decomposeProxyTransform();
      } else if (this.selectedInstanceId && this.transformOnDrag) {
        // arrasto terminando — avisa quem estiver ouvindo, com os dois transforms
        const transformFinal = this.decomposeProxyTransform();
        this.onDragEnd(this.selectedInstanceId, this.transformOnDrag, transformFinal);
        this.transformOnDrag = null;
      }
    });

    this.transformControls.addEventListener('objectChange', () => {
      if (!this.selectedInstanceId) return;
      this.onTransformChange(this.selectedInstanceId, this.decomposeProxyTransform());
    });

    scene.add(this.transformControls.getHelper());
    scene.add(this.proxy);
  }

  public attachTo(instanceId: string, transform: Transform) {
    this.selectedInstanceId = instanceId;
    this.proxy.position.set(transform.position.x, transform.position.y, transform.position.z);
    this.proxy.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), transform.rotationY);
    this.transformControls.attach(this.proxy);
  }

  public detach() {
    this.selectedInstanceId = null;
    this.transformControls.detach();
  }

  /** Quem trata cliques na cena usa isso pra não confundir arrasto de gizmo com clique no chão. */
  public isDragging(): boolean {
    return this.transformControls.dragging;
  }

  public setTranslateMode() {
    this.transformControls.setMode('translate');
    this.transformControls.showY = false;
  }

  public setRotateMode() {
    this.transformControls.setMode('rotate');
    this.transformControls.showX = false;
    this.transformControls.showZ = false;
  }

  /** O proxy é a única fonte de verdade do arrasto — daqui sai o Transform que o domínio entende. */
  private decomposeProxyTransform(): Transform {
    const euler = new Euler().setFromQuaternion(this.proxy.quaternion, 'YXZ');
    return {
      position: {
        x: this.proxy.position.x,
        y: this.proxy.position.y,
        z: this.proxy.position.z,
      },
      rotationY: euler.y,
    };
  }
}
