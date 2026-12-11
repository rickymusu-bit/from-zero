import { materials } from './materials'

export const solids = {
  wood: { ...materials.wood, label:'Legno' },
  stone: { ...materials.stone, density:2600, modulus:50e9, label:'Pietra' },
  iron: { density:7850, friction:.5, modulus:210e9, tension:235e6, compression:235e6,
    bending:235e6, shear:235e6/Math.sqrt(3), label:'Ferro' },
}
export const shapes = {box:'Parallelepipedo', cylinder:'Cilindro', sphere:'Sfera', disc:'Disco'}
export type Solid = keyof typeof solids
export type Shape = keyof typeof shapes
export type Triple = [number, number, number]

export function massProperties(shape: Shape, [x,y,z]: Triple, density: number) {
  const r = x/2
  let volume: number, specific: Triple
  if (shape === 'box') {
    volume = x*y*z
    specific = [(y*y+z*z)/12,(x*x+z*z)/12,(x*x+y*y)/12]
  } else if (shape === 'sphere') {
    volume = 4*Math.PI*r**3/3
    specific = [2*r*r/5,2*r*r/5,2*r*r/5]
  } else {
    volume = Math.PI*r*r*y
    const cross = (3*r*r+y*y)/12
    specific = [cross,r*r/2,cross]
  }
  const mass = density*volume
  return {volume,mass,inertia:specific.map(i=>i*mass) as Triple}
}

// Orthogonal silhouette normal to a unit direction expressed in the body's frame.
export function projectedArea(shape: Shape,[x,y,z]: Triple,n: {x:number;y:number;z:number}) {
  if (shape==='box') return Math.abs(n.x)*y*z+Math.abs(n.y)*x*z+Math.abs(n.z)*x*y
  const cap = Math.PI*x*x/4
  if (shape==='sphere') return cap
  return cap*Math.abs(n.y)+x*y*Math.hypot(n.x,n.z)
}
