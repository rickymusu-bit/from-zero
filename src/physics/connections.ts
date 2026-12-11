import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import type { Scene } from '@babylonjs/core/scene'
import { BallAndSocketConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { materials } from '../science/materials'
import { axialRigidity, CordStock, knottedCapacity, tension } from '../science/cordage'
import type { Strand } from '../science/cordage'
import { pieceIdentity } from '../world/rigid-piece'
import { applicationPoint } from './push'
import type { ContactSelection } from './push'
import { clearSpan, onSurface, ropeEyes, ropeKinematics, validPath } from './rope-path'
import type { SpanClearance } from './rope-path'
import { readReaction } from './reaction'

type Kind = 'rope' | 'lashing'
export interface Link {
  id: number
  kind: Kind
  nodes: ContactSelection[]
  strand: Strand
  rest: number
  capacity: number
  tension: number
  energy: number
  length: number
  line: LinesMesh
  joint?: BallAndSocketConstraint
}

function lashingPivot(nodes: ContactSelection[]) {
  const [a,b] = nodes
  const ga = a.piece.spec.geometry, gb = b.piece.spec.geometry
  if (nodes.length !== 2 || ga.kind !== 'wood' || gb.kind !== 'wood') throw Error('Scegli due pali per la legatura.')
  const p = applicationPoint(a), q = applicationPoint(b)
  if (Vector3.Distance(p,q) <= 0.025) return Vector3.Center(p,q)
  // Assist around the circumference only. The player chooses each axial station.
  const atStation = (n: ContactSelection) => Vector3.TransformCoordinates(new Vector3(0,n.local.y,0), n.piece.mesh.computeWorldMatrix(true))
  const ca = atStation(a), cb = atStation(b), axis = cb.subtract(ca).normalize()
  const ra = Vector3.Up().applyRotationQuaternion(a.piece.mesh.rotationQuaternion!)
  const rb = Vector3.Up().applyRotationQuaternion(b.piece.mesh.rotationQuaternion!)
  if (Math.abs(Vector3.Dot(axis,ra)) > 0.15 || Math.abs(Vector3.Dot(axis,rb)) > 0.15 ||
      Math.abs(Vector3.Distance(ca,cb) - (ga.diameter+gb.diameter)/2) > 0.025) {
    throw Error('Le sezioni scelte devono toccarsi (tolleranza 2,5 cm).')
  }
  return Vector3.Center(ca.add(axis.scale(ga.diameter/2)), cb.subtract(axis.scale(gb.diameter/2)))
}

export class Connections {
  readonly stock: CordStock
  readonly loads = new Map<ContactSelection['piece'],number>()
  readonly links = new Map<number, Link>()
  private nextId = 1
  constructor(private readonly scene: Scene, private readonly solver: PhysicsEngine, length: number, private readonly terrain?: SpanClearance) {
    this.stock = new CordStock(length)
  }

  attach(kind: Kind, points: readonly ContactSelection[], slack: number) {
    if (points.length < 2 || points.length > 8 || this.links.size >= 24) throw Error('Servono 2–8 punti e al massimo 24 collegamenti.')
    if (!Number.isFinite(slack) || slack < 0) throw Error('Il lasco deve essere positivo o nullo.')
    const nodes = points.map(n => ({ piece: n.piece, local: n.local.clone() }))
    for (let i=0; i<nodes.length; i++) {
      if (!onSurface(nodes[i])) throw Error('Il punto deve appartenere alla superficie esposta.')
      const p = nodes[i].piece
      if (i && pieceIdentity(nodes[i-1].piece).id === pieceIdentity(p).id) throw Error('Punti consecutivi sullo stesso oggetto.')
      if (p.body.getLinearVelocity().length() > 0.08 || p.body.getAngularVelocity().length() > 0.1) throw Error('Attendi che i pezzi siano fermi.')
    }
    const eyes = ropeEyes(nodes)
    const pivot = kind === 'lashing' ? lashingPivot(nodes) : undefined
    if (!pivot && !validPath(eyes,this.solver,this.terrain)) throw Error('Il percorso entra in un corpo o nel suolo.')
    const span = ropeKinematics(nodes,eyes).length
    const wrap = nodes.reduce((sum,n) => {
      const g = n.piece.spec.geometry
      return sum + (g.kind === 'wood' ? Math.PI*g.diameter : 2*(g.height+g.width))
    },0)
    const rest = span + slack
    const cut = (pivot ? 2*wrap : rest + wrap) + nodes.length*materials.rope.endAllowance
    const strand = this.stock.cut(cut)
    if (!strand) throw Error('Serve uno spezzone continuo più lungo.')
    let line: LinesMesh | undefined
    let joint: BallAndSocketConstraint | undefined
    try {
      if (pivot) {
        const [a,b] = nodes.map(n => Vector3.TransformCoordinates(pivot, Matrix.Invert(n.piece.mesh.computeWorldMatrix(true))))
        joint = new BallAndSocketConstraint(a,b,Vector3.Up(),Vector3.Up(),this.scene)
        nodes[0].piece.body.addConstraint(nodes[1].piece.body,joint)
        joint.isCollisionsEnabled = true
      }
      line = MeshBuilder.CreateLines('Corda '+this.nextId, { points: Array.from({length: pivot ? 66 : 2*nodes.length-1}, () => Vector3.Zero()), updatable: true },this.scene)
      line.isPickable = false
      line.alwaysSelectAsActiveMesh = true
      const link: Link = { id: this.nextId++, nodes, kind, strand, rest, joint, line, tension: 0, energy: 0, length: span,
        capacity: knottedCapacity * (strand.splices.length ? materials.rope.spliceEfficiency : 1) * (pivot ? 2 : 1) }
      this.draw(link)
      this.links.set(link.id,link)
      return link
    } catch (error) {
      line?.dispose()
      joint?.dispose()
      this.stock.recover(strand,false)
      throw error
    }
  }

  release(id: number, broken = false, cutAt?: number) {
    const link = this.links.get(id)
    if (!link) return
    link.joint?.dispose()
    link.line.dispose()
    this.stock.recover(link.strand,broken,cutAt)
    this.links.delete(id)
  }

  // A soil rebuild can obstruct a span even while its endpoints are stationary.
  updateGround(report: (message: string) => void) {
    for (const link of this.links.values()) {
      if (link.joint) continue
      if (validPath(ropeEyes(link.nodes),this.solver,this.terrain)) this.draw(link)
      else this.obstructed(link,report)
    }
  }

  private obstructed(link: Link,report: (message: string) => void) {
    this.release(link.id)
    report(`Corda ${link.id} rilasciata: percorso ostruito.`)
  }

  beforeStep(dt: number, report: (message: string) => void) {
    this.loads.clear()
    for (const link of this.links.values()) {
      if (link.joint) continue
      const eyes = ropeEyes(link.nodes)
      if (!validPath(eyes,this.solver,this.terrain)) {
        this.obstructed(link,report)
        continue
      }
      const k = ropeKinematics(link.nodes,eyes)
      link.tension = tension(k.length,link.rest,k.rate,k.inverseMass,dt)
      link.energy = 0.5 * axialRigidity/link.rest * Math.max(0,k.length-link.rest)**2
      if (link.tension > link.capacity) {
        this.release(link.id,true)
        report(`Corda ${link.id} rotta a ${Math.round(link.tension)} N.`)
        continue
      }
      const slipped = link.nodes.some(({piece},i) => {
        const g = piece.spec.geometry
        const localAxis = g.kind === 'wood' ? Vector3.Up() : Vector3.Right()
        const axis = localAxis.applyRotationQuaternion(piece.mesh.rotationQuaternion!)
        const force = k.gradients[i].scale(link.tension)
        const slipLimit = 2*Math.PI*materials[g.kind].friction*materials.rope.wrapPreload
        return force.length() > link.capacity || Math.abs(Vector3.Dot(force,axis)) > slipLimit
      })
      if (slipped) {
        this.release(link.id)
        report(`Fasciatura della corda ${link.id} scivolata.`)
        continue
      }
      if (link.tension > 0) link.nodes.forEach(({ piece }, i) => {
        this.loads.set(piece,(this.loads.get(piece) ?? 0) + k.gradients[i].length()*link.tension)
        piece.body.applyImpulse(k.gradients[i].scale(-link.tension*dt),eyes[i].point)
      })
    }
  }

  afterStep(dt: number, report: (message: string) => void) {
    for (const link of this.links.values()) {
      if (!link.joint && !validPath(ropeEyes(link.nodes),this.solver,this.terrain)) {
        this.obstructed(link,report)
        continue
      }
      if (link.joint) {
        link.tension = readReaction(this.scene,link.joint,dt).force.length()
        for (const { piece } of link.nodes) this.loads.set(piece,(this.loads.get(piece) ?? 0)+link.tension)
        if (link.tension > link.capacity) {
          this.release(link.id,true)
          report(`Legatura ${link.id} ceduta a ${Math.round(link.tension)} N.`)
          continue
        }
      }
      this.draw(link)
    }
  }

  private draw(link: Link) {
    if (link.joint) {
      const turns = link.nodes.flatMap(({piece,local}) => {
        const g = piece.spec.geometry
        if (g.kind !== 'wood') throw Error('Legatura priva di palo.')
        const r = (g.diameter + materials.rope.diameter)/2
        const world = piece.mesh.computeWorldMatrix(true)
        return Array.from({length:33}, (_,i) => {
          const angle = 4*Math.PI*i/32
          const y = Math.max(-g.length/2, Math.min(g.length/2, local.y+(i/32-0.5)*0.036))
          return Vector3.TransformCoordinates(new Vector3(r*Math.cos(angle),y,r*Math.sin(angle)),world)
        })
      })
      MeshBuilder.CreateLines(link.line.name,{points:turns,instance:link.line},this.scene)
      link.line.color = Color3.FromHexString('#68442a')
      return
    }
    const eyes = ropeEyes(link.nodes)
    const length = eyes.slice(1).reduce((sum,b,i) => sum + Vector3.Distance(eyes[i].point,b.point),0)
    link.length = length
    link.energy = 0.5*axialRigidity/link.rest*Math.max(0,length-link.rest)**2
    const sagFactor = Math.sqrt(Math.max(0,(link.rest/Math.max(0.001,length))**2-1))/2
    const points = [eyes[0].point]
    for (let i=1; i<eyes.length; i++) {
      const a = eyes[i-1].point, b = eyes[i].point
      const middle = Vector3.Center(a,b)
      const span = b.subtract(a)
      const axis = span.normalizeToNew()
      const down = Vector3.Down().subtract(axis.scale(-axis.y)).normalize()
      const sag = middle.add(down.scale(sagFactor*span.length()))
      let bend = middle
      if (sagFactor > 0) {
        const side = Vector3.Cross(axis,Vector3.Up()).normalize().scale(sagFactor*span.length())
        const options = [sag,middle.add(side),middle.subtract(side)]
        bend = options.find(p => clearSpan(this.solver,a,p,this.terrain) && clearSpan(this.solver,p,b,this.terrain)) ?? middle
      }
      points.push(bend,b)
    }
    MeshBuilder.CreateLines(link.line.name,{points,instance: link.line},this.scene)
    link.line.color = Color3.FromHexString(link.tension > 0.7*link.capacity ? '#e26436' : link.tension > 1 ? '#f6bf55' : '#72502a')
  }
  dispose() { for (const id of this.links.keys()) this.release(id) }
}
