import { expect, test } from 'vitest'
import { waterSettings, millSettings } from '../../src/content/energy'
import { powerBudget, reflectedLoad, rpm, sourceTorque, stepRotor, transmission } from '../../src/science/energy'

const wheel = { radius: 0.16, count: 8, blade: 1, depth: 0.25 }
const water = powerBudget(wheel, waterSettings)

test('conservazione di potenza nel rapporto ideale e rendimento 0,8', () => {
  expect(transmission(10, 4, 2, 1)).toEqual({ speed: 5, torque: 8, power: 40 })
  expect(transmission(10, 4, 2, 0.8)).toEqual({ speed: 5, torque: 6.4, power: 32 })
  expect(reflectedLoad(8, 2, 0.8)).toBeCloseTo(5)
})

test('potenza disponibile, limite a ogni omega, stallo e assenza di flusso', () => {
  expect(water.available).toBeCloseTo(196.2)
  expect(water.stall).toBeGreaterThan(0)
  expect(sourceTorque(water, 0)).toEqual(water.stall)
  expect(sourceTorque(water, water.free)).toBeCloseTo(0)
  for (let omega = 0; omega <= water.free * 1.1; omega += 0.015) {
    expect(sourceTorque(water, omega) * omega).toBeLessThanOrEqual(water.limit + 1e-8)
  }
  expect(sourceTorque(powerBudget(wheel, { ...waterSettings, flow: 0 }), 2)).toBe(0)
  expect(sourceTorque(powerBudget({ ...wheel, depth: 0 }, waterSettings), 2)).toBe(0)
  expect(stepRotor({ omega: 0, angle: 0 }, water, 25, 0.12, 0.02, 1 / 60).omega).toBe(0)
})

test('ogni ruota capace di 30 W ha almeno un rapporto utile alla macina', () => {
  const steady = (budget: typeof water, load: number) => budget.stall > load
    ? (budget.stall - load) / (budget.stall / budget.free + waterSettings.viscous) : 0
  let accepted = 0
  for (const radius of [0.16, 0.18]) for (const count of [4, 6, 8]) for (const blade of [0.81, 1]) for (const depth of [0, 0.125, 0.25]) {
    const budget = powerBudget({ radius, count, blade, depth }, waterSettings)
    if (steady(budget, waterSettings.load) * waterSettings.load < 30) continue
    accepted++
    expect([1, 2, 3, 6].some(ratio => {
      const speed = rpm(steady(budget, reflectedLoad(millSettings.load, ratio, millSettings.efficiency)) / ratio)
      return speed >= millSettings.minRpm && speed <= millSettings.maxRpm
    })).toBe(true)
  }
  expect(accepted).toBeGreaterThanOrEqual(2)
})

test('il bilancio approssimato di energia della ruota chiude sul passo di riferimento', () => {
  const dt = 1 / 60
  const { inertia, load, viscous } = waterSettings
  let state = { omega: 0, angle: 0 }
  let supplied = 0
  let sinks = 0
  for (let step = 0; step < 720; step++) {
    const next = stepRotor(state, water, load, inertia, viscous, dt)
    const travel = next.angle - state.angle
    supplied += sourceTorque(water, state.omega) * travel
    sinks += (load + viscous * state.omega) * travel
    state = next
  }
  const kinetic = 0.5 * inertia * state.omega ** 2
  expect(Math.abs(supplied - sinks - kinetic)).toBeLessThan(0.1)
})
