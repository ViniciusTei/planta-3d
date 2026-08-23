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
import { CommandHistory } from '../domain/command-history';
import { MoveInstanceCommand } from '../domain/commands/move-instance-command';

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
  private commandHistory = inject(CommandHistory);

  async ngAfterViewInit() {
    this.ngZone.runOutsideAngular(async () => {
      this.sceneEngine.init(
        this.canvasRef.nativeElement,
        this.canvasRef.nativeElement.parentElement!,
      );

      this.sceneEngine.onInstancePicked = (instanceId) => {
        this.layoutStore.selectInstance(instanceId);
      };

      effect(() => {
        const instanceId = this.layoutStore.selectedInstanceId()
        if (!instanceId) {
          this.sceneEngine.detachGizmo()
          return;
        }
        const instancia = this.layoutStore.instances().find((i) => i.id === instanceId);
        if (instancia) this.sceneEngine.attachGizmoTo(instancia.id, instancia.transform);
      }, { injector: this.injector })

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
          this.commandHistory.execute(new MoveInstanceCommand(instanceId, de, paraOnde), this.layoutStore);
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

}
