import { createRuntime } from '../../src/physics/runtime'
import { createYard } from '../../src/world/yard'
import { appearance } from '../../src/world/appearance'
import { STEP } from '../../src/physics/clock'
import { growthCeiling } from '../../src/terrain/surface'

const runtime=await createRuntime(document.querySelector('canvas')!)
const yard=createYard(runtime.scene,appearance(runtime.scene))
const {grid,works}=yard
const events:string[]=[]
function run(seconds:number) {
  for (let j=0;j<Math.round(seconds/STEP);j++) yard.step(STEP,m=>events.push(m))
}
function total() { return grid.mass.reduce((s,n)=>s+n,0)+works.loads.reduce((s,n)=>s+n,0) }
const initial=total(), src=grid.index(0.75,1.75), dst=grid.index(2.75,1.5)
const worker=yard.crew[3]
try {
  works.assign('dig',3,grid.x(src),grid.z(src))
  run(2)
  const load=works.loads[3], dig=grid.height(src), mass=worker.body.getMassProperties().mass
  const before=worker.mesh.position.clone(), totalCarrying=total()
  works.assign('carry',3,2,1.5)
  run(5)
  const distance=worker.mesh.position.subtract(before).length()
  const z=worker.mesh.position.z,x=worker.mesh.position.x
  works.assign('deposit',3,grid.x(dst),grid.z(dst))
  run(2)
  const deposited=grid.height(dst), unloaded=works.loads[3]
  works.assign('compact',3,grid.x(dst),grid.z(dst))
  run(1)
  const compacted=grid.height(dst)
  works.assign('level',3,grid.x(dst),grid.z(dst))
  run(1)
  const leveled=grid.height(dst)
  works.assign('dig',3,11,11)
  run(0.2)
  const outside=!works.planned(3)
  const atStone=grid.index(-1.25,-0.5)
  const ceiling=growthCeiling(grid,[...yard.pieces,...yard.crew])
  const blocked=grid.deposit(atStone,10,ceiling(atStone))
  document.querySelector('output')!.textContent=JSON.stringify({load,dig,mass,distance,x,z,deposited,unloaded,compacted,leveled,outside,
    balance:Math.max(Math.abs(total()-initial),Math.abs(totalCarrying-initial)),blocked,terminal:yard.terminal,events})
} finally {yard.dispose();runtime.dispose()}
