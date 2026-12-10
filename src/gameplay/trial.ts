import type { Scene } from '@babylonjs/core/scene'
import { TrialObjects } from '../physics/objects'
import { STEP } from '../physics/runtime'

export interface Measurement {
  label: string
  value: number
  unit: string
  digits: number
}

export interface TrialFrame {
  time: number
  readings: readonly Measurement[]
  message: string
  verdict?: 'passed' | 'failed'
  prompt?: 'estimate' | 'calibrated'
  nextObject?: boolean
}

export interface Trial {
  control?(control: string, value: number): void
  dispose(): void
}

export interface TrialLogic {
  before?(dt: number): void
  after(dt: number, time: number): Omit<TrialFrame, 'time'>
  control?(control: string, value: number): void
}

export type TrialReport = (frame: TrialFrame) => void

export function measure(label: string, value: number, unit: string, digits = 2): Measurement {
  return { label, value, unit, digits }
}

export function startTrial(
  scene: Scene, objects: TrialObjects, logic: TrialLogic, report: TrialReport, clean?: () => void,
): Trial {
  let steps = 0
  let settled = false
  let paused = false
  let disposed = false
  const before = scene.onBeforePhysicsObservable.add(() => {
    if (!settled && !paused) logic.before?.(STEP)
  })
  const after = scene.onAfterPhysicsObservable.add(() => {
    if (settled || paused) return
    steps++
    const time = steps * STEP
    const frame = logic.after(STEP, time)
    settled = Boolean(frame.verdict)
    paused = Boolean(frame.prompt)
    if (settled || paused) scene.physicsEnabled = false
    if (settled || paused || steps % 8 === 1) report({ ...frame, time })
  })
  scene.physicsEnabled = true
  return {
    control(control, value) {
      if (settled || disposed) return
      logic.control?.(control, value)
      if (paused && control === 'resume') {
        paused = false
        scene.physicsEnabled = true
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      scene.physicsEnabled = false
      scene.onBeforePhysicsObservable.remove(before)
      scene.onAfterPhysicsObservable.remove(after)
      objects.dispose()
      clean?.()
    },
  }
}
