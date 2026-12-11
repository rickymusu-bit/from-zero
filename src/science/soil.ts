// Dry granular soil. SI units. Each vertex owns its lumped share of incident triangles.
export const soil = {
  spacing: 0.25, depth: 0.9, looseDensity: 1450, denseDensity: 1850,
  initialDensity: 1600, repose: 32 * Math.PI / 180, looseBearing: 16_000,
  denseBearing: 100_000, compactRate: 0.12, slideRate: 0.28,
  batch: 0.1, carry: 18, digRate: 3, depositRate: 4, reach: 1.15,
} as const

export const groundProfiles = {
  compact:{looseBearing:soil.looseBearing,denseBearing:soil.denseBearing,repose:soil.repose,slideRate:soil.slideRate,friction:.60},
  sand:{looseBearing:3500,denseBearing:32000,repose:27*Math.PI/180,slideRate:.50,friction:.40},
  rock:{looseBearing:Infinity,denseBearing:Infinity,repose:Math.PI/2,slideRate:0,friction:.38},
}
export type GroundKind = keyof typeof groundProfiles
export class SoilGrid {
  kind:GroundKind='compact'
  get profile() {return groundProfiles[this.kind]}
  restoreColumn(i:number,mass:number,volume:number) {
    this.mass[i]=mass;this.volume[i]=volume;this.mark(i)
  }
  readonly count: number
  readonly area: Float64Array
  readonly mass: Float64Array
  readonly volume: Float64Array
  readonly base: Float64Array
  readonly changed = new Set<number>()
  private unstable = new Set<number>()

  constructor(readonly size: number, surface: (x: number,z: number) => number = () => 0) {
    this.count = Math.round(size / soil.spacing) + 1
    const n = this.count
    this.area = new Float64Array(n*n)
    this.mass = new Float64Array(n*n)
    this.volume = new Float64Array(n*n)
    this.base = new Float64Array(n*n)
    for (let z=0; z<n-1; z++) for (let x=0; x<n-1; x++) {
      const i = x+z*n, sixth = soil.spacing**2/6
      for (const v of [i,i+1,i+n,i+n,i+1,i+n+1]) this.area[v] += sixth
    }
    for (let i=0; i<n*n; i++) {
      this.base[i] = surface(this.x(i),this.z(i))-soil.depth
      this.volume[i] = this.area[i]*soil.depth
      this.mass[i] = this.volume[i]*soil.initialDensity
      this.unstable.add(i)
    }
  }
  x(i: number) { return (i%this.count)*soil.spacing-this.size/2 }
  z(i: number) { return Math.floor(i/this.count)*soil.spacing-this.size/2 }
  index(x: number,z: number) {
    const grid = (v: number) => Math.min(this.count-1,Math.max(0,Math.round((v+this.size/2)/soil.spacing)))
    return grid(x)+this.count*grid(z)
  }
  height(i: number) { return this.base[i]+this.volume[i]/this.area[i] }
  surface(x: number,z: number) {
    const grid = (v: number) => Math.max(0, Math.min(this.count-1,(v+this.size/2)/soil.spacing))
    const gx=grid(x), gz=grid(z)
    const ix=Math.min(Math.floor(gx),this.count-2), iz=Math.min(Math.floor(gz),this.count-2)
    const i=ix+iz*this.count, u=gx-ix, v=gz-iz, n=this.count
    return u+v<=1 ? this.height(i)*(1-u-v)+this.height(i+1)*u+this.height(i+n)*v :
      this.height(i+n+1)*(u+v-1)+this.height(i+1)*(1-v)+this.height(i+n)*(1-u)
  }
  clearsSpan(a: {x:number;y:number;z:number}, b: {x:number;y:number;z:number}, clearance: number) {
    // Limit the segment to the domain. Both line and surface are affine inside
    // each triangle, so the worst clearance is attained on an edge or endpoint.
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,half=this.size/2
    let lo=0,hi=1
    for (const [start,delta] of [[a.x,dx],[a.z,dz]]) {
      if (Math.abs(delta)<1e-12) {
        if (Math.abs(start)>half) return true
      } else {
        const first=(-half-start)/delta, last=(half-start)/delta
        lo=Math.max(lo,Math.min(first,last))
        hi=Math.min(hi,Math.max(first,last))
      }
    }
    if (hi<lo) return true
    const above=(t:number)=>a.y+t*dy>=this.surface(a.x+t*dx,a.z+t*dz)+clearance
    if (!above(lo) || !above(hi)) return false
    for (const [origin,delta] of [[a.x+half,dx],[a.z+half,dz],[a.x+a.z+this.size,dx+dz]]) {
      if (Math.abs(delta)<1e-12) continue
      const u=origin+lo*delta, v=origin+hi*delta
      for (let k=Math.ceil(Math.min(u,v)/soil.spacing);k<=Math.floor(Math.max(u,v)/soil.spacing);k++) {
        if (!above((k*soil.spacing-origin)/delta)) return false
      }
    }
    return true
  }
  density(i: number) { return this.volume[i]>1e-12 ? this.mass[i]/this.volume[i] : soil.looseDensity }
  bearing(i: number) {
    const compact = (this.density(i)-soil.looseDensity)/(soil.denseDensity-soil.looseDensity)
    if(this.kind==='rock') return Infinity
    return this.profile.looseBearing + (this.profile.denseBearing-this.profile.looseBearing)*Math.max(0,Math.min(1,compact))
  }
  private mark(i: number) { this.changed.add(i); this.unstable.add(i) }
  dig(i: number, kg: number) {
    const take = Math.min(this.mass[i],kg)
    if (!(take>0)) return 0
    this.volume[i] *= 1-take/this.mass[i]
    this.mass[i] -= take
    this.mark(i)
    return take
  }
  deposit(i: number, kg: number, ceiling = Infinity) {
    const room = (ceiling-this.height(i))*this.area[i]*soil.looseDensity
    const put = Math.min(room,kg)
    if (!(put>0)) return 0
    this.mass[i] += put
    this.volume[i] += put/soil.looseDensity
    this.mark(i)
    return put
  }
  compact(i: number, dt: number, rate = soil.compactRate as number) {
    const excess = this.volume[i]-this.mass[i]/soil.denseDensity
    if (excess < 1e-6*this.area[i] || rate<=0) return 0
    const lost = excess * -Math.expm1(-rate*dt)
    this.volume[i] -= lost
    this.mark(i)
    return lost/this.area[i]
  }
  settle(i: number, pressure: number, dt: number) {
    const overload = pressure/this.bearing(i)-1
    return overload>0 ? this.compact(i,dt,Math.min(2,overload)*0.45) : 0
  }
  neighbors(i: number) {
    const out: number[] = [], n=this.count
    for (let z=-1; z<=1; z++) for (let x=-1; x<=1; x++) {
      const col=i%n+x, row=Math.floor(i/n)+z
      if ((x || z) && col>=0 && col<n && row>=0 && row<n) out.push(row*n+col)
    }
    return out
  }
  transfer(from: number,to: number, volume: number, ceiling = Infinity) {
    const move = Math.min(volume,this.volume[from],(ceiling-this.height(to))*this.area[to])
    if (move<=1e-10 || from===to) return 0
    const kg = this.density(from)*move
    this.volume[from]-=move
    this.mass[from]=Math.max(0,this.mass[from]-kg)
    this.volume[to]+=move
    this.mass[to]+=kg
    this.mark(from)
    this.mark(to)
    return kg
  }
  relax(dt: number, ceiling: (i: number)=>number = () => Infinity) {
    const pending = this.unstable
    this.unstable = new Set()
    if(this.kind==='rock') return
    const slope = Math.tan(this.profile.repose)
    for (const i of pending) for (const j of this.neighbors(i)) {
      if (j<i && pending.has(j)) continue
      const diff = this.height(i)-this.height(j)
      const excess = Math.abs(diff)-slope*Math.hypot(this.x(i)-this.x(j),this.z(i)-this.z(j))
      if (excess<0.0001) continue
      const from=diff>0?i:j, to=from===i?j:i
      const volume = Math.min(excess/(1/this.area[i]+1/this.area[j]),this.profile.slideRate*dt*Math.min(this.area[i],this.area[j]))
      // Mixing in a column changes its centre of mass. Bound gravitational work
      // before a spontaneous slide, also when the two bulk densities differ.
      const move=Math.min(volume,this.volume[from],Math.max(0,ceiling(to)-this.height(to))*this.area[to])
      const kg=move*this.density(from)
      const energyDeltaOverG=kg*(this.base[to]-this.base[from]+(this.volume[to]/this.area[to]-this.volume[from]/this.area[from])/2)
        +move/2*((this.mass[to]+kg)/this.area[to]-(this.mass[from]-kg)/this.area[from])
      if (energyDeltaOverG>1e-10) continue
      if (!this.transfer(from,to,move) && this.mass[from]>0) this.unstable.add(i)
    }
  }
}
