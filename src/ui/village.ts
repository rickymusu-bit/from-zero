import { missionNames, projectFor, stationFor } from '../gameplay/campaign'
import type { MissionId } from '../content/missions'
import { missionOrder } from '../persistence/snapshot'
import type { Snapshot } from '../persistence/snapshot'
import type { Village } from '../world/village'
import { button, node } from './dom'

export function villageHud(snapshot: Snapshot, close: () => void, open: (id: MissionId) => void, reset: () => void, quality: () => void) {
  const unlocked = snapshot.completed.length
  const next = missionOrder[unlocked]
  const shell = node('div', 'village-hud')
  const top = node('header', 'village-top')
  const brand = node('div', 'village-brand')
  const shield = node('span', 'brand-symbol', '◇')
  shield.setAttribute('aria-hidden', 'true')
  brand.append(shield, node('span', undefined, 'FROM ZERO'))
  const status = node('nav', 'village-top-actions')
  const log = button(`Taccuino · ${unlocked}/5`, 'log')
  const settings = button('Impostazioni', 'settings')
  status.append(log, settings)
  top.append(brand, status)

  const objective = node('section', 'objective')
  objective.setAttribute('aria-label', 'Obiettivo corrente')
  objective.append(node('p', 'objective-caption', next ? 'Obiettivo del villaggio' : 'Costruzioni completate'))
  if (next) {
    const station = stationFor(projectFor(next, snapshot.balanceStage))
    objective.append(node('h1', undefined, station.name), node('p', 'objective-detail', station.goal))
  } else {
    objective.append(node('h1', undefined, 'Il mulino è operativo'),
      node('p', 'objective-detail', 'Torna al laboratorio per riprovare le sfide o costruire al banco libero.'))
  }
  const action = button('Entra nel laboratorio', 'interact', { classes: 'primary' })
  const instructions = node('p', 'explore-help', 'WASD o frecce per muoverti · E per interagire')
  objective.append(action, instructions)

  const pad = node('div', 'movement-pad')
  pad.setAttribute('aria-label', 'Controlli di movimento')
  for (const [direction, glyph, label] of [
    ['up', '↑', 'Avanti'], ['left', '←', 'Sinistra'], ['down', '↓', 'Indietro'], ['right', '→', 'Destra'],
  ]) {
    const move = button(glyph, 'move', { title: label })
    move.dataset.move = direction
    pad.append(move)
  }

  const notebook = node('dialog', 'manual notebook')
  const prefs = node('dialog', 'manual')
  const confirmation = node('dialog', 'manual')
  const conversation = node('dialog', 'manual')
  const conversationText = node('p')
  conversation.append(node('h2', undefined, 'Dal villaggio'), conversationText, button('Chiudi', 'close-dialog'))
  const title = node('h2', undefined, 'Taccuino del villaggio')
  notebook.append(title)
  const list = node('ol', 'missions')
  missionOrder.forEach((id, index) => {
    const entry = node('li')
    entry.append(node('span', undefined, missionNames[id]),
      node('small', undefined, index < unlocked ? 'Operativa' : index === unlocked ? 'Da costruire' : 'In attesa'))
    if (index <= unlocked) entry.append(button(index < unlocked ? 'Rigioca' : 'Apri prova', `station-${id}`, { disabled: true }))
    list.append(entry)
  })
  if (!next) notebook.append(button('Apri banco libero', 'station-sandbox', { classes: 'primary', disabled: true }))
  notebook.append(list, node('p', 'notebook-location', 'Avvicinati al laboratorio per aprire il banco.'), button('Chiudi', 'close-dialog'))
  prefs.append(node('h2', undefined, 'Impostazioni'), button(`Qualità grafica · ${snapshot.quality === 'low' ? 'ridotta' : 'automatica'}`, 'quality'),
    node('p', undefined, 'Il salvataggio è conservato in questo browser.'), button('Cancella partita locale', 'reset'),
    button('Chiudi', 'close-dialog'))
  confirmation.append(node('h2', undefined, 'Cancellare la partita?'),
    node('p', undefined, 'Verranno cancellate le costruzioni, le tecnologie installate e le impostazioni.'),
    button('Cancella partita', 'confirm-reset'), button('Annulla', 'close-dialog'))
  shell.append(top, objective, pad, notebook, prefs, confirmation, conversation)

  let nearby: ReturnType<Village['nearby']>
  const interact = () => {
    switch (nearby) {
      case 'workshop': open(next ?? 'sandbox'); break
      case 'caretaker':
        conversationText.textContent = next ? `Mara: ci serve ${missionNames[next].toLocaleLowerCase('it-IT')}. Nel laboratorio trovi i pezzi per provarci.`
          : 'Mara: la macina è in funzione. Ora possiamo usare il fiume anche per il lavoro di domani.'
        conversation.showModal()
        break
      case 'bridge':
        conversationText.textContent = unlocked >= 3 ? 'La passerella è percorribile. Segui il sentiero oltre il fiume.'
          : 'La corrente è troppo forte per attraversare. Il carrello ha bisogno di una passerella.'
        conversation.showModal()
        break
    }
  }
  shell.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null
    const name = target?.dataset.action
    if (name?.startsWith('station-') && nearby === 'workshop') { open(name.slice(8) as MissionId); return }
    switch (name) {
      case 'interact': interact(); break
      case 'log': notebook.showModal(); break
      case 'settings': prefs.showModal(); break
      case 'quality': prefs.close(); quality(); break
      case 'reset': prefs.close(); confirmation.showModal(); break
      case 'confirm-reset': confirmation.close(); reset(); break
      case 'close-dialog': target?.closest('dialog')?.close(); break
    }
  })
  shell.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close', close))

  return {
    shell,
    update(value: typeof nearby) {
      if (value === nearby) return
      nearby = value
      action.disabled = !nearby
      action.textContent = nearby === 'workshop' ? (next ? 'Entra nel laboratorio' : 'Apri il banco libero') :
        nearby === 'caretaker' ? 'Parla con Mara' : nearby === 'bridge' ? 'Osserva la riva' : 'Raggiungi il laboratorio'
      notebook.querySelectorAll<HTMLButtonElement>('button[data-action^="station-"]').forEach(button => { button.disabled = nearby !== 'workshop' })
      notebook.querySelector<HTMLElement>('.notebook-location')!.hidden = nearby === 'workshop'
    },
    interact() { if (!shell.querySelector('dialog[open]')) interact() },
  }
}
