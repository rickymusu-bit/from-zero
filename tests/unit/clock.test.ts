import { expect, test } from 'vitest'
import { SimulationClock, STEP } from '../../src/physics/clock'

test('pausa, passo singolo e recupero limitato eseguono un tick per passo', () => {
  const clock = new SimulationClock()
  let calls = 0
  const tick = () => { calls++ }
  clock.advance(10, 1, tick)
  expect(calls).toBe(0)
  clock.step(tick)
  clock.running = true
  clock.advance(STEP / 2, 1, tick)
  clock.advance(STEP / 4, 2, tick)
  clock.advance(10, 1, tick)
  expect(calls).toBe(6)
  expect(clock.ticks).toBe(calls)
})
