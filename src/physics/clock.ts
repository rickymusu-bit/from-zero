export const STEP = 1 / 60
export const MAX_STEPS = 4

export class SimulationClock {
  constructor(readonly dt = STEP) {}
  ticks = 0
  private remainder = 0
  private playing = false

  get running() { return this.playing }
  set running(value: boolean) {
    this.playing = value
    this.remainder = 0
  }

  advance(elapsed: number, speed: number, tick: () => void) {
    if (!this.playing) return
    this.remainder += Math.min(Math.max(0, elapsed) * speed, MAX_STEPS * this.dt)
    while (this.remainder >= this.dt) {
      this.remainder -= this.dt
      this.step(tick)
    }
  }

  step(tick: () => void) {
    tick()
    this.ticks++
  }
}
