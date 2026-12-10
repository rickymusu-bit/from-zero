import type { Board } from '../construction/blueprint'
import { sandbox } from './catalog'

export type MissionId = 'balance' | 'boulder' | 'bridge' | 'water' | 'mill' | 'sandbox'

export interface Station {
  id: MissionId
  name: string
  goal: string
  hint: string
  manual: string
  board: Board
}

export const sandboxStation: Station = {
  id: 'sandbox', name: 'Banco libero', goal: 'Assembla i componenti e prova come reagiscono.',
  hint: 'Avvicina un giunto, una cerniera o una molla al pezzo che vuoi collegare.',
  manual: 'I vincoli bloccano o consentono movimenti lungo direzioni definite. Confronta la risposta dei pezzi allo stesso impulso.',
  board: sandbox,
}
