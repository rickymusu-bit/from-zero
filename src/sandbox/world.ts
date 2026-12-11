import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import { SoilGrid } from '../science/soil'
import { EarthEditor } from './ground'
import type { EarthTool } from './ground'
import { GroundPressure } from '../terrain/pressure'
import { groundSurface, growthCeiling } from '../terrain/surface'
import { clearSpan } from '../physics/rope-path'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { solverStep } from '../physics/step'

import { atmosphere, overlaps, solidBody } from './solid-body'
import type { SolidBody } from './solid-body'
import { validatePart } from './project'
import { beamAxis, splitBeam, connect, contactDamage, surfaceError, toWorld } from './structure'
import type { Beam } from './structure'
import type { Project, Part, Link, Attachment } from './project'

export function terrainHeight(x: number) {
  return Math.max(0, Math.min(2, (x - 3) * .55))
}

export class SandboxWorld {
  readonly parts = new Map<string,SolidBody>()
  readonly beams=new Map<string,Beam>()
  readonly joints=new Map<string,ReturnType<typeof connect>>()
  readonly damage=new Map<string,()=>number>()
  private started=false
  links:Link[]=[]
  air = true
  readonly grid = new SoilGrid(24, terrainHeight)
  readonly earth=new EarthEditor(this.grid)
  private pressure?:GroundPressure
  private batch=0
  private batchSteps=0
  readonly ground
  private readonly lines
  private readonly coordinates:Vector3[][]=[]

  constructor(readonly scene: Scene, soil: Material, readonly finishes?: Record<Part['material'],Material>) {
    this.ground = groundSurface(scene, this.grid, soil)
    const lines = this.coordinates
    const point = (x: number, z: number) => new Vector3(x, this.grid.surface(x,z) + .008, z)
    for (let k = -12; k <= 12; k++) {
      const alongX = [], alongZ = []
      for (let n = -48; n <= 48; n++) {
        alongX.push(point(n/4, k))
        alongZ.push(point(k, n/4))
      }
      lines.push(alongX, alongZ)
    }
    this.lines = MeshBuilder.CreateLineSystem('Griglia metrica', { lines, updatable:true }, scene)
    this.lines.color = Color3.FromHexString('#65705b')
    this.lines.alpha = .45
    this.lines.isPickable = false
  }

  flushGround() {
    if(!this.grid.changed.size)return 0
    const count=this.ground.flush([...this.parts.values()])
    for(const line of this.coordinates) for(const p of line) p.y=this.grid.height(this.grid.index(p.x,p.z))+.008
    MeshBuilder.CreateLineSystem('Griglia metrica',{lines:this.coordinates,instance:this.lines},this.scene)
    return count
  }
  earthwork(tool:EarthTool,x:number,z:number,radius:number,depth:number) {
    if(this.started) throw Error('Ripristina la costruzione prima di modificare il terreno.')
    const kg=this.earth.edit(tool,x,z,radius,depth,[...this.parts.values()])
    this.flushGround()
    return kg
  }

  put(p:Part, check = true) {
    validatePart(p,[...this.parts.values()].map(s=>s.p))
    const previous = this.parts.get(p.id)?.p
    this.remove(p.id)
    const s = solidBody(this.scene,p)
    if (check && overlaps(this.scene,s)) {
      s.owner.dispose()
      if (previous) this.put(previous,false)
      throw Error('Il pezzo interseca il terreno o un altro solido.')
    }
    s.mesh.material = this.finishes?.[p.material] ?? null
    s.mesh.metadata = {part:p.id}
    this.parts.set(p.id,s)
    return s
  }
  remove(id:string) {
    this.parts.get(id)?.owner.dispose()
    this.parts.delete(id)
  }
  bind(a:Attachment) {
    const s=this.parts.get(a.part)
    return s?{solid:s,local:Vector3.FromArray(a.point)}:this.beams.get(a.part)?.bind(a)
  }
  private ropeClear=(a:Vector3,b:Vector3,r:number)=>{
    const dir=b.subtract(a).normalize().scale(r+.001)
    return clearSpan(this.scene.getPhysicsEngine() as PhysicsEngine,a.add(dir),b.subtract(dir),
      (p,q)=>this.grid.clearsSpan(p,q,r-.001))
  }
  validateLink(l:Link) {
    const a=this.parts.get(l.a.part),b=this.parts.get(l.b.part)
    if(!a||!b||a===b) throw Error('Scegli due pezzi diversi.')
    if(![l.a.point,l.b.point,l.axis].every(v=>v.length===3&&v.every(Number.isFinite))) throw Error('Servono coordinate finite.')
    if(surfaceError(a.p,l.a.point)>.004||surfaceError(b.p,l.b.point)>.004) throw Error('Gli attacchi devono appartenere alle superfici.')
    const distance=Vector3.Distance(toWorld(a,Vector3.FromArray(l.a.point)),toWorld(b,Vector3.FromArray(l.b.point)))
    if(l.kind==='rope') {
      if(!Number.isFinite(l.rest)||l.rest<Math.max(.025,distance-.001)||l.rest>60) throw Error('La lunghezza deve coprire la campata ed essere fra 0,025 e 60 m.')
      if(!this.ropeClear(toWorld(a,Vector3.FromArray(l.a.point)),toWorld(b,Vector3.FromArray(l.b.point)),l.diameter/2)) throw Error('Percorso della corda ostruito.')
      if(!Number.isFinite(l.diameter)||l.diameter<.004||l.diameter>.08) throw Error('Diametro della corda da 0,004 a 0,08 m.')
    } else {
      if(distance>.025) throw Error('Accosta i due attacchi entro 2,5 cm.')
      if(Math.hypot(...l.axis)<1e-6) throw Error('Indica un asse diverso da zero.')
    }
  }
  begin() {
    if(this.started)return
    this.started=true
    for(const s of [...this.parts.values()]) {
      const axis=beamAxis(s.p)
      if(axis===-1) {this.damage.set(s.p.id,contactDamage(s));continue}
      const beam=splitBeam(s,axis,p=>{
        const half=solidBody(this.scene,p)
        half.mesh.material=s.mesh.material
        half.mesh.metadata={part:p.id}
        this.parts.set(p.id,half)
        return half
      })
      this.beams.set(s.p.id,beam)
      this.remove(s.p.id)
    }
    if(this.grid.kind!=='rock') this.pressure=new GroundPressure(this.grid,this.ground.bodies,[...this.parts.values()])
    for(const l of this.links) this.joints.set(l.id,connect(l,this.bind(l.a)!,this.bind(l.b)!,this.ropeClear))
  }
  private release() {
    for(const j of this.joints.values()) j.dispose()
    for(const b of this.beams.values()) b.dispose()
    this.pressure=undefined;this.batch=0;this.batchSteps=0
    this.beams.clear();this.joints.clear();this.damage.clear();this.started=false
  }
  restore(project:Project) {
    this.release()
    this.links=project.links??[]
    for (const id of this.parts.keys()) this.remove(id)
    this.earth.restore(project.ground);this.flushGround()
    this.air=project.air
    for (const p of project.parts) this.put(p,false)
  }
  push(a:Attachment,force:Vector3,dt:number) {
    this.begin()
    const e=this.bind(a)
    if(e) e.solid.body.applyImpulse(force.scale(dt),toWorld(e.solid,e.local))
  }
  step(dt: number) {
    this.begin()
    for(const j of this.joints.values()) j.apply(dt)
    if (this.air) for (const s of this.parts.values()) atmosphere(s,dt)
    solverStep(this.scene, dt)
    for(const b of this.beams.values()) b.sample(dt)
    if(this.pressure) {
      this.pressure.sample()
      this.batch+=dt;this.batchSteps++
      if(this.batch>=.1-1e-9) {
        this.pressure.settle(this.batch,this.batchSteps)
        this.grid.relax(this.batch,growthCeiling(this.grid,[...this.parts.values()]))
        this.flushGround();this.batch=0;this.batchSteps=0
      }
    }
  }
  dispose() {
    this.release()
    for (const id of this.parts.keys()) this.remove(id)
    this.lines.dispose()
    this.ground.dispose()
  }
}
