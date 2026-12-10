import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PhysicsConstraintAxis as Axis } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { PhysicsConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { installed } from '../construction/blueprint'
import type { Board, Blueprint, PartSpec } from '../construction/blueprint'
import { bridgeSettings as settings } from '../content/structures'
import { colors } from '../content/catalog'
import { TrialObjects } from '../physics/objects'
import { guide, latch } from '../physics/guides'
import { spanLoads } from '../science/structures'
import { stabilityElapsed } from '../science/statics'
import type { Art } from '../world/art'
import { measure, startTrial } from './trial'
import type { TrialReport } from './trial'

interface SpanPlan {
  start: number
  length: number
  rails: Array<PartSpec | undefined>
  left: PartSpec | undefined
  right: PartSpec | undefined
}

function planSpans(board: Board, blueprint: Blueprint): SpanPlan[] | string {
  const get = (port: string) => installed(blueprint, board, port)
  const lane = (side: string) => [get(`${side}-near`), get(`${side}-far`)]
  const whole = lane('whole')
  const left = lane('left')
  const right = lane('right')
  if (whole.some(Boolean) && [...left, ...right].some(Boolean)) return 'Le travi lunghe e corte occupano la stessa campata. Scegli una geometria.'
  if (whole.some(Boolean)) return [{
    start: -2, length: 4, rails: whole, left: get('bank-left'), right: get('bank-right'),
  }]
  if ([...left, ...right].some(Boolean)) return [
    { start: -2, length: 2, rails: left, left: get('bank-left'), right: get('middle') },
    { start: 0, length: 2, rails: right, left: get('middle'), right: get('bank-right') },
  ]
  return 'Monta almeno una trave per iniziare la prova.'
}

export function bridgeTrial(art: Art, board: Board, blueprint: Blueprint, report: TrialReport) {
  const plans = planSpans(board, blueprint)
  if (typeof plans === 'string') return plans
  const { scene } = art
  const objects = new TrialObjects(scene)
  const extra = [
    art.box('acqua', [4, 0.045, 3.8], [0, 0.12, 0], '#43938f'),
    art.box('destinazione', [1.8, 0.014, 0.82], [3.05, settings.ground + 0.003, 0], '#a3b571'),
  ]
  for (const sign of [-1, 1]) {
    const bank = objects.add(art.box('riva', [2.4, settings.ground, 3.8],
      [sign * 3.24, settings.ground / 2, 0], '#637c53'), 0, 0.75)
    bank.mesh.isPickable = false
    objects.add(art.box('appoggio', [0.34, settings.bearingHeight, 1.2],
      [sign * 1.99, settings.bearingHeight / 2, 0], '#889083'), 0, 0.7)
  }
  const pier = installed(blueprint, board, 'pier')
  if (pier) objects.add(art.box('pilastro', [0.39, settings.bearingHeight + 0.15, 0.94],
    [0, (settings.bearingHeight - 0.15) / 2, 0], pier.color), 0, 0.65)
  const footing = objects.box('fondo', new Vector3(0, -0.35, 0), new Vector3(10, 0.5, 5), 0)
  footing.mesh.isVisible = false

  const bridgeJoints: PhysicsConstraint[] = []
  const spans = plans.map(plan => {
    const center = plan.start + plan.length / 2
    const rails = plan.rails.flatMap((rail, index) => {
      if (!rail?.mass) return []
      const z = index ? settings.lane : -settings.lane
      const mass = rail.mass + settings.crossheadMass * Number(Boolean(plan.left && plan.right)) / 2
      const item = objects.add(art.box('trave', rail.dimensions,
        [center, settings.bearingHeight + settings.girderDepth / 2 + 0.005, z], rail.color), mass, 0.72)
      return [{ ...item, rail, mass }]
    })
    for (const [end, crosshead] of [[-1, plan.left], [1, plan.right]] as const) {
      if (!crosshead || rails.length !== 2) continue
      const [front, back] = rails
      art.box('traversa', [0.14, 0.09, 0.62], [end * (plan.length / 2 - 0.095), -0.018, settings.lane], crosshead.color).parent = front.mesh
      bridgeJoints.push(latch(scene, objects, front.body, back.body, back.mesh.position.subtract(front.mesh.position)))
    }
    return { ...plan, rails }
  })
  const cartHeight = 0.33
  const cart = objects.add(art.box('carrello', [0.64, cartHeight, 0.59],
    [settings.start, settings.ground + cartHeight / 2 + 0.008, 0], colors.metal),
  settings.cartMass + settings.payload, 0.24)
  art.box('quaranta-kg', [0.42, 0.32, 0.46], [0, 0.26, 0], colors.brass).parent = cart.mesh
  const wheels = [-0.22, 0.22].flatMap(x => [-0.32, 0.32].map(z => {
    const wheel = art.piece('ruota', 'disc', [0.19, 0.19, 0.08], [x, -0.068, z], '#493d32')
    wheel.parent = cart.mesh
    art.box('raggio', [0.16, 0.018, 0.081], [0, 0, 0], colors.oak).parent = wheel
    return wheel
  }))
  guide(scene, objects, footing.body, cart.body, cart.mesh.position.subtract(footing.mesh.position), [Axis.LINEAR_X, Axis.LINEAR_Y])

  let failed = ''
  let failedAt = 0
  let stable = 0
  let peak = 0
  let reaction = 0
  let utilization = 0
  return startTrial(scene, objects, {
    before() {
      if (failed) return
      const speed = cart.body.getLinearVelocity().x
      const remaining = settings.destination - cart.mesh.position.x
      const desiredSpeed = Math.max(0, Math.min(1.15, remaining * 2.3))
      const force = Math.max(-180, Math.min(180, 400 * (desiredSpeed - speed)))
      cart.body.applyForce(new Vector3(force, 0, 0), cart.mesh.position)
    },
    after(dt, time) {
      const x = cart.mesh.position.x
      for (const wheel of wheels) wheel.rotation.z = -(x - settings.start) / 0.095
      let failure = ''
      if (plans.length > 1 && !pier) failure = 'Perdita di appoggio al centro. La campata corta deve poggiare sul pilastro.'
      for (const span of spans) {
        if (span.rails.length !== 2 || !span.left || !span.right) {
          failure ||= 'Il piano non è collegato su entrambi i lati. Il carrello perde l’appoggio.'
          continue
        }
        const underLoad = x >= span.start && x <= span.start + span.length
        for (const beam of span.rails) {
          const demand = spanLoads(span.length, beam.mass / span.length,
            underLoad ? (settings.cartMass + settings.payload) / 2 : 0, x - span.start)
          peak = Math.max(peak, demand.moment)
          reaction = Math.max(reaction, demand.left, demand.right)
          utilization = Math.max(utilization, demand.moment / beam.rail.data!.moment,
            demand.left / span.left.data!.shear, demand.right / span.right.data!.shear)
          if (utilization > 1) failure ||= 'Sovraccarico: la trave o il collegamento supera la propria soglia.'
          if (Math.abs(beam.mesh.rotationQuaternion!.toEulerAngles().z) > 0.16) failure ||= 'Ribaltamento o perdita di appoggio della campata.'
        }
      }
      if (cart.mesh.position.y < settings.ground + cartHeight / 2 - 0.15) failure ||= 'Il carrello è caduto oltre il piano di passaggio.'
      if (failure && !failed) {
        failed = failure
        failedAt = time
        bridgeJoints.forEach(joint => objects.release(joint))
        if (utilization > 1) {
          for (const span of spans) for (const beam of span.rails) {
            beam.body.shape!.filterCollideMask = 0
            art.paint(beam.mesh, colors.red)
          }
        }
      }
      stable = stabilityElapsed(!failed && x >= 2.65 && cart.body.getLinearVelocity().length() < settings.maxSpeed, stable, dt)
      const readings = [
        measure('Posizione carrello', x, 'm'), measure('Carico utile', settings.payload, 'kg', 0),
        measure('Momento massimo', peak, 'N·m', 1), measure('Reazione massima', reaction, 'N', 1),
        measure('Soglia di resistenza utilizzata', utilization * 100, '%', 0),
        measure('Stabilità a fine corsa', Math.min(stable, settings.stableSeconds), 's', 1),
      ]
      if (failed && time - failedAt >= 0.6) return { readings, message: failed, verdict: 'failed' }
      if (stable + 1e-8 >= settings.stableSeconds) return {
        readings, message: 'Il carrello ha attraversato il ponte ed è rimasto stabile per 5 secondi.', verdict: 'passed',
      }
      if (time > settings.maxTestTime) return { readings, message: 'Il carrello non ha completato l’attraversamento. Controlla appoggi e allineamento.', verdict: 'failed' }
      return { readings, message: failed || (x >= 2.65 ? 'Verifica della stabilità sulla riva.' : 'Il carrello sta attraversando la campata.') }
    },
  }, report, () => extra.forEach(mesh => mesh.dispose()))
}
