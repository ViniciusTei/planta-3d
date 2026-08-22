import { Injectable } from '@angular/core';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/Addons.js';

@Injectable({
  providedIn: 'root',
})
export class ModelLoader {
  private loader = new GLTFLoader()

  public async load(filePath: string) {
    const result = await this.loader.loadAsync(filePath)
    const model = result.scene

    const boundingBox = new Box3().setFromObject(model)
    const vSize = new Vector3()
    const size = boundingBox.getSize(vSize)
    console.log("tamanho do modelo carregado:", size)
    console.log(`min: ${JSON.stringify(boundingBox.min, null, 2)} | max: ${JSON.stringify(boundingBox.max, null, 2)}`)
    model.position.y -= boundingBox.min.y
    return model
  } 
}
