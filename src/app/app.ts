import { Component, signal } from '@angular/core';
import { Scene } from './scene/scene'

@Component({
  selector: 'app-root',
  imports: [Scene],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('planta-3d');
}
