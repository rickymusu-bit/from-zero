import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody'
import { PhysicsShapeMesh } from '@babylonjs/core/Physics/v2/physicsShape'
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import { soil, SoilGrid } from '../science/soil'

import { terrainVolume } from './volume'

export interface Mobile { mesh: Mesh; body: PhysicsBody }
const divisions = 24

export function groundSurface(scene: Scene, grid: SoilGrid, material?: Material, solidGround = false) {
  const tiles: (Mobile & { ids: number[]; positions: number[]; indices: number[]; volume?: ReturnType<typeof terrainVolume>; normals: number[]; shape: () => PhysicsShapeMesh })[] = []
  const owners: number[][] = Array.from({length:grid.mass.length},()=>[])
  const native = (scene.getPhysicsEngine()!.getPhysicsPlugin() as HavokPlugin)._hknp
  for (let iz=0; iz<grid.count-1; iz+=divisions) for (let ix=0; ix<grid.count-1; ix+=divisions) {
    const mesh = new Mesh('Suolo',scene)
    mesh.position.set(grid.x(ix),0,grid.z(iz*grid.count))
    const indices: number[]=[], positions: number[]=[], uvs: number[]=[], ids: number[]=[]
    const nx=Math.min(divisions+1,grid.count-ix), nz=Math.min(divisions+1,grid.count-iz)
    for (let z=0; z<nz; z++) for (let x=0; x<nx; x++) {
      const i=ix+x+(iz+z)*grid.count, j=x+z*nx
      ids.push(i)
      owners[i].push(tiles.length)
      positions.push(x*soil.spacing,grid.height(i),z*soil.spacing)
      uvs.push(grid.x(i)/grid.size,grid.z(i)/grid.size)
      if (x<nx-1 && z<nz-1) indices.push(j,j+1,j+nx,j+nx,j+1,j+nx+1)
    }
    const volume=solidGround?terrainVolume(grid,ids,nx,nz,positions,indices,uvs):undefined
    const data = new VertexData()
    if(volume)data.colors=volume.colors
    const normals: number[] = []
    VertexData.ComputeNormals(positions,indices,normals)
    Object.assign(data,{positions,indices,normals,uvs})
    data.applyToMesh(mesh,true)
    mesh.material=material ?? null
    mesh.receiveShadows=true
    const body = new PhysicsBody(mesh,PhysicsMotionType.STATIC,false,scene)
    const shape = () => {
      const s = new PhysicsShapeMesh(mesh,scene)
      s.material={friction:grid.profile.friction,restitution:0}
      return s
    }
    body.shape=shape()
    tiles.push({mesh,body,ids,positions,indices,normals,shape,volume})
  }
  const bodies = new Set(tiles.map(t=>t.body))
  function flush(mobiles: readonly Mobile[]) {
    if (!grid.changed.size) return 0
    const dirty = new Set<number>()
    for (const i of grid.changed) for (const tile of owners[i]) dirty.add(tile)
    for (const tile of dirty) {
      const t=tiles[tile]
      t.ids.forEach((v,j)=>{t.positions[j*3+1]=grid.height(v)})
      t.volume?.update()
      if(t.volume)t.mesh.updateVerticesData(VertexBuffer.ColorKind,t.volume.colors)
      VertexData.ComputeNormals(t.positions,t.indices,t.normals)
      t.mesh.updateVerticesData(VertexBuffer.PositionKind,t.positions,true)
      t.mesh.updateVerticesData(VertexBuffer.NormalKind,t.normals)
      const old=t.body.shape!
      t.body.shape=t.shape()
      old.dispose()
    }
    // A changed shared vertex affects triangles in every adjacent tile.
    for (const mobile of mobiles) {
      const box = mobile.mesh.getBoundingInfo().boundingBox
      if ([...dirty].some(id=>{
        const tile=tiles[id].mesh.getBoundingInfo().boundingBox
        return box.minimumWorld.x<=tile.maximumWorld.x && box.maximumWorld.x>=tile.minimumWorld.x &&
          box.minimumWorld.z<=tile.maximumWorld.z && box.maximumWorld.z>=tile.minimumWorld.z
      })) native.HP_Body_SetActivationState(mobile.body._pluginData.hpBodyId,native.ActivationState.ACTIVE)
    }
    grid.changed.clear()
    return dirty.size
  }
  function dispose() {
    for (const {mesh,body} of tiles) {
      const shape=body.shape!
      body.dispose()
      shape.dispose()
      mesh.dispose()
    }
  }
  return { tiles,bodies,flush,dispose }
}

export function growthCeiling(grid: SoilGrid, mobiles: readonly Mobile[]) {
  // A vertex controls the adjacent triangles as well. Protect their entire footprint.
  const boxes = mobiles.map(m=>{m.mesh.computeWorldMatrix(true); return m.mesh.getBoundingInfo().boundingBox})
  return (i: number) => {
    const x=grid.x(i),z=grid.z(i)
    let top=Infinity
    for (const b of boxes) {
      if (x+soil.spacing>=b.minimumWorld.x && x-soil.spacing<=b.maximumWorld.x &&
          z+soil.spacing>=b.minimumWorld.z && z-soil.spacing<=b.maximumWorld.z)
        top=Math.min(top,b.minimumWorld.y-0.002)
    }
    return top
  }
}

export const groundPoint = (grid: SoilGrid,x: number,z: number) => new Vector3(x,grid.surface(x,z),z)
