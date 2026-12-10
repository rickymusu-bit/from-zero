import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody'
import type { Yard } from '../world/yard'
import type { RigidPiece } from '../world/rigid-piece'
import { site } from '../world/scenario'

export interface ContactSelection { piece: RigidPiece; local: Vector3 }
export function applicationPoint({ piece, local }: ContactSelection) {
  return Vector3.TransformCoordinates(local, piece.mesh.computeWorldMatrix(true))
}

function source(yard: Yard, selected: ContactSelection, point: Vector3) {
  for (const worker of yard.crew) {
    const center = worker.mesh.position
    if (Vector3.Distance(center, point) > site.push.reach) continue
    const direction = point.subtract(center).normalize()
    const hit = yard.solver.raycast(center, point.add(direction.scale(0.06)), { ignoreBody: worker.body })
    if (hit.body !== selected.piece.body || Vector3.Distance(hit.hitPointWorld, point) > 0.045) continue
    const feet = yard.solver.raycast(center, center.add(new Vector3(0, -0.5, 0)), { ignoreBody: worker.body })
    if (feet.body?.transformNode.name === 'Suolo' && feet.hitNormalWorld.y > 0.9) return worker
  }
}

function velocityAt(body: PhysicsBody, center: Vector3, point: Vector3) {
  return body.getLinearVelocity().add(Vector3.Cross(body.getAngularVelocity(), point.subtract(center)))
}

export function preparePush(yard: Yard, selected: ContactSelection) {
  const worker = source(yard, selected, applicationPoint(selected))
  if (!worker) return
  let remaining: number = site.push.seconds
  return {
    worker: worker.mesh.name,
    apply(dt: number) {
      const point = applicationPoint(selected)
      if (remaining < 1e-8 || source(yard, selected, point) !== worker) return
      const axis = point.subtract(worker.mesh.position)
      axis.y = 0
      if (axis.lengthSquared() < 1e-6) return
      axis.normalize()
      const relative = velocityAt(selected.piece.body, selected.piece.mesh.position, point)
        .subtract(velocityAt(worker.body, worker.mesh.position, point))
      const force = Math.min(site.push.newtons, site.push.watts / Math.max(0.01, Vector3.Dot(relative, axis)))
      const impulse = axis.scale(force * Math.min(dt, remaining))
      selected.piece.body.applyImpulse(impulse, point)
      worker.body.applyImpulse(impulse.negate(), point)
      remaining -= dt
      return { point, force: axis.scale(force), finished: remaining < 1e-8 }
    },
  }
}
