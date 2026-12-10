import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Point, Shape } from '../construction/blueprint'

export function vector([x, y, z]: Point) { return new Vector3(x, y, z) }

export class Art {
  private readonly materials = new Map<string, StandardMaterial>()

  constructor(readonly scene: Scene) {}

  material(color: string, opacity = 1) {
    const id = `${color}:${opacity}`
    let material = this.materials.get(id)
    if (!material) {
      material = new StandardMaterial(id, this.scene)
      const tone = Color3.FromHexString(color)
      material.diffuseColor = tone
      material.emissiveColor = tone.scale(0.11)
      material.specularColor = Color3.Black()
      material.alpha = opacity
      this.materials.set(id, material)
    }
    return material
  }

  paint(mesh: Mesh, color: string, opacity = 1) {
    mesh.material = this.material(color, opacity)
    return mesh
  }

  piece(name: string, shape: Shape, dimensions: Point, at: Point, color: string, turn = 0, opacity = 1) {
    const [width, height, depth] = dimensions
    let mesh: Mesh
    if (shape === 'disc') {
      mesh = MeshBuilder.CreateCylinder(name, { diameter: width, height: depth, tessellation: 16 }, this.scene)
      mesh.bakeTransformIntoVertices(this.discRotation())
    } else if (shape === 'support') {
      mesh = MeshBuilder.CreateCylinder(name, {
        diameterTop: width * 0.7, diameterBottom: width * 1.3, height, tessellation: 4,
      }, this.scene)
    } else {
      mesh = MeshBuilder.CreateBox(name, { width, height, depth }, this.scene)
    }
    mesh.position.copyFrom(vector(at))
    mesh.rotation.y = turn * Math.PI / 2
    return this.paint(mesh, color, opacity)
  }

  box(name: string, dimensions: Point, at: Point, color: string) {
    return this.piece(name, 'box', dimensions, at, color)
  }

  private discRotation() {
    return this.rotation.toRotationMatrix(this.rotationMatrix)
  }

  private readonly rotation = Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2)
  private readonly rotationMatrix = Matrix.Identity()
}

import { Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector'
