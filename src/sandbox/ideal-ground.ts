import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { RigidBodies } from '../physics/objects'

export const BUILD_RADIUS = 256

export function idealGround(scene: Scene) {
  // A single collider avoids seams and covers the construction area with ample margin.
  const owner = new RigidBodies(scene)
  const { mesh, body } = owner.box('Appoggio fisso', new Vector3(0, -40, 0), new Vector3(2048, 80, 2048), 0)
  mesh.isVisible = mesh.isPickable = false

  const surface = MeshBuilder.CreateGround('Piano di appoggio', { width: 8192, height: 8192 }, scene)
  const material = new StandardMaterial('Piano neutro', scene)
  material.diffuseColor = Color3.FromHexString('#838c80')
  material.specularColor = Color3.Black()
  surface.material = material
  surface.receiveShadows = true

  const lines: Vector3[][] = []
  for (let i = -16; i <= 16; i++) {
    lines.push([new Vector3(i, .008, -16), new Vector3(i, .008, 16)],
      [new Vector3(-16, .008, i), new Vector3(16, .008, i)])
  }
  const grid = MeshBuilder.CreateLineSystem('Griglia metrica', { lines }, scene)
  grid.color = Color3.FromHexString('#65705b')
  grid.alpha = .42
  grid.isPickable = false

  return {
    bodies: new Set([body]),
    flush: () => 0,
    dispose() {
      owner.dispose()
      surface.dispose()
      material.dispose()
      grid.dispose()
    },
  }
}
