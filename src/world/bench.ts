import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Color4, Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Blueprint, Board, Turn } from '../construction/blueprint'
import { Art } from './art'

export class BenchScene {
  readonly art: Art
  readonly camera: ArcRotateCamera
  private readonly base: Mesh[] = []
  private readonly previews: Mesh[] = []
  private editRootEnabled = true

  constructor(readonly scene: Scene, canvas: HTMLCanvasElement, onPort: (port: string) => void) {
    this.art = new Art(scene)
    scene.clearColor = new Color4(0.16, 0.24, 0.22, 1)
    const ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene)
    ambient.intensity = 0.95
    ambient.groundColor = Color3.FromHexString('#5d4c37')
    const sun = new DirectionalLight('sun', new Vector3(-1, -2, 1), scene)
    sun.intensity = 1.1
    sun.diffuse = Color3.FromHexString('#fff0c8')

    this.camera = new ArcRotateCamera('bench-camera', -Math.PI / 2, 0.93, 10.5, new Vector3(0, 0.5, 0), scene)
    this.camera.lowerRadiusLimit = 3
    this.camera.upperRadiusLimit = 24
    this.camera.lowerBetaLimit = 0.27
    this.camera.upperBetaLimit = 1.53
    this.camera.wheelDeltaPercentage = 0.025
    this.camera.panningSensibility = 0
    this.camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
    this.camera.attachControl(canvas, true)

    this.base.push(this.art.box('table', [10.5, 0.45, 5.3], [0, -0.25, 0], '#385a4b'))
    for (let x = -5; x <= 5; x += 0.5) this.base.push(this.art.box('grid', [0.016, 0.007, 5], [x, -0.018, 0], '#48715e'))
    for (let z = -2.5; z <= 2.5; z += 0.5) this.base.push(this.art.box('grid', [10, 0.007, 0.016], [0, -0.018, z], '#48715e'))
    this.base.forEach(mesh => { mesh.isPickable = false })

    scene.onPointerObservable.add(info => {
      if (!this.editRootEnabled || info.type !== PointerEventTypes.POINTERTAP) return
      const picked = scene.pick(scene.pointerX, scene.pointerY, mesh => typeof mesh.metadata?.port === 'string')
      if (picked?.pickedMesh) onPort(picked.pickedMesh.metadata.port)
    })
  }

  setVisible(visible: boolean) {
    this.editRootEnabled = visible
    this.base.forEach(mesh => mesh.setEnabled(visible))
    if (!visible) this.clearPreview()
  }

  clearPreview() {
    this.previews.splice(0).forEach(mesh => mesh.dispose())
  }

  draw(board: Board, blueprint: Blueprint, selectedPort: string, draftPart: string, turn: Turn) {
    this.clearPreview()
    for (const port of board.ports) {
      const piece = blueprint.find(entry => entry.port === port.id)
      const isSelected = selectedPort === port.id
      const part = board.parts.find(spec => spec.id === piece?.part)
      const ghost = isSelected && !piece ? board.parts.find(spec => spec.id === draftPart && port.accepts.includes(spec.kind)) : undefined
      const shown = part ?? ghost
      if (shown) {
        const mesh = this.art.piece(shown.id, shown.shape, shown.dimensions, port.at,
          shown.color, piece?.turn ?? turn, piece?.attached ? 1 : 0.44)
        mesh.metadata = { port: port.id }
        this.previews.push(mesh)
      }
      const marker = this.art.box(port.id, [0.24, 0.055, 0.24],
        [port.at[0], Math.max(0.04, port.at[1] - (shown?.dimensions[1] ?? 0.1) / 2), port.at[2]],
        isSelected ? '#ffe19a' : piece ? '#8bd0a9' : '#6aa695')
      marker.metadata = { port: port.id }
      this.previews.push(marker)
    }
  }

  orbit(direction: number) { this.camera.alpha += direction * Math.PI / 8 }
  zoom(direction: number) { this.camera.radius = Math.max(3, Math.min(24, this.camera.radius + direction * 0.8)) }
}
