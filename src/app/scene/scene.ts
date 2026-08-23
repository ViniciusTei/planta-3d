import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  inject,
  Injector,
  NgZone,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { SceneEngine } from './scene-engine';
import { ModelLoader } from './model-loader';
import { syncScene } from './sync-scene';
import { LayoutStore } from '../domain/layout-store';
import { intersectsAny } from '../domain/collision';

@Component({
  selector: 'app-scene',
  imports: [],
  templateUrl: './scene.html',
  styleUrl: './scene.scss',
})
export class Scene implements AfterViewInit, OnDestroy {
  @ViewChild('canvasRef') canvasRef!: ElementRef<HTMLCanvasElement>;

  sceneEngine = inject(SceneEngine);
  modelLoader = inject(ModelLoader);
  layoutStore = inject(LayoutStore);
  injector = inject(Injector);
  ngZone = inject(NgZone);

  async ngAfterViewInit() {
    this.ngZone.runOutsideAngular(async () => {
      this.sceneEngine.init(
        this.canvasRef.nativeElement,
        this.canvasRef.nativeElement.parentElement!,
      );

      this.sceneEngine.onInstancePicked = (instanceId) => {
        console.log(`Instanced Picked ${instanceId}`);
        this.layoutStore.selectInstance(instanceId); // método novo, ainda por escrever no LayoutStore

        if (instanceId) {
          const instancia = this.layoutStore.instances().find((i) => i.id === instanceId);
          if (instancia) this.sceneEngine.attachGizmoTo(instancia.id, instancia.transform);
        } else {
          this.sceneEngine.detachGizmo();
        }
      };

      this.sceneEngine.onGizmoDragEnd = (instanceId, de, paraOnde) => {
        const instancia = this.layoutStore.instances().find((i) => i.id === instanceId);
        if (!instancia) return;

        const colide = intersectsAny(
          instanceId,
          instancia.catalogItemId,
          paraOnde,
          this.layoutStore.instances(),
          this.layoutStore.catalog,
        );

        if (colide) {
          this.sceneEngine.updateTransform(instanceId, de); // reverte visualmente, sem tocar o domínio
        } else {
          this.layoutStore.updateTransform(instanceId, paraOnde); // commita de verdade
        }
      };

      // fase de aquecimento — espera TODOS os tipos de catálogo carregarem antes de sincronizar
      const catalogItems = Object.values(this.layoutStore.catalog);
      await Promise.all(
        catalogItems.map((item) => this.sceneEngine.preloadCatalogItem(item, this.modelLoader)),
      );

      effect(
        () => {
          syncScene(
            { instances: this.layoutStore.instances(), catalog: this.layoutStore.catalog },
            this.sceneEngine,
          );
        },
        { injector: this.injector },
      );
    });
  }

  ngOnDestroy() {
    this.sceneEngine.dispose();
  }

  public addInstancesDebug() {
    for (let i = 0; i < 5; i++) {
      this.layoutStore.addInstance({
        catalogItemId: 'shelf-bags-01',
        transform: { position: { x: i * 1.5, y: 0, z: 0 }, rotationY: 0 },
      });
    }
  }
}
