import { installed } from '../construction/blueprint'
import type { Board, Blueprint } from '../construction/blueprint'
import { colors } from '../content/catalog'
import { waterSettings, millSettings } from '../content/energy'
import { TrialObjects } from '../physics/objects'
import { powerBudget, reflectedLoad, rpm, sourceTorque, stepRotor, transmission } from '../science/energy'
import type { WheelConfig } from '../science/energy'
import { stabilityElapsed } from '../science/statics'
import type { Art } from '../world/art'
import { gearMesh, wheelMesh } from '../world/machines'
import { measure, startTrial } from './trial'
import type { TrialReport } from './trial'

export function wheelConfig(blueprint: Blueprint, board: Board): WheelConfig | null {
  const get = (port: string) => installed(blueprint, board, port)
  const radius = get('runner')?.data?.radius
  const blade = get('blades')?.data
  const depth = get('depth')?.data?.depth
  if (!get('shaft') || !radius || !blade || depth === undefined) return null
  return { radius, blade: blade.blade, count: blade.count, depth }
}

export function energyTrial(
  art: Art, board: Board, blueprint: Blueprint, report: TrialReport, source?: WheelConfig | null,
) {
  const mill = source !== undefined
  const config = mill ? source : wheelConfig(blueprint, board)
  if (!config) return mill ? 'Serve una ruota collaudata per alimentare la macina.' :
    'Monta asse, ruota, pale e regolatore d’immersione.'
  const ratio = mill ? installed(blueprint, board, 'gear')?.data?.ratio : 1
  if (!ratio || (mill && (!installed(blueprint, board, 'shaft') || !installed(blueprint, board, 'coupling')))) {
    return 'Collega asse, ingranaggi e giunto alla macina.'
  }
  const { scene } = art
  const budget = powerBudget(config, waterSettings)
  const efficiency = mill ? millSettings.efficiency : 1
  const load = mill ? millSettings.load : waterSettings.load
  const settings = mill ? millSettings : waterSettings
  const loadAtWheel = reflectedLoad(load, ratio, efficiency)
  const atX = mill ? -1.65 : 0
  const scale = 3.6
  const waterLine = 0.23
  const wheelCenter = waterLine + scale * config.radius * (1 - config.depth)
  const water = art.box('corrente', [5.5, 0.08, 1.75], [0, waterLine - 0.043, 0.01], '#4a9d99')
  art.paint(water, '#4a9d99', 0.80)
  const extra = [
    water, art.box('canale', [5.5, 0.24, 2.0], [0, 0.08, 0], '#6c8985'),
    art.box('cuscinetto', [0.35, wheelCenter + 0.08, 0.19], [atX, wheelCenter / 2, -0.46], colors.rock),
    art.box('albero', [0.14, 0.14, 0.86], [atX, wheelCenter, 0], colors.metal),
  ]
  const rig = wheelMesh(art, config, [atX, wheelCenter, 0], scale)
  const pinionR = 0.1
  const gearR = pinionR * ratio
  const gearX = atX + pinionR + gearR
  const gearZ = 0.54
  const pinion = mill ? gearMesh(art, pinionR, 9, [atX, wheelCenter, gearZ]) : undefined
  const gear = mill ? gearMesh(art, gearR, 9 * ratio, [gearX, wheelCenter, gearZ]) : undefined
  const stone = mill ? art.piece('macina', 'disc', [0.72, 0.72, 0.21], [gearX, 0.61, 1.27], colors.rock) : undefined
  if (stone) {
    stone.rotation.x = Math.PI / 2
    art.box('maniglia', [0.46, 0.065, 0.06], [0, 0, 0.11], colors.wood).parent = stone
    extra.push(
      stone, art.box('banco-macina', [0.9, 0.48, 0.92], [gearX, 0.29, 1.28], colors.wood),
      art.box('albero-motrice', [0.065, 0.065, 0.58], [atX, wheelCenter, 0.38], colors.metal),
      art.box('albero-condotto', [0.085, 0.085, 0.77], [gearX, wheelCenter, 0.90], colors.metal),
      art.box('rinvio-angolare', [0.23, 0.25, 0.28], [gearX, 0.79, 1.27], colors.metal),
      art.box('montante', [0.14, wheelCenter, 0.17], [gearX, wheelCenter / 2, 0.76], colors.rock),
    )
  }
  const foam = Array.from({ length: 10 }, (_, index) => {
    const streak = art.box('schiuma', [0.26 + index % 3 * 0.07, 0.01, 0.032],
      [-2.7 + index * 0.54, waterLine, (index % 4 - 1.5) * 0.31], '#a3d8c1')
    extra.push(streak)
    return streak
  })
  let state = { omega: 0, angle: 0 }
  let stable = 0
  return startTrial(scene, new TrialObjects(scene), {
    after(dt, time) {
      state = stepRotor(state, budget, loadAtWheel, waterSettings.inertia, waterSettings.viscous, dt)
      const currentTorque = sourceTorque(budget, state.omega)
      const power = currentTorque * state.omega
      const connected = state.omega > 0.001
      const availableTorque = Math.max(0, currentTorque - waterSettings.viscous * state.omega)
      const output = transmission(state.omega, connected ? Math.min(availableTorque, loadAtWheel) : availableTorque, ratio, efficiency)
      const outputRpm = rpm(output.speed)
      const withinGoal = mill ? outputRpm >= millSettings.minRpm && outputRpm <= millSettings.maxRpm && output.torque >= load - 0.005
        : output.power >= waterSettings.minPower
      stable = stabilityElapsed(withinGoal && power <= budget.limit + 1e-8, stable, dt)
      rig.rotation.z = -state.angle
      if (pinion) pinion.rotation.z = -state.angle
      if (gear) gear.rotation.z = state.angle / ratio
      if (stone) stone.rotation.y = -state.angle / ratio
      foam.forEach((streak, index) => { streak.position.x = -2.7 + (index * 0.54 + time * 0.9) % 5.4 })

      const readings = [
        measure(mill ? 'Velocità macina' : 'Velocità ruota', outputRpm, 'rpm', 1),
        measure('Velocità angolare', output.speed, 'rad/s', 2),
        measure(connected ? 'Coppia al carico' : 'Coppia disponibile', output.torque, 'N·m'),
        measure('Potenza al carico', output.power, 'W', 1),
        measure('Limite della ruota', budget.limit, 'W', 1),
        measure('Erogazione continua', Math.min(stable, settings.stableSeconds), 's', 1),
      ]
      if (stable + 1e-8 >= settings.stableSeconds) return {
        readings, verdict: 'passed', message: mill ? 'La macina mantiene coppia e velocità sotto carico.' :
          'La ruota ha alimentato il carico per 10 secondi, entro il budget del fiume.',
      }
      const stalling = time > 1.5 && state.omega < 0.001
      if (stalling || time >= settings.testSeconds) return {
        readings, verdict: 'failed',
        message: budget.stall === 0 ? 'Le pale non intercettano il flusso. Aumenta l’immersione.' :
          stalling ? 'La coppia di stallo è insufficiente per avviare il carico.' :
            mill ? 'La macina resta fuori dalla fascia di velocità. Prova un rapporto diverso.' :
              'La potenza al carico è insufficiente. Rivedi pale, raggio e immersione.',
      }
      return { readings, message: withinGoal ? 'Prova sotto carico. Mantieni la soglia per 10 secondi.' :
        'Il sistema sta raggiungendo il regime sotto carico.' }
    },
  }, report, () => {
    rig.dispose()
    pinion?.dispose()
    gear?.dispose()
    extra.forEach(mesh => mesh.dispose())
  })
}
