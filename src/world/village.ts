import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Point } from '../construction/blueprint'
import type { Blueprint } from '../construction/blueprint'
import type { CampaignMission } from '../persistence/snapshot'
import { waterSettings, millSettings } from '../content/energy'
import { powerBudget, reflectedLoad } from '../science/energy'
import type { WheelConfig } from '../science/energy'
import { wheelMesh } from './machines'
import { Art, vector } from './art'

interface Bound { x: number; z: number; width: number; depth: number }

const landscape = {
  ground: '#7d905e', east: '#849366', river: '#4d8c8a', foam: '#acd9be',
  stone: '#8a8a74', plaster: '#e6c499', frame: '#604936',
  leaf: ['#536d49', '#5f7c51', '#78915b', '#a8a76a'],
}
const bridgeZ = -2.4
const westBank = 4
const eastBank = 8
const yard: Point = [-2.7, 0, 0.6]
const spawn: Point = [-2.7, 0, 3.02]

export const landmarks = {
  workshop: 'Laboratorio',
  caretaker: 'Mara',
  bridge: 'Passerella',
} as const

export class Village {
  readonly root: TransformNode
  readonly camera: ArcRotateCamera
  readonly avatar: TransformNode
  private readonly obstacles: Bound[] = []
  private readonly installed: Partial<Record<CampaignMission, TransformNode>> = {}
  private readonly foam: Mesh[] = []
  private readonly limbs: TransformNode[] = []
  private dancer = 0
  private rotor?: TransformNode
  private stone?: Mesh
  private omega = 0
  private gearRatio = 1
  private t = 0
  private readonly workshop = vector(yard)
  private readonly caretaker = new Vector3(0.65, 0, 1.2)
  private readonly markers: Mesh[] = []

  constructor(private readonly art: Art, private readonly canvas: HTMLCanvasElement) {
    const { scene } = art
    this.root = new TransformNode('villaggio', scene)
    this.avatar = this.person('Ada', spawn, '#ede3a3', '#286159', true)
    this.avatar.rotation.y = Math.PI
    this.camera = new ArcRotateCamera('explore-camera', 1.23, 1.07, 7.4, this.avatar.position.add(new Vector3(0, 0.83, 0)), scene)
    this.camera.lowerBetaLimit = 0.64
    this.camera.upperBetaLimit = 1.36
    this.camera.lowerRadiusLimit = 4
    this.camera.upperRadiusLimit = 12
    this.camera.panningSensibility = 0
    this.camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
    this.camera.wheelDeltaPercentage = 0.02
    this.terrain()
    this.house(yard[0], yard[2] - 2.3, 3.35, 2.55, '#42665b', true)
    this.house(-7.3, -1.6, 2.7, 2.45, '#a66b4c')
    this.house(-6.3, 3.3, 2.25, 2.05, '#9b7351')
    this.house(11.9, bridgeZ - 1.5, 2.8, 2.35, '#7b7653')
    this.person('Mara', [this.caretaker.x, 0, this.caretaker.z], '#c77a59', '#5e4d44')
    this.person('Ilio', [-6.6, 0, 0.65], '#d4ae7f', '#71754e')
    this.marker('laboratorio', [yard[0], 2.9, yard[2] - 1.8], '#f2d18a')
    this.marker('fiume', [3.15, 0.78, bridgeZ], '#9dd2b2')
    this.decorate()
    this.root.setEnabled(false)
  }

  private box(name: string, dimensions: Point, at: Point, color: string, parent: TransformNode = this.root) {
    const item = this.art.box(name, dimensions, at, color)
    item.parent = parent
    return item
  }

  private terrain() {
    this.box('terra-ovest', [30, 0.38, 53], [westBank - 15, -0.22, 0], landscape.ground)
    this.box('terra-est', [31, 0.38, 53], [eastBank + 15.5, -0.22, 0], landscape.east)
    this.box('riva-ovest', [0.41, 0.28, 53], [westBank - 0.205, -0.23, 0], '#a6a080')
    this.box('riva-est', [0.41, 0.28, 53], [eastBank + 0.205, -0.23, 0], '#a29b7a')
    this.box('fiume', [eastBank - westBank, 0.1, 53], [6, -0.18, 0], landscape.river)
    for (let i = 0; i < 21; i++) {
      const strip = this.box('corrente', [0.024 + i % 3 * 0.013, 0.016, 0.65 + i % 6 * 0.29],
        [4.23 + i % 9 * 0.43, -0.117, -22 + i * 2.2], i % 4 === 0 ? landscape.foam : '#77b1a2')
      this.foam.push(strip)
    }
    const path = this.box('sentiero', [1.32, 0.016, 7.8], [yard[0], -0.021, 1.55], '#ae9f74')
    path.rotation.y = -0.05
    const toRiver = this.box('sentiero', [6.82, 0.017, 1.15], [0.64, -0.02, bridgeZ], '#b1a479')
    toRiver.rotation.y = -0.02
    this.box('sentiero', [4.8, 0.017, 1.15], [10.33, -0.02, bridgeZ], '#b1a479')
    for (const [x, z, width, height, color] of [
      [-20, 19, 17, 6, '#819776'], [-17, -19, 18, 7, '#789474'], [0, -25, 23, 8, '#749174'],
      [16, -24, 21, 8, '#66856f'], [25, 9, 20, 6, '#779279'], [13, 23, 17, 5, '#8b9b74'],
    ] as const) {
      const hill = MeshBuilder.CreateIcoSphere('collina', { radius: 1, subdivisions: 1 }, this.art.scene)
      hill.position.set(x, -0.35, z)
      hill.scaling.set(width / 2, height, width / 2)
      hill.parent = this.root
      this.art.paint(hill, color)
    }
  }

  private house(x: number, z: number, width: number, depth: number, roof: string, workshop = false) {
    const body = 1.6
    const roofPitch = 0.52
    const halfRun = width / 2 + 0.19
    const ridge = 1.72 + width / 2 * Math.tan(roofPitch) + 0.045
    const roofMiddle = ridge - halfRun / 2 * Math.tan(roofPitch)
    const roofSlab = halfRun / Math.cos(roofPitch)
    this.obstacles.push({ x, z, width: width + 0.15, depth: depth + 0.14 })
    this.box('fondazione', [width + 0.1, 0.24, depth + 0.1], [x, 0.10, z], landscape.stone)
    this.box('parete', [width, body, depth], [x, 0.92, z], workshop ? '#d6c6a0' : landscape.plaster)
    for (const side of [-1, 1]) {
      for (const edge of [-1, 1]) {
        this.box('montante', [0.12, body, 0.12], [x + side * (width / 2 - 0.04), 0.96, z + edge * depth / 2], landscape.frame)
      }
      const top = this.box('falda', [roofSlab, 0.11, depth + 0.42],
        [x + side * halfRun / 2, roofMiddle, z], roof)
      top.rotation.z = -side * roofPitch
      for (let index = 0; index < 5; index++) {
        const seam = this.box('listello', [roofSlab, 0.034, 0.026],
          [x + side * halfRun / 2, roofMiddle + 0.068, z + (index - 2) * depth / 4], workshop ? '#5d8072' : '#a88057')
        seam.rotation.z = top.rotation.z
      }
      this.box('cornice', [0.57, 0.53, 0.065], [x + side * width * 0.32, 1.06, z + depth / 2], landscape.frame)
      this.box('vetro', [0.42, 0.38, 0.069], [x + side * width * 0.32, 1.06, z + depth / 2 + 0.035], '#dcb979')
      this.box('infisso', [0.044, 0.39, 0.04], [x + side * width * 0.32, 1.06, z + depth / 2 + 0.072], landscape.frame)
    }
    const positions = [-width / 2, 1.68, -depth / 2, 0, ridge - 0.05, -depth / 2, width / 2, 1.68, -depth / 2,
      -width / 2, 1.68, depth / 2, 0, ridge - 0.05, depth / 2, width / 2, 1.68, depth / 2]
    const indices = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2]
    const normals: number[] = []
    VertexData.ComputeNormals(positions, indices, normals)
    const vertex = new VertexData()
    vertex.positions = positions
    vertex.indices = indices
    vertex.normals = normals
    const gable = new Mesh('timpano', this.art.scene)
    vertex.applyToMesh(gable)
    gable.position.set(x, 0, z)
    this.art.paint(gable, workshop ? '#bdac85' : '#c8a07b')
    gable.parent = this.root
    this.box('colmo', [0.13, 0.13, depth + 0.43], [x, ridge, z], roof)
    this.box('porta', [workshop ? 0.86 : 0.59, 1.18, 0.10], [x, 0.69, z + depth / 2 + 0.05], workshop ? '#375e53' : landscape.frame)
    this.box('gradino', [1.12, 0.10, 0.38], [x, 0.04, z + depth / 2 + 0.22], landscape.stone)
    if (workshop) {
      this.box('insegna', [1.23, 0.22, 0.10], [x, 1.51, z + depth / 2 + 0.09], landscape.frame)
      for (let i = 0; i < 5; i++) this.box('tacca-insegna', [0.035, i === 2 ? 0.14 : 0.08, 0.015],
        [x + (i - 2) * 0.12, 1.51, z + depth / 2 + 0.146], '#f0ce84')
    }
  }

  private person(name: string, at: Point, coat: string, pants: string, controlled = false) {
    const person = new TransformNode(name, this.art.scene)
    person.position.copyFrom(vector(at))
    person.parent = this.root
    this.box('torace', [0.39, 0.49, 0.26], [0, 0.82, 0], coat, person)
    this.box('cintura', [0.40, 0.068, 0.27], [0, 0.60, 0], '#584d3a', person)
    this.box('testa', [0.26, 0.29, 0.26], [0, 1.19, 0], '#c9916b', person)
    this.box('capelli', [0.28, 0.11, 0.28], [0, 1.32, -0.023], '#483d30', person)
    this.box('borsa', [0.28, 0.30, 0.17], [0, 0.83, -0.18], '#625140', person)
    for (const side of [-1, 1]) {
      const leg = new TransformNode('anca', this.art.scene)
      leg.parent = person
      leg.position.set(side * 0.101, 0.61, 0)
      this.box('gamba', [0.14, 0.48, 0.15], [0, -0.23, 0], pants, leg)
      this.box('stivale', [0.15, 0.15, 0.23], [0, -0.535, 0.041], '#4d4438', leg)
      this.box('braccio', [0.103, 0.37, 0.16], [side * 0.25, 0.85, 0], coat, person)
      if (controlled) this.limbs.push(leg)
    }
    return person
  }

  private marker(name: string, at: Point, color: string) {
    const marker = this.box(name, [0.22, 0.22, 0.22], at, color)
    marker.rotation.z = Math.PI / 4
    this.markers.push(marker)
  }

  private decorate() {
    const treePositions = [
      [-10, -5], [-8.7, -7.2], [-6.2, -6.3], [-3.6, -7.9], [0.2, -7], [2.4, -5.9],
      [-9.9, 1.4], [-10.8, 4], [-7.8, 6.3], [-4.6, 7.9], [-0.5, 8.15], [2.7, 5.65],
      [10, 1.9], [11.1, 4.5], [14.2, 1.2], [15.8, -3.4], [13.7, -6.4], [9.5, -7.3],
    ] as const
    treePositions.forEach(([x, z], index) => {
      const height = 1.65 + index % 4 * 0.34
      const trunk = MeshBuilder.CreateCylinder('tronco', { diameterTop: 0.13, diameterBottom: 0.23, height, tessellation: 6 }, this.art.scene)
      trunk.position.set(x, height / 2, z)
      trunk.parent = this.root
      this.art.paint(trunk, '#766449')
      for (let level = 0; level < 2; level++) {
        const leaf = MeshBuilder.CreateIcoSphere('chioma', { radius: 1, subdivisions: 1 }, this.art.scene)
        leaf.position.set(x + (level - 0.5) * 0.42, height + level * 0.55, z - (index % 2 - 0.5) * level * 0.55)
        leaf.scaling.set(1.09 - level * 0.24, 0.88 - level * 0.08, 0.92)
        this.art.paint(leaf, landscape.leaf[(index + level) % landscape.leaf.length])
        leaf.parent = this.root
      }
    })
    for (let index = 0; index < 26; index++) {
      const x = index < 13 ? 3.65 - index % 3 * 0.25 : 8.31 + index % 4 * 0.24
      const z = (index % 13 - 6) * 1.12
      if (Math.abs(z - bridgeZ) < 0.75) continue
      const reed = this.box('giunco', [0.052, 0.29 + index % 3 * 0.17, 0.055], [x, 0.16, z], '#a9a469')
      reed.rotation.z = index % 2 ? 0.22 : -0.19
    }
    for (const [x, z] of [[-5.8, -3.8], [-1.4, -4.5], [1.8, 3.9], [-4.6, 2.5], [9.1, -3.8]] as const) {
      this.box('cassa', [0.63, 0.48, 0.55], [x, 0.22, z], '#9e7851')
      this.box('rinforzo', [0.07, 0.5, 0.56], [x - 0.22, 0.22, z], '#6b573c')
      this.box('rinforzo', [0.07, 0.5, 0.56], [x + 0.22, 0.22, z], '#6b573c')
    }
    for (let index = 0; index < 7; index++) {
      const x = -6.4 + index * 0.57
      this.box('rovina', [0.57, 0.73 + index % 3 * 0.20, 0.47], [x, 0.42, -4.8], '#8f9481').rotation.y = index * 0.041
    }
  }

  setVisible(visible: boolean) {
    this.root.setEnabled(visible)
    if (visible) {
      const { scene } = this.art
      scene.activeCamera = this.camera
      scene.clearColor = new Color4(0.75, 0.81, 0.70, 1)
      scene.fogMode = Scene.FOGMODE_EXP2
      scene.fogDensity = 0.032
      scene.fogColor = Color3.FromHexString('#bbcbb6')
      this.camera.attachControl(this.canvas, true)
    } else {
      this.camera.detachControl()
    }
  }

  reset() {
    this.avatar.position.copyFrom(vector(spawn))
    this.camera.target.copyFrom(this.avatar.position.add(new Vector3(0, 0.83, 0)))
    for (const key of Object.keys(this.installed) as CampaignMission[]) {
      this.installed[key]?.dispose()
      delete this.installed[key]
    }
    this.rotor = undefined
    this.stone = undefined
    this.omega = 0
  }

  private walkable(x: number, z: number, radius = 0.28) {
    if (x < -11 || x > 15 || z < -8.2 || z > 8.2) return false
    if (x + radius > westBank && x - radius < eastBank &&
        (!this.installed.bridge || Math.abs(z - bridgeZ) > 0.48)) return false
    return !this.obstacles.some(bound => Math.abs(x - bound.x) < bound.width / 2 + radius &&
      Math.abs(z - bound.z) < bound.depth / 2 + radius)
  }

  update(x: number, forward: number, dt: number) {
    if (!this.root.isEnabled()) return
    this.t += dt
    this.foam.forEach((streak, index) => { streak.position.z = -23 + (index * 2.2 + this.t * 0.75) % 46 })
    this.markers.forEach((marker, index) => {
      marker.rotation.y += dt * 0.9
      marker.position.y = (index === 0 ? 2.9 : 0.78) + Math.sin(this.t * 2.6 + index) * 0.08
    })
    if (this.rotor) this.rotor.rotation.z -= this.omega * dt
    if (this.stone) this.stone.rotation.y -= this.omega * dt / this.gearRatio
    const position = this.avatar.position
    if (x || forward) {
      const { alpha } = this.camera
      const magnitude = Math.hypot(x, forward)
      const dx = (-Math.cos(alpha) * forward - Math.sin(alpha) * x) / magnitude
      const dz = (-Math.sin(alpha) * forward + Math.cos(alpha) * x) / magnitude
      const step = dt * 3.1
      this.avatar.rotation.y = Math.atan2(dx, dz)
      if (this.walkable(position.x + dx * step, position.z)) position.x += dx * step
      if (this.walkable(position.x, position.z + dz * step)) position.z += dz * step
      this.dancer += dt * 13
    }
    this.limbs.forEach((leg, index) => { leg.rotation.x = x || forward ? Math.sin(this.dancer + index * Math.PI) * 0.45 : 0 })
    this.camera.target.set(position.x, 0.87, position.z)
  }

  nearby() {
    if (Vector3.Distance(this.avatar.position, this.workshop) < 3.1) return 'workshop'
    if (Vector3.Distance(this.avatar.position, this.caretaker) < 1.6) return 'caretaker'
    if (Math.abs(this.avatar.position.x - 3.42) < 1 && Math.abs(this.avatar.position.z - bridgeZ) < 1.3) return 'bridge'
    return null
  }

  install(id: CampaignMission, design: Blueprint, config?: WheelConfig | null, ratio?: number) {
    if (this.installed[id]) return
    const model = new TransformNode(id, this.art.scene)
    model.parent = this.root
    this.installed[id] = model
    const box = (name: string, size: Point, at: Point, color: string) => this.box(name, size, at, color, model)
    if (id === 'balance') {
      box('banco-bilancia', [1.48, 0.64, 0.73], [-0.47, 0.31, -1.45], '#a38256')
      box('fulcro', [0.12, 0.33, 0.18], [-0.47, 0.81, -1.45], '#697d75')
      box('bilancia', [1.4, 0.08, 0.18], [-0.47, 0.94, -1.45], '#d39d65')
      for (const x of [-0.97, 0.03]) box('massa', [0.18, 0.17, 0.18], [x, 1.06, -1.45], '#d8b15f')
    } else if (id === 'boulder') {
      box('masso-consegnato', [0.71, 0.59, 0.75], [1.8, 0.29, -0.9], '#8d9482')
      box('carrello', [1.05, 0.2, 0.69], [1.9, 0.27, 0.04], '#a37b52')
      for (const x of [1.58, 2.22]) for (const z of [-0.35, 0.43]) {
        this.art.piece('ruota', 'disc', [0.29, 0.29, 0.11], [x, 0.15, z], '#5d5140').parent = model
      }
    } else if (id === 'bridge') {
      if (design.some(piece => piece.port === 'pier' && piece.attached)) {
        box('pilastro-ponte', [0.55, 0.42, 0.91], [6, -0.22, bridgeZ], '#929383')
      }
      for (let i = 0; i < 16; i++) box('assi-ponte', [0.26, 0.14, 1.35], [3.98 + i * 0.268, 0.02, bridgeZ], i % 2 ? '#b18b5c' : '#d1a26d')
      for (const offset of [-0.65, 0.65]) {
        box('parapetto', [4.35, 0.075, 0.085], [6, 0.55, bridgeZ + offset], '#876b49')
        for (const x of [3.96, 5.15, 6.82, 8.04]) box('montante-ponte', [0.11, 0.56, 0.10], [x, 0.29, bridgeZ + offset], '#685640')
      }
    } else if (id === 'water' && config) {
      this.rotor = wheelMesh(this.art, config, [4.44, 0.55, -4.88], 3.75)
      this.rotor.parent = model
      box('asse-idraulico', [0.17, 0.17, 1.22], [4.44, 0.55, -4.88], '#6b7460')
      box('sponda-cuscinetto', [0.40, 0.62, 0.45], [4.44, 0.22, -5.5], '#898f79')
      const budget = powerBudget(config, waterSettings)
      this.omega = budget.stall > waterSettings.load ? (budget.stall - waterSettings.load) / (budget.stall / budget.free + waterSettings.viscous) : 0
    } else if (id === 'mill' && config && ratio) {
      box('basamento-mulino', [1.5, 0.50, 1.36], [3.13, 0.26, -5.05], '#a2865e')
      this.stone = this.art.piece('macina', 'disc', [0.97, 0.97, 0.18], [3.13, 0.65, -5.05], '#8a9282')
      this.stone.rotation.x = Math.PI / 2
      this.stone.parent = model
      box('macina-tramoggia', [0.31, 0.46, 0.31], [3.13, 0.93, -5.05], '#987c4f')
      box('trasmissione', [1.25, 0.13, 0.15], [3.87, 0.56, -5.04], '#687666')
      this.gearRatio = ratio
      const load = reflectedLoad(millSettings.load, ratio, millSettings.efficiency)
      const budget = powerBudget(config, waterSettings)
      this.omega = budget.stall > load ? (budget.stall - load) / (budget.stall / budget.free + waterSettings.viscous) : 0
    }
  }
}
