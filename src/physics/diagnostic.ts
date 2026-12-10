import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import {
  Physics6DoFConstraint,
} from '@babylonjs/core/Physics/v2/physicsConstraint'
import { PhysicsConstraintAxis as Axis, PhysicsConstraintMotorType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { TrialObjects } from './objects'
import { STEP } from './runtime'
import type { Runtime } from './runtime'

export function runDiagnostic({ scene, run }: Runtime, report: (message: string) => void) {
  new ArcRotateCamera('diagnostic', -1.2, 1, 16, new Vector3(1, 1, 0), scene)
  new HemisphericLight('light', Vector3.Up(), scene)
  const objects = new TrialObjects(scene)
  objects.box('ground', new Vector3(0, -0.5, 0), new Vector3(40, 1, 12), 0)
  const drop = objects.box('drop', new Vector3(0, 3, 0), Vector3.One(), 1)
  const slide = objects.box('slide', new Vector3(0, 0.51, 2), Vector3.One(), 1)
  slide.body.setLinearVelocity(new Vector3(4, 0, 0))
  const pivot = objects.box('pivot', new Vector3(4, 2, 0), new Vector3(0.25, 0.25, 0.25), 0)
  const rotor = objects.box('rotor', new Vector3(4, 2, 0), new Vector3(2, 0.2, 0.2), 1)
  const limits = [Axis.LINEAR_X, Axis.LINEAR_Y, Axis.LINEAR_Z, Axis.ANGULAR_Y, Axis.ANGULAR_Z]
    .map(axis => ({ axis, minLimit: 0, maxLimit: 0 }))
  const motor = new Physics6DoFConstraint({
    pivotA: Vector3.Zero(), pivotB: Vector3.Zero(),
    axisA: Vector3.Forward(), axisB: Vector3.Forward(),
    perpAxisA: Vector3.Up(), perpAxisB: Vector3.Up(), collision: false,
  }, limits, scene)
  pivot.body.addConstraint(rotor.body, motor)
  objects.joint(motor)
  motor.setAxisMotorType(Axis.ANGULAR_X, PhysicsConstraintMotorType.VELOCITY)
  motor.setAxisMotorMaxForce(Axis.ANGULAR_X, 10)
  motor.setAxisMotorTarget(Axis.ANGULAR_X, 1.5)
  let steps = 0
  let fallAtHalf = 0
  scene.onAfterPhysicsObservable.add(() => {
    steps++
    if (steps === 30) fallAtHalf = drop.mesh.position.y
    if (steps !== 120) return
    scene.physicsEnabled = false
    report(JSON.stringify({
      steps, seconds: steps * STEP, fallAtHalf,
      restingHeight: drop.mesh.position.y,
      slideDistance: slide.mesh.position.x,
      slideSpeed: slide.body.getLinearVelocity().length(),
      hingeError: Vector3.Distance(pivot.mesh.position, rotor.mesh.position),
      motorSpeed: rotor.body.getAngularVelocity().length(),
    }))
  })
  scene.physicsEnabled = true
  run()
}
