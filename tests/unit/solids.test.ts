import { expect,test } from 'vitest'
import { massProperties,projectedArea,solids } from '../../src/science/solids'
import type { Shape, Triple } from '../../src/science/solids'
import { Stopwatch } from '../../src/sandbox/measures'

test('proprietà analitiche di quattro forme per tre densità',()=>{
  const cases:[Shape,Triple,number,Triple][]=[
    ['box',[1,2,3],6,[13/12,10/12,5/12]],
    ['cylinder',[2,3,2],3*Math.PI,[1, .5,1]],
    ['disc',[2,.2,2],.2*Math.PI,[3.04/12,.5,3.04/12]],
    ['sphere',[2,2,2],4*Math.PI/3,[.4,.4,.4]],
  ]
  for(const mat of Object.values(solids)) for(const [shape,size,volume,specific] of cases) {
    const p=massProperties(shape,size,mat.density)
    expect(p.volume/volume).toBeCloseTo(1,10)
    expect(p.mass/(volume*mat.density)).toBeCloseTo(1,10)
    specific.forEach((v,i)=>expect(p.inertia[i]/(v*p.mass)).toBeCloseTo(1,10))
  }
  expect(projectedArea('box',[1,2,3],{x:1,y:0,z:0})).toBe(6)
  expect(projectedArea('disc',[2,.2,2],{x:0,y:1,z:0})).toBe(Math.PI)
  expect(projectedArea('disc',[2,.2,2],{x:0,y:0,z:1})).toBe(.4)
})
test.each([60,120])('cronometro al passo di 1/%i',hz=>{
  const watch=new Stopwatch()
  watch.running=true
  for(let i=0;i<hz;i++) watch.tick(1/hz)
  expect(watch.time).toBeCloseTo(1,12)
  watch.running=false;watch.tick(1/hz)
  expect(watch.time).toBeCloseTo(1,12)
  watch.running=true;watch.tick(1/hz)
  expect(watch.time).toBeCloseTo(1+1/hz,12)
  watch.reset();expect(watch.time).toBe(0)
})
