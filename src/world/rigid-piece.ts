import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { Scene } from '@babylonjs/core/scene'
import type { RigidBodies } from '../physics/objects'
import { properties, site } from './scenario'
import type { Piece } from './scenario'

export function rigidPiece(scene: Scene, owner: RigidBodies, spec: Piece,
  pose?: { position: Vector3; rotation: Quaternion }) {
  const g = spec.geometry
  const massProps = properties(g)
  const stone = g.kind === 'stone'
  const mesh = stone ? MeshBuilder.CreateBox(spec.id, { width: g.length, height: g.height, depth: g.width,
    faceColors: Array.from({ length: 6 }, (_, i) => i === 3 ? new Color4(0.65, 0.72, 0.67, 1) : Color4.FromHexString('#ffffffff')) }, scene)
    : MeshBuilder.CreateCylinder(spec.id, { height: g.length, diameter: g.diameter, tessellation: 24 }, scene)
  mesh.position.set(spec.x, (stone ? g.height : g.diameter) / 2, spec.z)
  if (!stone) mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(), Math.PI/2)
  if (pose) { mesh.position.copyFrom(pose.position); mesh.rotationQuaternion = pose.rotation.clone() }
  const { body } = owner.add(mesh, massProps.mass, site.materials[g.kind].friction,
    stone ? PhysicsShapeType.BOX : PhysicsShapeType.CYLINDER)
  // Havok's inertia field is I/m in the body's local frame.
  body.setMassProperties({ mass: massProps.mass, inertia: Vector3.FromArray(massProps.inertia).scale(1/massProps.mass),
    inertiaOrientation: Quaternion.Identity(), centerOfMass: Vector3.Zero() })
  return { spec, mesh, body, mass: massProps.mass, inertia: massProps.inertia, assembly: undefined as PieceIdentity | undefined }
}
export type RigidPiece = ReturnType<typeof rigidPiece>

interface PieceIdentity { id: string; label: string; mass: number }
export function pieceIdentity(piece: RigidPiece): PieceIdentity {
  return piece.assembly ?? { id: piece.spec.id, label: piece.spec.label, mass: piece.mass }
}
