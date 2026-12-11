import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import { SoilGrid } from '../science/soil'
import { groundSurface } from '../terrain/surface'
import { solverStep } from '../physics/step'

import { atmosphere, overlaps, solidBody } from './solid-body'
import type { SolidBody } from './solid-body'
import { validatePart } from './project'
import type { Project, Part } from './project'

export function terrainHeight(x: number) {
  return Math.max(0, Math.min(2, (x - 3) * .55))
}

export class SandboxWorld {
  readonly parts = new Map<string,SolidBody>()
  air = true
  readonly grid = new SoilGrid(24, terrainHeight)
  readonly ground
  private readonly lines

  constructor(readonly scene: Scene, soil: Material, readonly finishes?: Record<Part['material'],Material>) {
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

  put(p:Part, check = true) {
    validatePart(p,[...this.parts.values()].map(s=>s.p))
    const previous = this.parts.get(p.id)?.p
    this.remove(p.id)
    const s = solidBody(this.scene,p)
    if (check && overlaps(this.scene,s)) {
      s.owner.dispose()
      if (previous) this.put(previous,false)
      throw Error('Il pezzo interseca il terreno o un altro solido.')
    }
    s.mesh.material = this.finishes?.[p.material] ?? null
    s.mesh.metadata = {part:p.id}
    this.parts.set(p.id,s)
    return s
  }
  remove(id:string) {
    this.parts.get(id)?.owner.dispose()
    this.parts.delete(id)
  }
  restore(project:Project) {
    for (const id of this.parts.keys()) this.remove(id)
    this.air=project.air
    for (const p of project.parts) this.put(p,false)
  }
  step(dt: number) {
    if (this.air) for (const s of this.parts.values()) atmosphere(s,dt)
    solverStep(this.scene, dt)
  }
  dispose() {
    for (const id of this.parts.keys()) this.remove(id)
    this.lines.dispose()
    this.ground.dispose()
  }
}
