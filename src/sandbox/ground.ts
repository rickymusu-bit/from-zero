import { SoilGrid,soil } from '../science/soil'
import type { GroundKind } from '../science/soil'
import { growthCeiling } from '../terrain/surface'
import type { Mobile } from '../terrain/surface'
import type { GroundState } from './project'
export type EarthTool='dig'|'fill'|'level'
export class EarthEditor {
  stock=0
  constructor(readonly grid:SoilGrid) {}
  snapshot():GroundState {
    const g=this.grid,columns:GroundState['columns']=[]
    for(let i=0;i<g.mass.length;i++){
      const v=g.area[i]*soil.depth
      if(g.volume[i]!==v||g.mass[i]!==v*soil.initialDensity) columns.push([i,g.mass[i],g.volume[i]])
    }
    return {kind:g.kind,stock:this.stock,columns}
  }
  restore(state?:GroundState) {
    const g=this.grid,kind=state?.kind??'compact',changedKind=kind!==g.kind
    g.kind=kind;this.stock=state?.stock??0
    const saved=new Map(state?.columns.map(([i,m,v])=>[i,[m,v]]))
    for(let i=0;i<g.mass.length;i++){
      const v=g.area[i]*soil.depth
      const [mass,volume]=saved.get(i)??[v*soil.initialDensity,v]
      if(changedKind||mass!==g.mass[i]||volume!==g.volume[i]) g.restoreColumn(i,mass,volume)
    }
  }
  preset(kind:GroundKind) {
    if(kind===this.grid.kind)return
    this.grid.kind=kind
    for(let i=0;i<this.grid.mass.length;i++) this.grid.restoreColumn(i,this.grid.mass[i],this.grid.volume[i])
  }
  edit(tool:EarthTool,x:number,z:number,radius:number,depth:number,mobiles:Mobile[]) {
    const g=this.grid
    if(g.kind==='rock') throw Error('La roccia è rigida e non scavabile.')
    if(![x,z,radius,depth].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>g.size/2||
      radius<.25||radius>3||depth<=0||depth>.9) throw Error('Centro nel terreno, raggio 0,25–3 m e profondità maggiore di 0 fino a 0,9 m.')
    const ceiling=growthCeiling(g,mobiles),ids:number[]=[]
    for(let i=0;i<g.mass.length;i++) if(Math.hypot(g.x(i)-x,g.z(i)-z)<=radius)ids.push(i)
    let moved=0
    if(tool==='level') {
      const byHeight=ids.sort((a,b)=>g.height(a)-g.height(b))
      const target=ids.reduce((sum,i)=>sum+g.height(i)*g.area[i],0)/ids.reduce((sum,i)=>sum+g.area[i],0)
      let lo=0,hi=ids.length-1
      const initial=new Map(ids.map(i=>[i,g.height(i)]))
      while(lo<hi) {
        const a=byHeight[lo],b=byHeight[hi]
        const room=(Math.min(target,ceiling(a),initial.get(a)!+depth)-g.height(a))*g.area[a]
        const supply=Math.min(g.volume[b],(g.height(b)-Math.max(target,initial.get(b)!-depth))*g.area[b])
        if(room<1e-9) {lo++;continue}
        if(supply<1e-9) {hi--;continue}
        moved+=g.transfer(b,a,Math.min(room,supply),ceiling(a))
      }
    } else for(const i of ids) {
      if(tool==='dig') {
        const kg=g.dig(i,depth*g.area[i]*g.density(i))
        this.stock+=kg;moved+=kg
      } else {
        const kg=g.deposit(i,Math.min(this.stock,depth*g.area[i]*soil.looseDensity),ceiling(i))
        this.stock-=kg;moved+=kg
      }
    }
    if(!moved) throw Error(tool==='fill'?'Riporto impossibile: deposito vuoto o spazio occupato.':'Nessuna terra trasferibile nella zona.')
    return moved
  }
}
