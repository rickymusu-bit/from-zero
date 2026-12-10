import type { Board, PartSpec, Port } from '../construction/blueprint'
import type { Station } from './missions'
import { clamp, colors } from './catalog'

export const bridgeSettings = {
  length: 4, cartMass: 10, payload: 40, stableSeconds: 5, maxTestTime: 19, maxSpeed: 0.08,
  ground: 0.70, start: -2.95, destination: 2.95, lane: 0.25, density: 500,
  crossheadMass: 1, girderDepth: 0.12, bearingHeight: 0.58,
}

const girders: PartSpec[] = ([4, 2] as const).flatMap(length => ([false, true] as const).map(strong => {
  const section = strong ? 0.1 : 0.05
  return {
    id: `girder-${length}-${strong ? 'oak' : 'pine'}`, kind: `span-${length}`,
    name: `Trave ${length} m · ${strong ? 'rinforzata' : 'leggera'}`,
    shape: 'beam', dimensions: [length, bridgeSettings.girderDepth, section],
    color: strong ? colors.wood : colors.oak, stock: length === 4 ? 2 : 4,
    mass: length * bridgeSettings.girderDepth * section * bridgeSettings.density,
    data: { moment: strong ? 470 : 190, length },
  }
}))

const ports: Port[] = [
  { id: 'bank-left', name: 'Traversa della riva di partenza', at: [-1.94, 0.61, 0], accepts: ['crosshead'], turns: [0] },
  { id: 'bank-right', name: 'Traversa della riva di arrivo', at: [1.94, 0.61, 0], accepts: ['crosshead'], turns: [0] },
  { id: 'pier', name: 'Fondazione centrale', at: [0, 0.18, 0], accepts: ['pier'], turns: [0] },
  { id: 'middle', name: 'Traversa centrale', at: [0, 0.53, 0], accepts: ['crosshead'], turns: [0] },
]
for (const [lane, z] of [['near', -bridgeSettings.lane], ['far', bridgeSettings.lane]] as const) {
  ports.push({
    id: `whole-${lane}`, name: `Campata intera · ${lane === 'near' ? 'fronte' : 'retro'}`, at: [0, 0.64, z], accepts: ['span-4'],
  })
  for (const [side, x] of [['left', -1], ['right', 1]] as const) ports.push({
    id: `${side}-${lane}`, name: `Metà ${side === 'left' ? 'sinistra' : 'destra'} · ${lane === 'near' ? 'fronte' : 'retro'}`,
    at: [x, 0.64, z], accepts: ['span-2'],
  })
}

const bridgeBoard: Board = {
  parts: [
    ...girders,
    { ...clamp, id: 'crosshead', kind: 'crosshead', name: 'Traversa di collegamento', stock: 3, dimensions: [0.19, 0.095, 0.64], data: { shear: 420 } },
    { id: 'pier', kind: 'pier', name: 'Pilastro di pietra', shape: 'support', dimensions: [0.53, 0.72, 0.86], color: colors.rock, stock: 1 },
  ],
  ports,
}

export const bridgeStation: Station = {
  id: 'bridge', name: 'Costruisci un ponte',
  goal: 'Attraversa i 4 m di luce con un carrello che porta 40 kg.',
  hint: 'Usa due travi affiancate e collega le rive. Due campate più brevi richiedono un appoggio centrale.',
  manual: 'Le reazioni degli appoggi sostengono il peso delle travi e del carrello. Il momento flettente dipende dalla luce e dalla posizione del carico. Il prototipo verifica resistenza e appoggi con un modello statico semplificato.',
  board: bridgeBoard,
}
