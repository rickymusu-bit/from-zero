import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HingeConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { installed } from '../construction/blueprint'
import type { Blueprint, Board } from '../construction/blueprint'
import { balanceSettings as settings } from '../content/mechanics'
import type { BalanceStage } from '../content/mechanics'
import { colors } from '../content/catalog'
import { TrialObjects } from '../physics/objects'
import { combinedMass, massFromMoments, signedMoment, stabilityElapsed } from '../science/statics'
import type { Art } from '../world/art'
import { measure, startTrial } from './trial'
import type { TrialReport } from './trial'

export function balanceTrial(art: Art, board: Board, blueprint: Blueprint, stage: BalanceStage, report: TrialReport) {
  if (!installed(blueprint, board, 'pivot')) return 'Monta un fulcro prima di collaudare la trave.'
  const known = board.ports.flatMap(port => {
    const part = installed(blueprint, board, port.id)
    return part?.kind === 'weight' && part.mass ? [{ mass: part.mass, arm: port.at[0] }] : []
  })
  const unknown = stage === 'calibrate' ? null : settings.unknowns[stage === 'unknown-a' ? 0 : 1]
  if (!known.some(load => load.arm > 0) || (unknown === null && !known.some(load => load.arm < 0))) {
    return 'Posiziona una massa su ciascun lato della trave.'
  }
  const loads = unknown === null ? known : [...known, { mass: unknown, arm: -settings.unknownArm }]
  const torque = signedMoment(loads)
  const { scene } = art
  const objects = new TrialObjects(scene)
  const [width, height, depth] = settings.dimensions
  const sampleY = (height + settings.sampleDimensions[1]) / 2
  const intrinsic = width * height * depth * settings.density
  const mass = combinedMass([
    { weight: intrinsic, x: 0, y: 0, size: settings.dimensions },
    ...loads.map(load => ({ weight: load.mass, x: load.arm, y: sampleY, size: settings.sampleDimensions })),
  ])
  const bar = objects.add(art.box('trave', settings.dimensions, [0, settings.height, 0], colors.wood), mass.mass, 0.55)
  bar.body.setMassProperties({
    mass: mass.mass, centerOfMass: new Vector3(mass.centerX, mass.centerY, 0),
    inertia: new Vector3(mass.ix, mass.iy, mass.iz),
  })
  bar.body.setAngularDamping(settings.angularDamping)
  const pivot = objects.add(art.piece('fulcro', 'disc', [0.16, 0.16, 0.37], [0, settings.height + settings.pivotOffset, 0], colors.metal), 0, 0.6)
  pivot.body.shape!.filterCollideMask = 0
  const joint = new HingeConstraint(Vector3.Zero(), new Vector3(0, settings.pivotOffset, 0),
    Vector3.Forward(), Vector3.Forward(), scene)
  pivot.body.addConstraint(bar.body, joint)
  objects.joint(joint)

  const stand = art.box('sostegno', [0.24, settings.height + settings.pivotOffset, 0.17],
    [0, (settings.height + settings.pivotOffset) / 2, 0.22], colors.rock)
  art.box('forcella', [0.05, settings.pivotOffset + 0.05, 0.16], [0, settings.pivotOffset / 2, 0], colors.wood).parent = bar.mesh
  loads.forEach((load, index) => {
    const sample = art.box('campione', settings.sampleDimensions, [load.arm, sampleY, 0],
      unknown !== null && index === loads.length - 1 ? colors.red : colors.brass)
    sample.parent = bar.mesh
  })
  for (let quarter = -8; quarter <= 8; quarter++) {
    art.box('tacca', [quarter % 4 === 0 ? 0.026 : 0.012, 0.012, 0.17],
      [quarter * settings.interval, 0.05, 0], '#e3b27e').parent = bar.mesh
  }
  let stable = 0
  let guess: number | undefined
  return startTrial(scene, objects, {
    control(action, value) { if (action === 'estimate' && Number.isFinite(value)) guess = value },
    after(dt, time) {
      const angle = bar.mesh.rotationQuaternion!.toEulerAngles().z
      const omega = bar.body.getAngularVelocity().length()
      const clear = bar.mesh.position.y - Math.abs(Math.sin(angle)) * width / 2 - height / 2 > 0.06
      const isBalanced = Math.abs(angle) <= settings.maxAngle && omega < settings.maxOmega &&
        Math.abs(torque) <= settings.maxMoment && clear
      stable = stabilityElapsed(isBalanced, stable, dt)
      const readings = [
        measure('Inclinazione', angle * 180 / Math.PI, '°', 1),
        measure('Velocità angolare', omega, 'rad/s', 3),
        measure('Equilibrio continuo', Math.min(stable, settings.stableSeconds), 's', 1),
      ]
      if (unknown === null) readings.push(measure('Momento risultante', torque, 'N·m'))
      if (!clear || time >= settings.testSeconds) return {
        readings, verdict: 'failed',
        message: !clear ? 'Un lato ha raggiunto il banco. La trave deve restare libera.' :
          'I momenti non si compensano. Sposta una massa verso il fulcro o più lontano.',
      }
      if (guess !== undefined && unknown !== null) {
        const error = Math.abs(guess - unknown) / unknown
        return {
          readings: [...readings, measure('Massa di riferimento', unknown, 'kg'), measure('Scarto', error * 100, '%', 1)],
          verdict: error <= settings.estimateTolerance ? 'passed' : 'failed',
          message: error <= settings.estimateTolerance ? 'Stima confermata entro il 5%.' :
            'La stima supera il margine del 5%. Ricontrolla massa campione e bracci.',
        }
      }
      if (stable + 1e-8 >= settings.stableSeconds) {
        if (unknown === null) return { readings, verdict: 'passed', message: 'Trave in equilibrio. Ora puoi misurare gli oggetti ignoti.' }
        return {
          readings, prompt: 'estimate',
          message: `Trave in equilibrio. Il braccio dell’oggetto ignoto è ${settings.unknownArm} m.`,
        }
      }
      return { readings, message: stable > 0 ? 'Verifica che l’equilibrio duri 3 secondi.' :
        `Carico di riferimento sul lato destro: ${massFromMoments(known.filter(load => load.arm > 0), 1).toLocaleString('it-IT')} kg·m.` }
    },
  }, report, () => stand.dispose())
}
