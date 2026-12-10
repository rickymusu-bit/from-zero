import { validateBlueprint } from '../construction/blueprint'
import type { Board, Blueprint } from '../construction/blueprint'
import type { BalanceStage } from '../content/mechanics'
import { balanceStages } from '../content/mechanics'

export const missionOrder = ['balance', 'boulder', 'bridge', 'water', 'mill'] as const
export type CampaignMission = typeof missionOrder[number]
export type ProjectKey = Exclude<CampaignMission, 'balance'> | BalanceStage | 'sandbox'
export const projectKeys: readonly ProjectKey[] = [...balanceStages, 'boulder', 'bridge', 'water', 'mill', 'sandbox']

export interface Snapshot {
  version: 1
  balanceStage: BalanceStage
  completed: CampaignMission[]
  projects: Partial<Record<ProjectKey, Blueprint>>
  installed: Partial<Record<CampaignMission, Blueprint>>
  quality: 'auto' | 'low'
}

export function newSnapshot(): Snapshot {
  return { version: 1, balanceStage: 'calibrate', completed: [], projects: {}, installed: {}, quality: 'auto' }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateSnapshot(value: unknown, boardFor: (key: ProjectKey) => Board): value is Snapshot {
  if (!record(value) || value.version !== 1 || typeof value.balanceStage !== 'string' ||
      !balanceStages.includes(value.balanceStage as BalanceStage) ||
      (value.quality !== 'auto' && value.quality !== 'low') ||
      !Array.isArray(value.completed) || value.completed.length > missionOrder.length ||
      !value.completed.every((id, index) => id === missionOrder[index]) ||
      !record(value.projects) || !record(value.installed)) return false
  if (value.completed.length > 0 && value.balanceStage !== 'unknown-b') return false
  for (const [key, project] of Object.entries(value.projects)) {
    if (!projectKeys.includes(key as ProjectKey) || !validateBlueprint(project, boardFor(key as ProjectKey))) return false
  }
  if (Object.keys(value.installed).length !== value.completed.length) return false
  for (const id of value.completed as CampaignMission[]) {
    const key = id === 'balance' ? 'unknown-b' : id
    if (!validateBlueprint(value.installed[id], boardFor(key))) return false
  }
  return true
}
