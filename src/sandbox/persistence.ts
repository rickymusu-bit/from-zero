import { groundProfiles, SoilGrid, soil } from '../science/soil'
import type { Project } from './project'
import { validatePart } from './project'
import { beamAxis,surfaceError } from './structure'
export const projectKey='from-zero.sandbox.project.v1'
export function capacity(parts:Project['parts']) {
  if(parts.reduce((n,p)=>n+(beamAxis(p)===-1?1:2),0)>60) throw Error('Limite della scena: 60 corpi dinamici, comprese le sezioni interne.')
}
export function decodeProject(json:string):Project {
  if(json.length>3_000_000) throw Error('Progetto troppo grande.')
  const p:Project=JSON.parse(json)
  const check=(ok:unknown)=>{if(!ok) throw Error('Dati del progetto non validi.')}
  check(p?.version===1&&typeof p.air==='boolean'&&Array.isArray(p.parts)&&p.parts.length<=60)
  check(p.hz===undefined||p.hz===60||p.hz===120)
  const ids=new Set<string>()
  const id=(s:string)=>{check(typeof s==='string'&&/^[\w~-]{1,100}$/.test(s)&&!ids.has(s));ids.add(s)}
  for(const s of p.parts) {
    id(s.id);check(s.fragment===undefined||s.fragment===true)
    validatePart(s,p.parts)
  }
  capacity(p.parts)
  check(p.links===undefined||Array.isArray(p.links)&&p.links.length<=120)
  for(const l of p.links??[]) {
    id(l.id);check(['rigid','hinge','rope'].includes(l.kind)&&l.a.part!==l.b.part)
    for(const a of [l.a,l.b]) {
      const s=p.parts.find(s=>s.id===a.part)
      check(s&&a.point?.length===3&&a.point.every(Number.isFinite)&&surfaceError(s,a.point)<.0041)
    }
    check(l.axis?.length===3&&l.axis.every(Number.isFinite)&&Math.hypot(...l.axis)>1e-8)
    check(Number.isFinite(l.rest)&&l.rest>=0&&l.rest<=65&&Number.isFinite(l.diameter)&&l.diameter>=.004&&l.diameter<=.08)
    if(l.kind==='rope')check(l.rest>=.025&&l.rest<=60)
  }
  if(p.ground) {
    const g=p.ground,base=new SoilGrid(24)
    check(Object.hasOwn(groundProfiles,g.kind)&&Number.isFinite(g.stock)&&g.stock>=0&&Array.isArray(g.columns)&&g.columns.length<=base.mass.length)
    const indices=new Set<number>()
    let difference=g.stock
    for(const row of g.columns){
      check(Array.isArray(row)&&row.length===3)
      const [i,m,v]=row
      check(Number.isInteger(i)&&i>=0&&i<base.mass.length&&!indices.has(i))
      indices.add(i)
      check(Number.isFinite(m)&&Number.isFinite(v)&&v>=0&&m>=0&&m>=v*soil.looseDensity-1e-7&&m<=v*soil.denseDensity+1e-7)
      difference+=m-base.mass[i]
    }
    check(Math.abs(difference)<1e-5)
  }
  return p
}
export class EditHistory {
  private states:string[]
  private index=0
  constructor(p:Project){this.states=[JSON.stringify(p)]}
  get canUndo(){return this.index>0}
  get canRedo(){return this.index+1<this.states.length}
  record(p:Project) {
    const state=JSON.stringify(p)
    if(state===this.states[this.index])return
    this.states.splice(this.index+1,Infinity,state)
    if(this.states.length>33)this.states.shift()
    this.index=this.states.length-1
  }
  move(delta:-1|1):Project {
    this.index=Math.max(0,Math.min(this.states.length-1,this.index+delta))
    return JSON.parse(this.states[this.index])
  }
}
