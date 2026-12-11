import { soil } from '../science/soil'
import pole from './art/pole.png'
import twigs from './art/twigs.png'
import clay from './art/clay.png'
import reeds from './art/reeds.png'
import spade from './art/spade.png'
import rope from './art/rope.png'

export const catalog = {
  pole: {name:'Palo di legno', category:'Materiali', use:'Struttura', description:'Un tronco scortecciato per montanti e travi.', image:pole, stock:8, unit:'pali', kg:28, length:3, width:0.22},
  twigs: {name:'Rami flessibili', category:'Materiali', use:'Intreccio', description:'Un fascio di verghe per intrecciare le pareti.', image:twigs, stock:12, unit:'fasci', kg:6, length:1.55, width:0.32},
  clay: {name:'Argilla', category:'Materiali', use:'Rivestimento', description:'Una porzione di terra argillosa per rivestire gli intrecci.', image:clay, stock:16, unit:'porzioni', kg:15, length:0.65, width:0.58},
  reeds: {name:'Canne palustri', category:'Materiali', use:'Copertura', description:'Un fascio di canne per comporre la copertura.', image:reeds, stock:10, unit:'fasci', kg:8, length:1.9, width:0.38},
  spade: {name:'Pala di legno', category:'Strumenti', use:'Scavo', description:'Delimita uno scavo e regola la profondità.', image:spade},
  rope: {name:'Corda vegetale', category:'Strumenti', use:'Attacco', description:'Segna il punto in cui legare la corda a un palo.', image:rope},
} as const
export type Item = keyof typeof catalog
export type Material = Exclude<Item,'spade'|'rope'>
export type Point = {x:number; z:number}
export const depot={x:-3,z:0.15}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export function materialEstimate(id:Material,p:Point) {
  const people=Math.ceil(catalog[id].kg/soil.carry)
  return {people,seconds:12+distance(depot,p)/0.55}
}
export function excavation(a:Point,b:Point,depth:number) {
  const area=Math.abs((a.x-b.x)*(a.z-b.z)), volume=area*depth
  return {area,volume,people:1,seconds:volume*soil.initialDensity/soil.digRate}
}
export function river(z:number) { return 7.9+1.25*Math.sin(z*.26)+0.4*Math.cos(z*.44) }
export function height(x:number,z:number) {
  const bank=Math.abs(x-river(z))
  return .29+.045*Math.sin(x*.65+z*.37)+.15*Math.sin(z*.3)-x*.018
    -1.28*Math.exp(-(bank**2)/2.3)+.21*Math.sin(x*.17)*Math.cos(z*.4)
}
