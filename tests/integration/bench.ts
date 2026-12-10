import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { Board } from '../../src/construction/blueprint'
import { Editor } from '../../src/construction/editor'
import { balanceStation, boulderStation } from '../../src/content/mechanics'
import type { BalanceStage } from '../../src/content/mechanics'
import { balanceTrial } from '../../src/gameplay/balance'
import { millStation, waterStation } from '../../src/content/energy'
import { energyTrial } from '../../src/gameplay/energy'
import { bridgeStation } from '../../src/content/structures'
import { bridgeTrial } from '../../src/gameplay/bridge'
import { boulderTrial } from '../../src/gameplay/boulder'
import type { Trial, TrialFrame, TrialReport } from '../../src/gameplay/trial'
import { createRuntime } from '../../src/physics/runtime'
import { Art } from '../../src/world/art'
import { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'

type Parts = readonly [port: string, part: string][]
type TrialId = BalanceStage | 'boulder' | 'bridge' | 'water' | 'mill'
interface BenchApi {
  run(trial: TrialId, parts: Parts): string | null
  action(command: string, value: number): void
  frame?: TrialFrame
  bodies(): number
  stop(): void
}

declare global {
  interface Window { bench: BenchApi }
}

const canvas = document.querySelector<HTMLCanvasElement>('canvas')!
canvas.width = 480
canvas.height = 270
canvas.style.width = '480px'
canvas.style.height = '270px'
const runtime = await createRuntime(canvas)
const { scene } = runtime
new ArcRotateCamera('test', -1.6, 1, 10, new Vector3(0, 0.6, 0), scene)
new HemisphericLight('light', Vector3.Up(), scene)
const art = new Art(scene)
let active: Trial | undefined
const report: TrialReport = frame => { window.bench.frame = frame }

function createBlueprint(board: Board, parts: Parts) {
  const editor = new Editor(board)
  for (const [port, part] of parts) {
    const error = editor.place(part, port, 0)
    if (error) throw new Error(error)
  }
  return editor.blueprint
}

window.bench = {
  run(trial, parts) {
    active?.dispose()
    window.bench.frame = undefined
    const station = trial === 'water' ? waterStation : trial === 'mill' ? millStation :
      trial === 'bridge' ? bridgeStation : trial === 'boulder' ? boulderStation : balanceStation(trial)
    const blueprint = createBlueprint(station.board, parts)
    const result = trial === 'water' ? energyTrial(art, station.board, blueprint, report) :
      trial === 'mill' ? energyTrial(art, station.board, blueprint, report, { radius: 0.16, count: 8, blade: 1, depth: 0.25 }) :
      trial === 'bridge'
      ? bridgeTrial(art, station.board, blueprint, report)
      : trial === 'boulder' ? boulderTrial(art, station.board, blueprint, report)
      : balanceTrial(art, station.board, blueprint, trial, report)
    if (typeof result === 'string') return result
    active = result
    return null
  },
  action: (command, value) => active?.control?.(command, value),
  bodies: () => (scene.getPhysicsEngine() as PhysicsEngine).getBodies().length,
  stop: () => active?.dispose(),
}
runtime.run()
document.querySelector('#ready')!.textContent = 'Pronto'
