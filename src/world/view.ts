import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Scene } from '@babylonjs/core/scene'

export function yardView(scene: Scene, canvas: HTMLCanvasElement) {
  scene.clearColor = Color4.FromHexString('#546963ff')
  const camera = new ArcRotateCamera('Cantiere', -1.32, 0.79, 14, Vector3.Zero(), scene)
  camera.attachControl(canvas, true)
  camera.minZ = 0.06
  camera.lowerRadiusLimit = 2
  camera.upperRadiusLimit = 28
  camera.upperBetaLimit = Math.PI/2 - 0.12
  camera.lowerBetaLimit = 0.1
  camera.wheelDeltaPercentage = 0.012
  camera.pinchDeltaPercentage = 0.01
  camera.panningSensibility = 75
  function home() {
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0
    camera.inertialPanningX = camera.inertialPanningY = 0
    camera.setTarget(Vector3.Zero())
    camera.alpha = -1.32
    camera.beta = 0.79
    camera.radius = Math.min(24, Math.max(12, 12 * canvas.clientHeight/canvas.clientWidth))
  }
  home()
  const sky = new HemisphericLight('Cielo', Vector3.Up(), scene)
  sky.intensity = 0.76
  sky.groundColor = Color3.FromHexString('#6d6a53')
  const sun = new DirectionalLight('Sole', new Vector3(0.55,-1,0.42), scene)
  sun.position = new Vector3(-8,15,-6)
  sun.intensity = 1.07
  sun.shadowMinZ = 0.1
  sun.shadowMaxZ = 40
  const shadows = new ShadowGenerator(1024, sun)
  shadows.usePercentageCloserFiltering = true
  shadows.bias = 0.0007
  shadows.normalBias = 0.012
  return { home, shadows, camera }
}

// Display glyphs have fixed length for legibility. The HUD gives their magnitude in SI.
export function vectorGlyph(scene: Scene, name: string, color: string) {
  const mesh = MeshBuilder.CreateLines(name, { points: Array.from({ length: 5 }, () => Vector3.Zero()), updatable: true }, scene)
  mesh.color = Color3.FromHexString(color)
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.renderingGroupId = 1
  return {
    mesh,
    draw(origin: Vector3, direction: Vector3) {
      const axis = direction.normalizeToNew()
      const end = origin.add(axis.scale(0.65))
      const side = Vector3.Cross(axis, Vector3.Forward())
      if (side.lengthSquared() < 0.1) Vector3.CrossToRef(axis, Vector3.Up(), side)
      side.normalize().scaleInPlace(0.085)
      const base = end.subtract(axis.scale(0.16))
      MeshBuilder.CreateLines(name, { points: [origin, end, base.add(side), end, base.subtract(side)], instance: mesh }, scene)
    },
  }
}
