import { describe,it,expect } from 'vitest'
import { SoilGrid,soil } from '../../src/science/soil'

const sum=(values:Float64Array)=>values.reduce((a,b)=>a+b,0)
describe('Terra granulare',()=>{
  it('conserva massa fra suolo, carico, deposito e compattazione',()=>{
    const g=new SoilGrid(4),a=g.index(-1,0),b=g.index(1,0),start=sum(g.mass)
    expect(sum(g.area)).toBeCloseTo(16,10)
    const carried=g.dig(a,16000)
    expect(g.mass[a]).toBe(0)
    expect(g.height(a)).toBeCloseTo(-soil.depth)
    expect(g.deposit(b,carried,g.height(b))).toBe(0)
    g.deposit(b,carried)
    const height=g.height(b), q=g.bearing(b)
    g.compact(b,5)
    expect(g.height(b)).toBeLessThan(height)
    expect(g.bearing(b)).toBeGreaterThan(q)
    expect(sum(g.mass)).toBeCloseTo(start,8)
  })
  it('il cumulo frana con massa costante ed energia potenziale decrescente',()=>{
    const g=new SoilGrid(4),i=g.index(0,0)
    g.deposit(i,110)
    const mass=sum(g.mass),start=g.height(i)
    const energy=()=>g.mass.reduce((s,m,k)=>s+m*9.81*(g.base[k]+g.height(k))/2,0)
    const energyBefore=energy()
    for (let k=0;k<200;k++) g.relax(0.1)
    expect(g.height(i)).toBeLessThan(start*0.5)
    expect(energy()).toBeLessThan(energyBefore)
    console.info(JSON.stringify({moundBefore:start,moundAfter:g.height(i),massError:sum(g.mass)-mass,energyLoss:energyBefore-energy()}))
    expect(sum(g.mass)).toBeCloseTo(mass,8)
    for (const j of g.neighbors(i)) expect(Math.abs(g.height(i)-g.height(j))).toBeLessThanOrEqual(
      Math.hypot(g.x(i)-g.x(j),g.z(i)-g.z(j))*Math.tan(soil.repose)+0.00011)
  })
  it('verifica la luce della campata anche sul bordo condiviso di una rampa',()=>{
    const g=new SoilGrid(4), i=g.index(0,0)
    g.deposit(i,0.2*g.area[i]*soil.looseDensity)
    const span=(y:number,z:number)=>g.clearsSpan({x:-2.5,y,z},{x:2.5,y,z},0.005)
    expect(span(0.19,0)).toBe(false)
    expect(span(0.206,0)).toBe(true)
    expect(span(-1,3)).toBe(true)
  })
  it('a parità di forza un appoggio stretto cede prima e la compattazione aumenta la portanza',()=>{
    const g=new SoilGrid(4),a=g.index(0,0),b=g.index(1,0)
    expect(g.settle(a,8000/1,0.1)).toBe(0)
    expect(g.settle(a,8000/0.1,0.1)).toBeGreaterThan(0)
    g.compact(b,60)
    expect(g.settle(b,8000/0.1,0.1)).toBe(0)
  })
})
