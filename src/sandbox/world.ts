import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import { SoilGrid } from '../science/soil'
import { groundSurface } from '../terrain/surface'
import { solverStep } from '../physics/step'

export function terrainHeight(x: number) {
  return Math.max(0, Math.min(2, (x - 3) * .55))
}

export class SandboxWorld {
  readonly grid = new SoilGrid(24, terrainHeight)
  readonly ground
  private readonly lines

  constructor(readonly scene: Scene, soil: Material) {
    this.ground = groundSurface(scene, this.grid, soil)
    const lines: Vector3[][] = []
    const point = (x: number, z: number) => new Vector3(x, this.grid.surface(x,z) + .008, z)
    for (let k = -12; k <= 12; k++) {
      const alongX = [], alongZ = []
      for (let n = -48; n <= 48; n++) {
        alongX.push(point(n/4, k))
        alongZ.push(point(k, n/4))
      }
      lines.push(alongX, alongZ)
    }
    this.lines = MeshBuilder.CreateLineSystem('Griglia metrica', { lines }, scene)
    this.lines.color = Color3.FromHexString('#65705b')
    this.lines.alpha = .45
    this.lines.isPickable = false
  }

  step(dt: number) { solverStep(this.scene, dt) }
  dispose() {
    this.lines.dispose()
    this.ground.dispose()
  }
}
