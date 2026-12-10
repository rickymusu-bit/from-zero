import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { HingeConstraint, LockConstraint, SpringConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import type { Blueprint, Board } from '../construction/blueprint'
import type { Art } from '../world/art'
import { measure, startTrial } from '../gameplay/trial'
import type { TrialReport } from '../gameplay/trial'
import { TrialObjects } from './objects'

export function sandboxTrial(art: Art, board: Board, blueprint: Blueprint, report: TrialReport) {
  const { scene } = art
  const objects = new TrialObjects(scene)
  const ground = objects.box('ground', new Vector3(0, -0.3, 0), new Vector3(11, 0.6, 6), 0)
  ground.mesh.isVisible = false
  const mounted = blueprint.map(piece => {
    const port = board.ports.find(candidate => candidate.id === piece.port)!
    const spec = board.parts.find(candidate => candidate.id === piece.part)!
    const [x, , z] = port.at
    const connector = ['axle', 'clamp', 'hinge', 'spring'].includes(spec.kind)
    const mesh = art.piece(spec.id, spec.shape, spec.dimensions, [x, spec.dimensions[1] / 2 + 0.02, z], spec.color, piece.turn)
    if (connector) mesh.position.y += 0.22
    const item = objects.add(mesh, spec.kind === 'support' || connector ? 0 : (spec.mass ?? 2), 0.6,
      spec.shape === 'disc' ? PhysicsShapeType.CONVEX_HULL : PhysicsShapeType.BOX)
    return { spec, connector, ...item }
  })
  for (const mount of mounted.filter(item => item.connector)) {
    const near = mounted.filter(item => !item.connector && item.spec.kind !== 'support' &&
      Vector3.Distance(item.mesh.position, mount.mesh.position) < 1.8)
    for (const item of near) {
      const pin = mount.mesh.position.subtract(item.mesh.position)
      const axis = Vector3.Forward().rotateByQuaternionToRef(mount.mesh.rotationQuaternion!, new Vector3())
      const joint = mount.spec.kind === 'spring'
        ? new SpringConstraint(Vector3.Zero(), pin, axis, Vector3.Forward(), 0.15, 0.35, 80, 1.5, scene)
        : mount.spec.kind === 'clamp'
          ? new LockConstraint(Vector3.Zero(), pin, axis, Vector3.Forward(), scene)
          : new HingeConstraint(Vector3.Zero(), pin, axis, Vector3.Forward(), scene)
      mount.body.addConstraint(item.body, joint)
      objects.joint(joint)
    }
  }
  return startTrial(scene, objects, {
    control(action, force) {
      if (action !== 'impulse') return
      const moving = mounted.find(item => !item.connector && item.spec.kind !== 'support')
      if (moving) moving.body.applyImpulse(new Vector3(0, Math.min(20, force), 3), moving.mesh.position)
    },
    after() {
      const fastest = Math.max(0, ...mounted.map(item => item.body.getLinearVelocity().length()))
      return {
        readings: [measure('Velocità massima', fastest, 'm/s')],
        message: 'Prova un impulso e osserva la risposta dei componenti.',
      }
    },
  }, report)
}
