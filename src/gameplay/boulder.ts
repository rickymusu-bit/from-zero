import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PhysicsConstraintAxis as Axis } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { Blueprint, Board } from '../construction/blueprint'
import { installed } from '../construction/blueprint'
import { boulderSettings as settings } from '../content/mechanics'
import { colors } from '../content/catalog'
import { TrialObjects } from '../physics/objects'
import { guide, latch } from '../physics/guides'
import { G, liftModel, stabilityElapsed } from '../science/statics'
import type { Art } from '../world/art'
import { measure, startTrial } from './trial'
import type { TrialReport } from './trial'

export function boulderTrial(art: Art, board: Board, blueprint: Blueprint, report: TrialReport) {
  const lever = installed(blueprint, board, 'lever')?.data?.length
  if (!lever || !['cart', 'cradle', 'hinge'].every(port => installed(blueprint, board, port))) {
    return 'Monta leva, perno, culla e carrello per collegare il comando al masso.'
  }
  const { scene } = art
  const objects = new TrialObjects(scene)
  const endpoint = (settings.endMin + settings.endMax) / 2
  const mark = art.box('consegna', [settings.endMax - settings.endMin, 0.025, 1.45], [endpoint, 0.015, 0], '#a6bd69')
  const railLines = [-0.55, 0.55].map(z => art.box('guida', [9.5, 0.04, 0.07], [0, 0.035, z], '#6d8275'))
  const floor = objects.box('suolo', new Vector3(0, -0.2, 0), new Vector3(11, 0.4, 5), 0)
  floor.mesh.isVisible = false
  const carriage = objects.add(art.box('carrello', [1.30, 0.17, 0.9], [settings.start, 0.18, 0], colors.wood), settings.cartMass, 0.6)
  const horizontal = guide(scene, objects, floor.body, carriage.body, carriage.mesh.position.subtract(floor.mesh.position), Axis.LINEAR_X)
  horizontal.setAxisFriction(Axis.LINEAR_X, 0)
  const parking = latch(scene, objects, floor.body, carriage.body, carriage.mesh.position.subtract(floor.mesh.position))
  const plate = objects.add(art.box('culla', [0.7, 0.10, 0.76], [settings.start, 0.32, 0], colors.metal), settings.cradleMass, 0.85)
  const plateZero = plate.mesh.position.y
  const liftGuide = guide(scene, objects, carriage.body, plate.body, plate.mesh.position.subtract(carriage.mesh.position),
    Axis.LINEAR_Y, [0, settings.plateTravel])
  const rock = objects.add(art.box('masso', [0.53, 0.55, 0.57], [settings.start, plateZero + 0.326, 0], colors.rock), settings.mass, 0.85)
  const rim = art.box('venatura', [0.50, 0.07, 0.571], [0, 0.06, 0], '#92968a')
  rim.parent = rock.mesh
  const wheels = [-0.44, 0.44].flatMap(x => [-0.48, 0.48].map(z => {
    const mesh = art.piece('ruota', 'disc', [0.35, 0.35, 0.11], [x, 0, z], '#52463b')
    mesh.parent = carriage.mesh
    art.box('raggio', [0.25, 0.045, 0.12], [0, 0, 0], colors.oak).parent = mesh
    return mesh
  }))
  const pivot = art.piece('perno', 'disc', [0.18, 0.18, 0.20], [-0.5, 0.45, 0.61], colors.brass)
  pivot.parent = carriage.mesh
  const link = art.box('manico', [lever + settings.handleShort, 0.11, 0.15],
    [(settings.handleShort - lever) / 2, 0, 0], colors.oak)
  link.parent = pivot

  let command = 'idle'
  let force = 160
  let released = false
  let locked = false
  let maxLift = 0
  let stable = 0
  let elapsedLiftCommand = 0
  let inputWork = 0
  let dissipated = 0
  let lastX = carriage.mesh.position.x
  let lastY = plateZero
  let powerForce = 0
  let resistance = 0
  let effort = 0
  let peakEffort = 0
  const model = liftModel(lever, settings.handleShort, settings.efficiency, force, 0)
  const baseline = plateZero + 0.05 + 0.275

  return startTrial(scene, objects, {
    control(action, value) {
      if (action === 'force') force = Math.max(0, Math.min(settings.maxForce, value))
      if (action === 'lift' && !locked) {
        command = 'lift'
        elapsedLiftCommand = 0
      }
      if (action === 'drive' && locked) command = 'drive'
      if (action === 'brake' && locked) command = 'brake'
    },
    before(dt) {
      effort = 0
      const raised = plate.mesh.position.y - plateZero
      if (!locked && command === 'lift') {
        elapsedLiftCommand += dt
        if (raised >= settings.plateTravel - 0.014) {
          objects.release(liftGuide)
          latch(scene, objects, carriage.body, plate.body, plate.mesh.position.subtract(carriage.mesh.position))
          locked = true
          command = 'idle'
        } else {
          effort = force
          const useful = liftModel(lever, settings.handleShort, settings.efficiency, effort, raised)
          plate.body.applyForce(new Vector3(0, useful.forceOut, 0), plate.mesh.position)
        }
      }
      if (locked && command === 'drive' && !released) {
        objects.release(parking)
        released = true
      }
      powerForce = 0
      resistance = 0
      if (!released) return
      const speed = carriage.body.getLinearVelocity().x
      if (command === 'drive' && carriage.mesh.position.x >= settings.endMin + 0.15) command = 'brake'
      if (command === 'drive') powerForce = Math.min(force, Math.max(0, 180 * (1.3 - speed)))
      effort = powerForce
      const coefficient = command === 'brake' ? settings.brake : settings.rolling
      resistance = Math.sign(speed) * Math.min(coefficient * G * (settings.cartMass + settings.cradleMass + settings.mass), Math.abs(speed) * 650)
      carriage.body.applyForce(new Vector3(powerForce - resistance, 0, 0), carriage.mesh.position)
    },
    after(dt) {
      const raised = Math.max(0, plate.mesh.position.y - plateZero)
      const deltaX = carriage.mesh.position.x - lastX
      const deltaY = plate.mesh.position.y - lastY
      if (!locked && command === 'lift') {
        const work = Math.max(0, deltaY * force * model.ratio)
        inputWork += work
        dissipated += work * (1 - settings.efficiency)
      }
      if (released) {
        inputWork += Math.max(0, powerForce * deltaX)
        dissipated += Math.max(0, resistance * deltaX)
      }
      lastX = carriage.mesh.position.x
      lastY = plate.mesh.position.y
      peakEffort = Math.max(peakEffort, effort)
      const rockLift = rock.mesh.position.y - baseline
      maxLift = Math.max(maxLift, rockLift)
      const speed = rock.body.getLinearVelocity().length()
      stable = stabilityElapsed(released && rock.mesh.position.x >= settings.endMin && rock.mesh.position.x <= settings.endMax &&
        maxLift >= settings.lift && speed < settings.stableSpeed && rockLift >= settings.lift - 0.03 &&
        rock.body.getAngularVelocity().length() < 0.1, stable, dt)
      for (const wheel of wheels) wheel.rotation.z = -(carriage.mesh.position.x - settings.start) / 0.175
      pivot.rotation.z = Math.asin(Math.min(raised / settings.handleShort, 0.99))
      const readings = [
        measure('Picco di forza', peakEffort, 'N', 0), measure('Sollevamento', maxLift, 'm', 3),
        measure('Corsa del manico', raised * model.ratio, 'm'), measure('Distanza', carriage.mesh.position.x - settings.start, 'm'),
        measure('Lavoro immesso', inputWork, 'J', 1), measure('Lavoro dissipato stimato', dissipated, 'J', 1),
      ]
      if (stable + 1e-8 >= settings.stabilityTime) return {
        readings, verdict: 'passed', message: 'Masso consegnato e stabile sulla piazzola.',
      }
      if (elapsedLiftCommand > 5 && !locked) return {
        readings, verdict: 'failed', message: 'La culla non si alza abbastanza. Aumenta la leva o la forza disponibile.',
      }
      if (rock.mesh.position.y < baseline - 0.15 || Math.abs(rock.mesh.position.x - carriage.mesh.position.x) > 0.68) {
        return { readings, verdict: 'failed', message: 'Il masso ha perso l’appoggio della culla.' }
      }
      return {
        readings, message: !locked ? 'Regola la forza e aziona la leva per sollevare la culla.' :
          !released ? 'Culla bloccata. Premi Avanza per raggiungere la piazzola.' : 'Trasporta il masso fino alla piazzola.',
      }
    },
  }, report, () => [mark, ...railLines].forEach(mesh => mesh.dispose()))
}
