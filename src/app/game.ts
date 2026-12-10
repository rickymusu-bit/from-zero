import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TrialObjects } from '../physics/objects'
import type { Runtime } from '../physics/runtime'

export function play(runtime: Runtime, canvas: HTMLCanvasElement, ui: HTMLElement) {
  const { scene } = runtime
  const camera = new ArcRotateCamera('Cantiere', -1.2, 1, 8, Vector3.Zero(), scene)
  camera.attachControl(canvas, true)
  new HemisphericLight('Cielo', Vector3.Up(), scene)
  const objects = new TrialObjects(scene)
  objects.box('Terra', new Vector3(0, -0.5, 0), new Vector3(24, 1, 24), 0)
  objects.box('Monolite', new Vector3(0, 0.16, 0), new Vector3(3, 0.32, 0.4), 1000)
  ui.textContent = 'Metti in piedi il monolite'
  scene.physicsEnabled = true
  runtime.run()
  return () => { objects.dispose(); runtime.dispose() }
}
