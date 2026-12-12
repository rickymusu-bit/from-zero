import { BUILD_RADIUS } from './ideal-ground'
import { massProperties, shapes, solids } from '../science/solids'
import type { Shape, Solid, Triple } from '../science/solids'

export interface Part {
  id:string
  fragment?:boolean
  shape:Shape
  material:Solid
  size:Triple
  position:Triple
  angles:Triple // Euler degrees in Babylon's Y-X-Z convention
}
export interface Attachment {part:string;point:Triple}
export interface Link {
  id:string
  kind:'rigid'|'hinge'|'rope'
  a:Attachment
  b:Attachment
  axis:Triple // direction in the local frame of A
  rest:number
  diameter:number
}
export interface GroundState {
  kind:import('../science/soil').GroundKind
  stock:number
  columns:[number,number,number][] // index, mass (kg), apparent volume (m³)
}
export interface Project {
  hz?:60|120
  ground?:GroundState
  version:1
  air:boolean
  links?:Link[]
  parts:Part[]
}
export const blankProject = ():Project => ({version:1,air:true,parts:[],links:[]})
export const properties = (p:Part) => massProperties(p.shape,p.size,solids[p.material].density)
export function validatePart(p:Part,others:Part[]) {
  if (!Object.hasOwn(shapes,p.shape) || !Object.hasOwn(solids,p.material)) throw Error('Forma o materiale sconosciuto.')
  if (![p.position,p.angles,p.size].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))) throw Error('Inserisci tre coordinate finite.')
  if (p.size.some(n=>n<.04||n>6)) throw Error('Ogni dimensione deve essere fra 0,04 e 6 m.')
  if (p.shape!=='box' && (p.size[0]!==p.size[2] || (p.shape==='sphere' && p.size[0]!==p.size[1]))) throw Error('Diametri incompatibili con la forma.')
  if (p.shape==='disc' && p.size[1]>p.size[0]) throw Error('Per il disco lo spessore deve essere al massimo pari al diametro.')
  if (Math.abs(p.position[0])>BUILD_RADIUS||Math.abs(p.position[2])>BUILD_RADIUS||p.position[1]<-1||p.position[1]>60) throw Error('Centro fuori dall’area di costruzione di 512 × 512 m o dalla quota da −1 a 60 m.')
  const masses = [properties(p).mass,...others.filter(o=>o.id!==p.id).map(o=>properties(o).mass)]
  if (Math.max(...masses)/Math.min(...masses)>100) throw Error('Il rapporto fra le masse supera il campo provato di 100 a 1.')
}
