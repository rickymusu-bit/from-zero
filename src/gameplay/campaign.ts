import { installed } from '../construction/blueprint'
import type { Blueprint } from '../construction/blueprint'
import { millStation, waterStation } from '../content/energy'
import { balanceStation, boulderStation } from '../content/mechanics'
import type { BalanceStage } from '../content/mechanics'
import { sandboxStation } from '../content/missions'
import type { MissionId } from '../content/missions'
import { bridgeStation } from '../content/structures'
import type { ProjectKey, Snapshot } from '../persistence/snapshot'
import { sandboxTrial } from '../physics/sandbox'
import type { Art } from '../world/art'
import { balanceTrial } from './balance'
import { boulderTrial } from './boulder'
import { bridgeTrial } from './bridge'
import { energyTrial, wheelConfig } from './energy'
import type { TrialReport } from './trial'

const stations = {
  boulder: boulderStation, bridge: bridgeStation, water: waterStation, mill: millStation, sandbox: sandboxStation,
}

export const missionNames = {
  balance: 'Bilancia', boulder: 'Carrello di sollevamento', bridge: 'Passerella', water: 'Ruota idraulica', mill: 'Mulino',
}

export function projectFor(id: MissionId, stage: BalanceStage): ProjectKey {
  return id === 'balance' ? stage : id
}

export function stationFor(project: ProjectKey) {
  return project in stations ? stations[project as keyof typeof stations] : balanceStation(project as BalanceStage)
}

export function installedWheel(snapshot: Snapshot) {
  return snapshot.installed.water ? wheelConfig(snapshot.installed.water, waterStation.board) : null
}

export function installedRatio(snapshot: Snapshot) {
  return snapshot.installed.mill && installed(snapshot.installed.mill, millStation.board, 'gear')?.data?.ratio
}

export function campaignTrial(art: Art, project: ProjectKey, blueprint: Blueprint, snapshot: Snapshot, report: TrialReport) {
  const { board, id } = stationFor(project)
  switch (id) {
    case 'balance': return balanceTrial(art, board, blueprint, project as BalanceStage, report)
    case 'boulder': return boulderTrial(art, board, blueprint, report)
    case 'bridge': return bridgeTrial(art, board, blueprint, report)
    case 'water': return energyTrial(art, board, blueprint, report)
    case 'mill': return energyTrial(art, board, blueprint, report, installedWheel(snapshot))
    case 'sandbox': return sandboxTrial(art, board, blueprint, report)
  }
}
