import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { PhysicsConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'

export class TrialObjects {
  private readonly aggregates: PhysicsAggregate[] = []
  private readonly meshes: Mesh[] = []
  private readonly constraints = new Set<PhysicsConstraint>()

  constructor(private readonly scene: Scene) {}

  box(name: string, position: Vector3, dimensions: Vector3, mass: number, friction = 0.6) {
    const mesh = MeshBuilder.CreateBox(name, { width: dimensions.x, height: dimensions.y, depth: dimensions.z }, this.scene)
    mesh.position.copyFrom(position)
    return this.add(mesh, mass, friction)
  }

  add(mesh: Mesh, mass: number, friction: number, shape = PhysicsShapeType.BOX) {
    if (this.aggregates.length >= 60) throw new Error('Troppi corpi nel banco')
    mesh.rotationQuaternion ??= Quaternion.FromEulerVector(mesh.rotation)
    const aggregate = new PhysicsAggregate(mesh, shape, { mass, friction, restitution: 0 }, this.scene)
    this.meshes.push(mesh)
    this.aggregates.push(aggregate)
    return { mesh, body: aggregate.body }
  }

  joint(constraint: PhysicsConstraint) {
    this.constraints.add(constraint)
  }

  release(constraint: PhysicsConstraint) {
    if (this.constraints.delete(constraint)) constraint.dispose()
  }

  dispose() {
    this.constraints.forEach(constraint => constraint.dispose())
    this.constraints.clear()
    this.aggregates.splice(0).reverse().forEach(aggregate => aggregate.dispose())
    this.meshes.splice(0).reverse().forEach(mesh => mesh.dispose())
  }
}
