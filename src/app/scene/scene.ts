import { AfterViewInit, Component, effect, ElementRef, inject, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { SceneEngine } from './scene-engine';
import { ModelLoader } from './model-loader';

@Component({
  selector: 'app-scene',
  imports: [],
  templateUrl: './scene.html',
  styleUrl: './scene.scss',
})
export class Scene implements AfterViewInit, OnDestroy {

  @ViewChild('canvasRef') canvasRef!: ElementRef<HTMLCanvasElement>

  sceneEngine = inject(SceneEngine)
  modelLoader = inject(ModelLoader)
  ngZone = inject(NgZone)

  ngAfterViewInit() {
    this.ngZone.runOutsideAngular(() => {
      this.sceneEngine.init(this.canvasRef.nativeElement, this.canvasRef.nativeElement.parentElement!)
      this.modelLoader.load('models/shelf-bags.glb')
        .then(model => this.sceneEngine.addToScene(model))
        .catch(error => console.error('Falha ao carregar modelo', error))
    })
  }

  ngOnDestroy() {
    this.sceneEngine.dispose()
  }
}
