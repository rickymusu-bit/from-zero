import { campaignTrial, installedRatio, installedWheel, projectFor, stationFor } from '../gameplay/campaign'
import type { CampaignMission, Snapshot } from '../persistence/snapshot'
import { missionOrder, newSnapshot } from '../persistence/snapshot'
import type { MissionId } from '../content/missions'
import { balanceStages } from '../content/mechanics'
import type { BalanceStage } from '../content/mechanics'
import { localProgress } from '../persistence/local'
import { Movement } from '../input/movement'
import type { Runtime } from '../physics/runtime'
import { STEP } from '../physics/runtime'
import { Lab } from '../ui/lab'
import { node } from '../ui/dom'
import { villageHud } from '../ui/village'
import { BenchScene } from '../world/bench'
import { Village } from '../world/village'

export async function play(runtime: Runtime, canvas: HTMLCanvasElement, ui: HTMLElement) {
  const root = node('div', 'game-ui')
  const warning = node('p', 'saved-warning')
  warning.setAttribute('role', 'status')
  warning.hidden = true
  ui.replaceChildren(root, warning)
  const storage = localProgress(key => stationFor(key).board, message => {
    warning.hidden = false
    warning.textContent = message
  })
  let snapshot: Snapshot = await storage.read()
  runtime.setQuality(snapshot.quality)
  let lab: Lab | undefined
  let hud: ReturnType<typeof villageHud> | undefined
  const bench = new BenchScene(runtime.scene, canvas, port => lab?.selectPort(port))
  const village = new Village(bench.art, canvas)
  const movement = new Movement(root, () => hud?.interact())

  function renderVillage() {
    hud = villageHud(snapshot, movement.clear, open, () => void reset(), () => {
      snapshot.quality = snapshot.quality === 'auto' ? 'low' : 'auto'
      runtime.setQuality(snapshot.quality)
      void storage.save(snapshot)
      renderVillage()
    })
    root.replaceChildren(hud.shell)
    hud.update(village.nearby())
  }

  function showVillage() {
    lab?.dispose()
    lab = undefined
    bench.setVisible(false)
    village.setVisible(true)
    movement.enabled = true
    movement.clear()
    renderVillage()
    canvas.focus({ preventScroll: true })
  }

  function open(id: MissionId, repeatStage?: BalanceStage) {
    const next = missionOrder[snapshot.completed.length]
    if (id === 'sandbox' ? Boolean(next) : id !== next && !snapshot.completed.includes(id)) return
    const replay = id !== 'sandbox' && snapshot.completed.includes(id)
    const stage = repeatStage ?? (replay ? 'calibrate' : snapshot.balanceStage)
    const key = projectFor(id, stage)
    const station = stationFor(key)
    lab?.dispose()
    village.setVisible(false)
    movement.enabled = false
    movement.clear()
    hud = undefined
    const nextBalance = id === 'balance' ? balanceStages[balanceStages.indexOf(stage) + 1] : undefined
    lab = new Lab(root, bench, station, snapshot.projects[key] ?? [], {
      leave: showVillage,
      save(blueprint) {
        snapshot.projects[key] = blueprint
        void storage.save(snapshot)
      },
      advanceLabel: nextBalance ? 'Continua la misura' : replay ? 'Torna al villaggio' : undefined,
      advance: id === 'sandbox' ? undefined : blueprint => {
        snapshot.projects[key] = blueprint
        if (nextBalance) {
          if (!snapshot.projects[nextBalance]) {
            snapshot.projects[nextBalance] = blueprint.filter(piece => piece.port === 'pivot')
          }
          if (!replay) snapshot.balanceStage = nextBalance
          void storage.save(snapshot)
          open('balance', nextBalance)
          return
        }
        if (!replay && next === id) {
          snapshot.completed.push(id)
          snapshot.installed[id] = blueprint
          village.install(id, snapshot.installed[id]!, installedWheel(snapshot), installedRatio(snapshot))
        }
        void storage.save(snapshot)
        showVillage()
      },
      startTrial: (blueprint, report) => campaignTrial(bench.art, key, blueprint, snapshot, report),
    })
  }

  async function reset() {
    if (!await storage.reset()) return
    snapshot = newSnapshot()
    warning.hidden = true
    runtime.setQuality(snapshot.quality)
    village.reset()
    showVillage()
  }

  for (const id of snapshot.completed as CampaignMission[]) village.install(id, snapshot.installed[id]!, installedWheel(snapshot), installedRatio(snapshot))
  showVillage()
  const step = runtime.scene.onAfterStepObservable.add(() => {
    if (!movement.enabled) return
    const axes = movement.axes()
    village.update(axes.x, axes.z, STEP)
    hud?.update(village.nearby())
  })
  runtime.run()
  const resize = () => bench.frameCamera()
  window.addEventListener('resize', resize)
  return () => {
    window.removeEventListener('resize', resize)
    runtime.scene.onAfterStepObservable.remove(step)
    movement.dispose()
    lab?.dispose()
    runtime.dispose()
  }
}
