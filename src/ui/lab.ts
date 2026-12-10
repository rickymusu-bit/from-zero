import { accepts, available, emptyPort } from '../construction/blueprint'
import type { Blueprint, Turn } from '../construction/blueprint'
import { Editor } from '../construction/editor'
import type { Station } from '../content/missions'
import type { Trial, TrialFrame, TrialReport } from '../gameplay/trial'
import type { BenchScene } from '../world/bench'
import { listenKeys } from '../input/keys'
import { button, field, node } from './dom'

type Mode = 'edit' | 'trial' | 'result'
type TrialFactory = (blueprint: Blueprint, report: TrialReport) => Trial | string

export interface LabCallbacks {
  save(blueprint: Blueprint): void
  advance?(blueprint: Blueprint): void
  advanceLabel?: string
  leave?(): void
  startTrial: TrialFactory
}

export class Lab {
  readonly editor: Editor
  private mode: Mode = 'edit'
  private selectedPart: string
  private selectedPort = ''
  private moving: string | undefined
  private turn: Turn = 0
  private feedback = ''
  private frame?: TrialFrame
  private trial?: Trial
  private readonly stopKeys: () => void
  private live?: HTMLElement
  private readings?: HTMLElement
  private force = 160
  private advanced = false

  constructor(
    private readonly root: HTMLElement, private readonly world: BenchScene,
    private readonly station: Station, blueprint: Blueprint, private readonly callbacks: LabCallbacks,
  ) {
    this.editor = new Editor(station.board, blueprint)
    this.selectedPart = station.board.parts[0]?.id ?? ''
    this.selectedPort = emptyPort(station.board, blueprint, station.board.parts[0])?.id ?? station.board.ports[0]?.id
    root.addEventListener('click', this.onClick)
    root.addEventListener('change', this.onChange)
    this.stopKeys = listenKeys(event => {
      const key = event.key.toLowerCase()
      const shortcut = (event.ctrlKey || event.metaKey) && key === 'z'
        ? (event.shiftKey ? 'redo' : 'undo')
        : { r: 'rotate', delete: 'remove', enter: 'place', escape: 'edit', q: 'left', e: 'right', '+': 'near', '-': 'far' }[key]
      if (!shortcut) return
      event.preventDefault()
      this.act(shortcut)
    })
    world.setVisible(true)
    world.viewStation(station)
    this.render()
  }

  private readonly onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null
    if (target?.dataset.action) this.act(target.dataset.action)
  }

  private readonly onChange = (event: Event) => {
    const target = event.target
    if (target instanceof HTMLSelectElement && target.name === 'port') this.selectPort(target.value)
    if (target instanceof HTMLSelectElement && target.name === 'part') {
      this.selectedPart = target.value
      this.moving = undefined
      this.turn = 0
      const part = this.station.board.parts.find(spec => spec.id === target.value)!
      const port = emptyPort(this.station.board, this.editor.blueprint, part)
      if (port) this.selectedPort = port.id
      this.render()
    }
    if (target instanceof HTMLInputElement && target.name === 'force') {
      this.force = Number(target.value)
      this.trial?.control?.('force', this.force)
      const value = target.parentElement?.querySelector('output')
      if (value) value.value = `${this.force} N`
    }
  }

  selectPort(port: string) {
    if (this.mode !== 'edit') return
    this.selectedPort = port
    this.feedback = ''
    const piece = this.editor.blueprint.find(entry => entry.port === port)
    if (piece && !this.moving) {
      this.selectedPart = piece.part
      this.turn = piece.turn
    }
    this.render()
  }

  private act(action: string) {
    switch (action) {
      case 'left': this.world.orbit(-1); return
      case 'right': this.world.orbit(1); return
      case 'near': this.world.zoom(-1); return
      case 'far': this.world.zoom(1); return
      case 'leave': this.callbacks.leave?.(); return
      case 'manual': this.root.querySelector<HTMLDialogElement>('dialog')?.showModal(); return
      case 'close-manual': this.root.querySelector<HTMLDialogElement>('dialog')?.close(); return
      case 'start': this.start(); return
      case 'edit':
        this.trial?.dispose()
        this.trial = undefined
        this.frame = undefined
        this.mode = 'edit'
        this.feedback = ''
        this.render()
        return
      case 'impulse': this.trial?.control?.('impulse', 4); return
      case 'lift':
      case 'drive':
      case 'brake':
        this.trial?.control?.(action, this.force)
        return
      case 'estimate': {
        const input = this.root.querySelector<HTMLInputElement>('input[name="estimate"]')
        if (input?.valueAsNumber && input.valueAsNumber > 0) {
          this.trial?.control?.('estimate', input.valueAsNumber)
          this.trial?.control?.('resume', 0)
          this.frame = undefined
          this.render()
        }
        return
      }
      case 'advance':
        this.callbacks.advance?.(this.editor.blueprint)
        return
    }
    if (this.mode !== 'edit') return
    const piece = this.editor.blueprint.find(entry => entry.port === this.selectedPort)
    const port = this.station.board.ports.find(candidate => candidate.id === this.selectedPort)
    this.feedback = ''
    switch (action) {
      case 'place':
      case 'preview': {
        const error = this.editor.place(this.selectedPart, this.selectedPort, this.turn, action === 'place', this.moving)
        if (error) this.feedback = error
        else this.moving = undefined
        break
      }
      case 'rotate': {
        const turns = port?.turns ?? [0]
        this.turn = turns[(turns.indexOf(this.turn) + 1) % turns.length]
        if (piece) this.feedback = this.editor.place(piece.part, piece.port, this.turn, piece.attached, piece.id) ?? ''
        break
      }
      case 'attach':
        if (piece) this.feedback = this.editor.place(piece.part, piece.port, piece.turn, !piece.attached, piece.id) ?? ''
        break
      case 'move':
        if (piece) {
          this.moving = piece.id
          this.selectedPart = piece.part
          this.feedback = 'Scegli un ancoraggio libero, poi posa il pezzo.'
        }
        break
      case 'duplicate': if (piece) this.feedback = this.editor.duplicate(piece) ?? ''; break
      case 'remove': if (piece) this.editor.remove(piece.id); break
      case 'reset': this.editor.reset(); this.moving = undefined; break
      case 'undo': this.editor.undo(); this.moving = undefined; break
      case 'redo': this.editor.redo(); this.moving = undefined; break
      case 'save': this.callbacks.save(this.editor.blueprint); this.feedback = 'Richiesta di salvataggio inviata.'; break
    }
    this.render()
  }

  private start() {
    this.trial?.dispose()
    this.trial = undefined
    const invalid = this.editor.validateTrial()
    const result = invalid ?? this.callbacks.startTrial(this.editor.blueprint, this.report)
    if (typeof result === 'string') {
      this.mode = 'edit'
      this.feedback = result
    } else {
      this.trial = result
      this.mode = 'trial'
      this.feedback = ''
      this.advanced = false
      this.trial.control?.('force', this.force)
    }
    this.frame = undefined
    this.render()
  }

  private readonly report = (frame: TrialFrame) => {
    const previous = this.frame?.prompt
    this.frame = frame
    if (frame.verdict) {
      this.mode = 'result'
      this.callbacks.save(this.editor.blueprint)
      if (frame.verdict === 'passed') this.advanced = true
      this.render()
    } else if (frame.prompt !== previous) {
      this.render()
    } else {
      this.updateReadings()
    }
  }

  private render() {
    const { board, name, goal, hint, manual } = this.station
    const piece = this.editor.blueprint.find(entry => entry.port === this.selectedPort)
    const port = board.ports.find(candidate => candidate.id === this.selectedPort)
    const part = board.parts.find(candidate => candidate.id === this.selectedPart)
    const canPlace = Boolean(part && port && accepts(part, port, this.turn) && (!piece || piece.id === this.moving) &&
      (this.moving || available(this.editor.blueprint, part) > 0))
    const previousPanel = this.root.querySelector<HTMLElement>('.lab-panel')
    const previousScroll = previousPanel?.querySelector<HTMLElement>('.lab-content')?.scrollTop ?? 0
    const focus = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement)
      ? document.activeElement : null
    const shell = node('div', 'lab-shell')
    const bar = node('header', 'topbar')
    bar.append(node('span', 'brand', 'FROM ZERO'), node('span', 'mode-chip', 'Laboratorio'))
    if (this.callbacks.leave) bar.append(button('Torna al villaggio', 'leave'))
    shell.append(bar)

    const panel = node('section', 'lab-panel')
    panel.setAttribute('aria-label', 'Banco di progettazione')
    panel.dataset.mode = this.mode
    const content = node('div', 'lab-content')
    panel.append(content)
    content.append(node('h1', undefined, name), node('p', 'goal', goal))
    const toolbar = node('div', 'button-row camera-buttons')
    toolbar.append(button('↶', 'left', { title: 'Ruota camera a sinistra' }), button('↷', 'right', { title: 'Ruota camera a destra' }),
      button('−', 'far', { title: 'Allontana camera' }), button('+', 'near', { title: 'Avvicina camera' }),
      button('Manuale', 'manual'))
    content.append(toolbar)
    content.append(node('p', 'rotate-hint', 'Ruota il dispositivo per vedere più spazio di lavoro.'))
    this.live = node('p', 'feedback', this.feedback)
    this.live.setAttribute('role', 'status')
    if (this.mode === 'edit') {
      const parts = node('select')
      parts.name = 'part'
      for (const spec of board.parts) {
        const option = new Option(`${spec.name} · ${available(this.editor.blueprint, spec)}`, spec.id)
        parts.append(option)
      }
      parts.value = this.selectedPart
      const ports = node('select')
      ports.name = 'port'
      for (const anchor of board.ports) {
        const mounted = this.editor.blueprint.find(entry => entry.port === anchor.id)
        const marker = mounted ? ' · occupato' : part && !anchor.accepts.includes(part.kind) ? ' · incompatibile' : ''
        ports.append(new Option(anchor.name + marker, anchor.id))
      }
      ports.value = this.selectedPort
      const fields = node('div', 'fields')
      fields.append(field('Componente', parts), field('Ancoraggio', ports))
      const add = node('div', 'button-row')
      add.append(button('Posa e aggancia', 'place', { disabled: !canPlace, classes: 'primary' }),
        button('Anteprima', 'preview', { disabled: !canPlace }), button('Ruota pezzo', 'rotate', { disabled: (port?.turns ?? [0]).length < 2 }))
      const modify = node('div', 'button-row')
      modify.append(button('Sposta', 'move', { disabled: !piece }), button('Duplica', 'duplicate', { disabled: !piece }),
        button(piece?.attached ? 'Sgancia' : 'Aggancia', 'attach', { disabled: !piece }),
        button('Rimuovi', 'remove', { disabled: !piece }))
      const controls = node('div', 'button-row')
      controls.append(button('Annulla', 'undo', { disabled: !this.editor.canUndo }), button('Ripeti', 'redo', { disabled: !this.editor.canRedo }),
        button('Svuota banco', 'reset', { disabled: this.editor.blueprint.length === 0 }), button('Salva', 'save'))
      content.append(fields, add, modify, controls, this.live)
      panel.append(button('Avvia collaudo', 'start', { classes: 'primary wide' }))
      this.world.layout(this.station)
      this.world.draw(board, this.editor.blueprint, this.selectedPort, this.selectedPart, this.turn)
    } else {
      this.world.clearPreview()
      this.world.clearScenery()
      this.readings = node('dl', 'readings')
      content.append(this.readings, this.live)
      if (this.mode === 'trial') this.renderTrialControls(content)
      const controls = node('div', 'button-row')
      controls.append(button(this.mode === 'trial' ? 'Ferma e modifica' : 'Torna al banco', 'edit'))
      if (this.mode === 'result') {
        controls.append(button('Ripeti collaudo', 'start'))
        if (this.advanced && this.callbacks.advance) controls.append(button(this.callbacks.advanceLabel ?? 'Installa nel villaggio', 'advance', { classes: 'primary' }))
      }
      panel.append(controls)
    }
    shell.append(panel)

    const dialog = node('dialog', 'manual')
    dialog.append(node('h2', undefined, 'Manuale di campo'), node('p', undefined, hint), node('p', undefined, manual),
      button('Chiudi', 'close-manual'))
    shell.append(dialog)
    this.root.replaceChildren(shell)
    if (previousPanel?.dataset.mode === this.mode) content.scrollTop = previousScroll
    if (focus?.dataset.action) {
      shell.querySelector<HTMLButtonElement>(`[data-action="${focus.dataset.action}"]:not(:disabled)`)?.focus({ preventScroll: true })
    } else if (focus instanceof HTMLSelectElement) {
      shell.querySelector<HTMLSelectElement>(`select[name="${focus.name}"]`)?.focus({ preventScroll: true })
    }
    if (this.mode !== 'edit') this.updateReadings()
  }

  private renderTrialControls(panel: HTMLElement) {
    if (this.station.id === 'sandbox') panel.append(button('Applica impulso', 'impulse'))
    if (this.station.id === 'boulder') {
      const slider = node('input')
      slider.type = 'range'
      slider.name = 'force'
      slider.min = '0'
      slider.max = '200'
      slider.step = '5'
      slider.value = String(this.force)
      const label = field('Forza applicata', slider)
      label.append(node('output', undefined, `${this.force} N`))
      const controls = node('div', 'button-row')
      controls.append(button('Solleva', 'lift', { classes: 'primary' }), button('Avanza', 'drive'), button('Frena', 'brake'))
      panel.append(label, controls)
    }
    if (this.frame?.prompt === 'estimate') {
      const input = node('input')
      input.type = 'number'
      input.min = '0'
      input.step = '0.01'
      input.name = 'estimate'
      panel.append(field('Stima della massa (kg)', input), button('Verifica stima', 'estimate', { classes: 'primary' }))
    }
  }

  private updateReadings() {
    if (!this.frame || !this.live || !this.readings) return
    if (this.live.textContent !== this.frame.message) this.live.textContent = this.frame.message
    this.live.dataset.verdict = this.frame.verdict ?? ''
    const formatter = (value: number, digits: number) => value.toLocaleString('it-IT', { maximumFractionDigits: digits })
    this.readings.replaceChildren(...[
      ...this.frame.readings,
      { label: 'Tempo simulato', value: this.frame.time, digits: 1, unit: 's' },
    ].map(reading => {
      const row = node('div')
      row.append(node('dt', undefined, reading.label), node('dd', undefined, `${formatter(reading.value, reading.digits)} ${reading.unit}`))
      return row
    }))
  }

  dispose() {
    this.trial?.dispose()
    this.stopKeys()
    this.root.removeEventListener('click', this.onClick)
    this.root.removeEventListener('change', this.onChange)
    this.world.setVisible(false)
  }
}
