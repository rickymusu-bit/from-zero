import type { Board, PartSpec, Port } from '../construction/blueprint'
import type { Station } from './missions'
import { axle, colors } from './catalog'

export const waterSettings = {
  density: 1000, flow: 0.025, head: 0.8, viscous: 0.02, inertia: 0.12,
  load: 3.6, minPower: 30, stableSeconds: 10, testSeconds: 17,
}

export const millSettings = {
  load: 8, minRpm: 30, maxRpm: 60, efficiency: 0.8, stableSeconds: 10, testSeconds: 17,
}

const axlePart: PartSpec = { ...axle, id: 'mounted-axle', name: 'Asse su cuscinetti', stock: 1 }

const waterBoard: Board = {
  parts: [
    axlePart,
    ...[0.16, 0.18].map(radius => ({
      id: `wheel-${radius}`, name: `Ruota · raggio ${Math.round(radius * 100)} cm`, kind: 'runner', shape: 'disc' as const,
      dimensions: [radius * 2, radius * 2, 0.16] as const, stock: 1, color: colors.wood, data: { radius },
    })),
    ...[4, 6, 8].flatMap(count => (['flat', 'cup'] as const).map(type => ({
      id: `blades-${count}-${type}`, kind: 'blades',
      name: `${count} pale ${type === 'flat' ? 'piatte' : 'concave'}`, shape: 'box' as const,
      dimensions: [0.29, 0.12, 0.22] as const, stock: 1, color: colors.oak,
      data: { count, blade: type === 'flat' ? 0.81 : 1 },
    }))),
    ...[0, 0.125, 0.25].map(depth => ({
      id: `depth-${depth}`, kind: 'depth',
      name: depth === 0 ? 'Fuori dal flusso' : `Immersione ${(depth * 100).toLocaleString('it-IT')}% del raggio`,
      shape: 'support' as const, dimensions: [0.25, 0.27, 0.27] as const, stock: 1, color: colors.metal, data: { depth },
    })),
  ],
  ports: [
    { id: 'shaft', name: 'Sede dell’asse', at: [-1.4, 0.63, 0], accepts: ['axle'] },
    { id: 'runner', name: 'Mozzo della ruota', at: [-0.5, 0.65, 0], accepts: ['runner'] },
    { id: 'blades', name: 'Corona di pale', at: [0.5, 0.65, 0], accepts: ['blades'] },
    { id: 'depth', name: 'Regolatore d’immersione', at: [1.4, 0.62, 0], accepts: ['depth'] },
  ] satisfies Port[],
}

const millBoard: Board = {
  parts: [
    axlePart,
    ...[1, 2, 3, 6].map(ratio => ({
      id: `gear-${ratio}`, kind: 'gear', name: `Ingranaggi ${ratio}:1`, shape: 'disc' as const,
      dimensions: [0.34 + ratio * 0.08, 0.34 + ratio * 0.08, 0.2] as const,
      color: colors.brass, stock: 1, data: { ratio },
    })),
    { id: 'coupling', kind: 'coupling', name: 'Giunto della macina', shape: 'disc', dimensions: [0.35, 0.35, 0.28],
      color: colors.metal, stock: 1 },
  ],
  ports: [
    { id: 'shaft', name: 'Sede della trasmissione', at: [-1.3, 0.65, 0], accepts: ['axle'] },
    { id: 'gear', name: 'Coppia di ingranaggi', at: [0, 0.64, 0], accepts: ['gear'] },
    { id: 'coupling', name: 'Ingresso della macina', at: [1.3, 0.64, 0], accepts: ['coupling'] },
  ],
}

export const waterStation: Station = {
  id: 'water', name: 'Metti il fiume al lavoro',
  goal: 'Fornisci almeno 30 W al carico di prova per 10 secondi.',
  hint: 'Confronta pale e immersione al banco sotto carico.',
  manual: 'Il salto e la portata fissano la potenza idraulica ρgQH. La coppia motrice cala all’aumentare della velocità; il rendimento e la curva della ruota limitano la potenza meccanica disponibile.',
  board: waterBoard,
}

export const millStation: Station = {
  id: 'mill', name: 'Aziona la macina',
  goal: 'Mantieni la macina fra 30 e 60 rpm con un carico resistente di 8 N·m per 10 secondi.',
  hint: 'Prova a ridurre la velocità della ruota per aumentare la coppia disponibile alla macina.',
  manual: 'Con riduzione i, ωᵤ = ωᵢ/i e τᵤ = η·i·τᵢ. La coppia resistente riflessa alla ruota è τᵤ/(η·i). Una riduzione eccessiva lascia la macina troppo lenta.',
  board: millBoard,
}
