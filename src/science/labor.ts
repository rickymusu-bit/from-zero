// Illustrative mechanical envelope for one worker. SI units.
export const labor = { peak: 270, sustained: 180, watts: 120, reserve: 4800, recovery: 45,
  staticCost: 45, reach: 1.15, friction: 0.5, haulSpeed: 0.30 } as const

export class Effort {
  reserve: number = labor.reserve
  work = 0
  activeSeconds = 0
  force = 0
  power = 0
  private energy = 0
  private seconds = 0
  get fatigue() { return 1-this.reserve/labor.reserve }
  get factor() { return Math.min(1, this.reserve/(0.85*labor.reserve)) }
  get capacity() {
    const burst = Math.max(0,1-this.activeSeconds/2)
    return this.factor*(labor.sustained+(labor.peak-labor.sustained)*burst)
  }
  begin(dt: number) { this.seconds=dt; this.force=0; this.energy=0; this.power=0 }
  get availableWork() { return Math.max(0,Math.min(labor.watts*this.factor*this.seconds,this.reserve)-this.energy) }
  charge(force: number, work: number) { this.force+=Math.abs(force); this.energy+=Math.max(0,work) }
  finish(active: boolean) {
    this.work+=this.energy
    this.power=this.energy/this.seconds
    if (active) {
      this.activeSeconds+=this.seconds
      this.reserve=Math.max(0,this.reserve-this.energy-labor.staticCost*Math.min(1,this.force/labor.peak)*this.seconds)
    } else {
      this.activeSeconds=Math.max(0,this.activeSeconds-this.seconds*0.5)
      this.reserve=Math.min(labor.reserve,this.reserve+labor.recovery*this.seconds)
    }
  }
}

// Work of an impulse J applied to the relative coordinate is Jv + J²w/2.
export function affordableImpulse(request: number, velocity: number, inverseMass: number, joules: number) {
  if (joules<=0 || request<=0) return 0
  const speed=Math.max(0,velocity)
  const root=Math.sqrt(speed*speed+2*inverseMass*joules)
  return Math.min(request,2*joules/Math.max(1e-12,speed+root))
}
