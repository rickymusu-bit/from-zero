import { Camera } from '@babylonjs/core/Cameras/camera'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Color4, Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import type { Blueprint, Board, Turn } from '../construction/blueprint'
import { Art } from './art'
import type { Station } from '../content/missions'
import { balanceSettings } from '../content/mechanics'

export class BenchScene {
  readonly art: Art
  readonly camera: ArcRotateCamera
  private readonly base: Mesh[] = []
  private readonly previews: Mesh[] = []
  private readonly scenery: Mesh[] = []
  private editRootEnabled = true

  constructor(readonly scene: Scene, private readonly canvas: HTMLCanvasElement, onPort: (port: string) => void) {
    this.art = new Art(scene)
    scene.clearColor = new Color4(0.16, 0.24, 0.22, 1)
    const ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene)
    ambient.intensity = 0.62
    ambient.groundColor = Color3.FromHexString('#5d4c37')
    const sun = new DirectionalLight('sun', new Vector3(-1, -2, 1), scene)
    sun.intensity = 0.76
    sun.diffuse = Color3.FromHexString('#fff0c8')

    this.camera = new ArcRotateCamera('bench-camera', -Math.PI / 2, 0.93, 10.5, new Vector3(0, 0.5, 0), scene)
    this.camera.lowerRadiusLimit = 3
    this.camera.upperRadiusLimit = 24
    this.camera.lowerBetaLimit = 0.27
    this.camera.upperBetaLimit = 1.53
    this.camera.wheelDeltaPercentage = 0.025
    this.camera.panningSensibility = 0
    this.camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')

    this.base.push(this.art.box('table', [10.5, 0.45, 5.3], [0, -0.25, 0], '#355346'))
    for (let x = -5; x <= 5; x += 0.5) this.base.push(this.art.box('grid', [0.016, 0.007, 5], [x, -0.018, 0], '#4b6c5a'))
    for (let z = -2.5; z <= 2.5; z += 0.5) this.base.push(this.art.box('grid', [10, 0.007, 0.016], [0, -0.012, z], '#4b6c5a'))
    for (const z of [-2.66, 2.66]) this.base.push(this.art.box('bordo', [10.65, 0.27, 0.12], [0, -0.18, z], '#5d4b37'))
    for (const x of [-5.29, 5.29]) this.base.push(this.art.box('bordo', [0.12, 0.27, 5.30], [x, -0.18, 0], '#5d4b37'))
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
    if (visible) {
      this.scene.clearColor = new Color4(0.21, 0.30, 0.26, 1)
      this.scene.fogMode = Scene.FOGMODE_NONE
      this.scene.activeCamera = this.camera
      this.camera.attachControl(this.canvas, true)
      this.frameCamera()
    } else {
      this.camera.detachControl()
      this.clearPreview()
      this.clearScenery()
    }
  }

  viewStation(station: Station) {
    this.camera.alpha = station.id === 'mill' ? -0.83 : -Math.PI / 2
    this.camera.beta = 0.92
    this.camera.radius = station.id === 'water' || station.id === 'mill' ? 8.6 : 10.5
  }

  frameCamera() {
    const portrait = this.canvas.clientWidth <= 660 && this.canvas.clientHeight > this.canvas.clientWidth
    this.camera.fovMode = portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED
    this.camera.fov = portrait ? 0.66 : 0.80
    this.camera.targetScreenOffset.set(portrait ? 0 : this.canvas.clientWidth < 850 ? 2 : 2.45, portrait ? 3.2 : 0)
  }

  clearScenery() { this.scenery.splice(0).forEach(mesh => mesh.dispose()) }

  layout(station: Station) {
    if (this.scenery.length) return
    const add = (...args: Parameters<Art['box']>) => {
      const mesh = this.art.box(...args)
      mesh.isPickable = false
      this.scenery.push(mesh)
    }
    if (station.id === 'balance') {
      const settings = balanceSettings
      add('trave', settings.dimensions, [0, settings.height, 0], '#ad7544')
      add('base', [0.28, 1.45, 0.22], [0, 0.73, 0.18], '#839087')
      for (let i = -8; i <= 8; i++) add('tacca', [0.02, 0.014, 0.20], [i * 0.25, settings.height + 0.05, 0], '#d9ac75')
      if (!station.board.ports.some(port => port.id.startsWith('arm-left'))) {
        add('campione-ignoto', settings.sampleDimensions, [-settings.unknownArm, 1.30, 0], '#b46549')
      }
    }
    if (station.id === 'boulder') {
      add('masso', [0.53, 0.55, 0.57], [-3.3, 0.3, 0.55], '#899386')
      add('piazzola', [1.2, 0.024, 1.4], [2.65, 0.015, 0.55], '#a6bd69')
    }
    if (station.id === 'bridge' || station.id === 'water' || station.id === 'mill') {
      add('fiume', [4, 0.035, 2.4], [0, 0.025, 0], '#438782')
      for (let i = 0; i < 7; i++) add('corrente', [0.36, 0.015, 0.021],
        [-1.7 + i * 0.56, 0.05, (i % 3 - 1) * 0.7], '#78b6a2')
    }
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
