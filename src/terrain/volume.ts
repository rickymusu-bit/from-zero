import { Color3 } from '@babylonjs/core/Maths/math.color'
import { soil } from '../science/soil'
import type { SoilGrid } from '../science/soil'

// The editable layer ends at grid.base. Below it a permanent plinth closes
// the outside of the world. Shared tile edges inside the world stay open.
const palettes = {
  compact: ['#aa815d', '#754d33', '#4e3429'],
  sand: ['#efd18a', '#c39856', '#97703d'],
  rock: ['#8694a0', '#63707d', '#424c59'],
}
const shades = Object.fromEntries(Object.entries(palettes).map(([kind, colors]) =>
  [kind, colors.map(color => Color3.FromHexString(color))])) as Record<keyof typeof palettes, Color3[]>

export function terrainVolume(grid: SoilGrid, ids: number[], nx: number, nz: number,
  positions: number[], indices: number[], uvs: number[]) {
  const skins: {vertex: number; column: number; level: number}[] = []
  const colors: number[] = []
  const bottom = -1.15
  const add = (column: number, level: number) => {
    const vertex = positions.length / 3
    positions.push(positions[3*column], bottom, positions[3*column+2])
    uvs.push(uvs[2*column], uvs[2*column+1])
    skins.push({vertex, column, level})
    return vertex
  }
  function wall(edge: number[]) {
    const rows = edge.map(column => [add(column,0), add(column,1), add(column,2)])
    for (let k=1; k<rows.length; k++) for (let d=0; d<2; d++) {
      const a=rows[k-1], b=rows[k]
      indices.push(a[d],a[d+1],b[d], b[d],a[d+1],b[d+1])
    }
  }
  const last = ids.length-1
  const row = Array.from({length:nx},(_,i)=>i), col = Array.from({length:nz},(_,i)=>i*nx)
  if (ids[0]<grid.count) wall(row)
  if (ids[nx-1]%grid.count===grid.count-1) wall(col.map(i=>i+nx-1))
  if (ids[last]>=grid.mass.length-grid.count) wall(row.map(i=>last-i))
  if (ids[0]%grid.count===0) wall(col.slice().reverse())
  const [a,b,c,d]=[0,nx-1,last-nx+1,last].map(i=>add(i,2))
  indices.push(a,c,b,c,d,b)

  function update() {
    const [surface,subsoil,base] = shades[grid.kind]
    const paint = (index:number, from:Color3, to:Color3, t:number) => {
      const j=4*index
      colors[j]=from.r+(to.r-from.r)*t
      colors[j+1]=from.g+(to.g-from.g)*t
      colors[j+2]=from.b+(to.b-from.b)*t
      colors[j+3]=1
    }
    ids.forEach((id,i)=>{
      const depth=Math.max(0, Math.min(1,1-grid.volume[id]/(grid.area[id]*soil.depth)))
      paint(i,surface,subsoil,Math.sqrt(depth))
    })
    for (const {vertex,column,level} of skins) {
      const id=ids[column]
      positions[3*vertex+1]=level===0?grid.height(id):level===1?grid.base[id]:bottom
      paint(vertex,level===0?subsoil:base,base,level===2?.8:0)
    }
  }
  update()
  return {colors,update}
}
