import type { Board, PartSpec, Port } from '../construction/blueprint'
import type { Station } from './missions'
import { colors, hinge } from './catalog'

export const balanceSettings = {
  arm: 2, interval: 0.25, height: 1.16, pivotOffset: 0.34,
  dimensions: [4.25, 0.10, 0.18] as const, density: 480,
  sampleDimensions: [0.17, 0.18, 0.21] as const,
  unknowns: [7.5, 12], unknownArm: 1,
  maxAngle: 2 * Math.PI / 180, maxOmega: 0.03, stableSeconds: 3, estimateTolerance: 0.05,
  maxMoment: 0.25, testSeconds: 12, angularDamping: 1.2,
}

export const weights: readonly PartSpec[] = [5, 6, 8, 10].map(mass => ({
  id: `weight-${mass}`, name: `Massa da ${mass} kg`, kind: 'weight', mass,
  shape: 'box', dimensions: balanceSettings.sampleDimensions, color: colors.brass, stock: 2,
}))

export const balanceStages = ['calibrate', 'unknown-a', 'unknown-b'] as const
export type BalanceStage = typeof balanceStages[number]

export function balanceStation(stage: BalanceStage): Station {
  const { arm, interval, height, dimensions, sampleDimensions } = balanceSettings
  const ports: Port[] = [{
    id: 'pivot', name: 'Sede del fulcro', at: [0, height + balanceSettings.pivotOffset, 0],
    accepts: ['pivot'],
  }]
  for (const sign of stage === 'calibrate' ? [-1, 1] : [1]) {
    for (let step = 1; step <= arm / interval; step++) {
      const distance = step * interval
      ports.push({
        id: `arm-${sign === -1 ? 'left' : 'right'}-${step}`,
        name: `${sign === -1 ? 'Sinistra' : 'Destra'} · ${distance.toLocaleString('it-IT')} m`,
        at: [sign * distance, height + (dimensions[1] + sampleDimensions[1]) / 2, 0],
        accepts: ['weight'],
      })
    }
  }
  return {
    id: 'balance', name: 'Costruisci una bilancia',
    goal: stage === 'calibrate' ? 'Monta il fulcro e bilancia le masse campione.'
      : `Oggetto ${stage === 'unknown-a' ? 'A' : 'B'}. Equilibra la trave, poi stima la massa.`,
    hint: 'Confronta il prodotto tra la massa e la distanza dal fulcro sui due lati.',
    manual: 'Il peso è mg, in newton. Quando i momenti si equilibrano, la somma di m·d a sinistra coincide con quella a destra. Le tacche distano 0,25 m. La prova della massa ignota accetta un’incertezza del 5%.',
    board: { parts: [{ ...hinge, id: 'pivot', kind: 'pivot', name: 'Fulcro', stock: 1 }, ...weights], ports },
  }
}

export const boulderSettings = {
  mass: 50, lift: 0.20, plateTravel: 0.25, maxForce: 200, efficiency: 0.90,
  start: -2.25, endMin: 2.0, endMax: 3.2, rolling: 0.045, brake: 0.22,
  handleShort: 0.5, cartMass: 18, cradleMass: 4.5, stabilityTime: 1, stableSpeed: 0.05,
}

const boulderBoard: Board = {
  parts: [
    ...[1.25, 2, 2.5].map(length => ({
      id: `lever-${length}`, kind: 'lever', name: `Leva · braccio ${length.toLocaleString('it-IT')} m`,
      shape: 'beam' as const, dimensions: [length + boulderSettings.handleShort, 0.15, 0.25] as const,
      color: colors.wood, stock: 1, data: { length },
    })),
    { id: 'cart', kind: 'cart', name: 'Carrello su ruote', shape: 'box', dimensions: [1.35, 0.24, 0.98], color: colors.oak, stock: 1 },
    { ...hinge, id: 'hinge', stock: 1 },
    { id: 'cradle', kind: 'cradle', name: 'Culla di sollevamento', shape: 'box', dimensions: [0.8, 0.12, 0.88], color: colors.metal, stock: 1 },
  ],
  ports: [
    { id: 'lever', name: 'Presa della leva', at: [-1.52, 0.78, -0.65], accepts: ['lever'] },
    { id: 'cart', name: 'Telaio a ruote', at: [0.2, 0.26, 0], accepts: ['cart'] },
    { id: 'hinge', name: 'Perno', at: [-0.62, 0.79, -0.65], accepts: ['hinge'] },
    { id: 'cradle', name: 'Guida della culla', at: [0.2, 0.56, 0], accepts: ['cradle'] },
  ],
}

export const boulderStation: Station = {
  id: 'boulder', name: 'Sposta il masso',
  goal: 'Solleva 50 kg di almeno 0,20 m e consegnali sulla piazzola.',
  hint: 'Un braccio più lungo riduce la forza richiesta. Il manico però deve percorrere più strada.',
  manual: 'Il manico percorre i volte la corsa della culla. La forza utile è η·i·F, con η = 0,90 per le perdite del leveraggio. Il sollevamento ideale di 50 kg per 0,20 m richiede 98,1 J. Il trasporto aggiunge la resistenza al rotolamento.',
  board: boulderBoard,
}
