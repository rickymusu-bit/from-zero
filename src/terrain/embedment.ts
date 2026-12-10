import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { RigidPiece } from '../world/rigid-piece'
import { soil, SoilGrid } from '../science/soil'

// Open-trench anchorage. The support and pull-out forces act through real bank contacts.
// Estimate the easier transverse exit at three sections; a tilted/free end can rotate out.
export function trenchSeat(grid: SoilGrid, piece: RigidPiece) {
  const g=piece.spec.geometry
  if (g.kind!=='wood') return
  const axis=Vector3.Up().applyRotationQuaternion(piece.mesh.rotationQuaternion!)
  if (Math.abs(axis.y)>0.5) return
  const normal=Vector3.Cross(axis,Vector3.Up()).normalize()
  const run=g.diameter/2+soil.spacing
  let depth=0,grade=0,capacity=0
  for (const fraction of [-1/3,0,1/3]) {
    const center=piece.mesh.position.add(axis.scale(g.length*fraction))
    const invert=center.y-g.diameter/2
    if (Math.abs(grid.surface(center.x,center.z)-invert)>0.04) continue
    const banks=[-1,1].map(side=>{
      const x=center.x+normal.x*run*side,z=center.z+normal.z*run*side
      const h=Math.max(0,grid.surface(x,z)-invert)
      return {h,bearing:grid.bearing(grid.index(x,z))}
    })
    const bank=banks[0].h<banks[1].h?banks[0]:banks[1]
    depth+=bank.h/3
    grade+=bank.h/run/3
    capacity+=bank.bearing*Math.min(bank.h,g.diameter)*g.length/3
  }
  return {depth, transverseLimit:Math.min(piece.mass*9.81*grade,capacity)}
}
