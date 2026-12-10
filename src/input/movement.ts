import { isControl } from './keys'

const keyMap: Record<string, string> = {
  w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
}

export class Movement {
  private readonly keys = new Map<string, string>()
  private readonly touches = new Map<number, string>()
  enabled = false

  constructor(private readonly root: HTMLElement, private readonly interact: () => void) {
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.clear)
    document.addEventListener('visibilitychange', this.clear)
    root.addEventListener('pointerdown', this.pointerDown)
    root.addEventListener('pointerup', this.pointerUp)
    root.addEventListener('pointercancel', this.pointerUp)
    root.addEventListener('lostpointercapture', this.pointerUp)
  }

  private readonly keyDown = (event: KeyboardEvent) => {
    if (!this.enabled || isControl(event.target) || event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    const direction = keyMap[key]
    if (direction) {
      this.keys.set(key, direction)
      event.preventDefault()
    }
    if (key === 'e' && !event.repeat) this.interact()
  }

  private readonly keyUp = (event: KeyboardEvent) => { this.keys.delete(event.key.toLowerCase()) }

  private readonly pointerDown = (event: PointerEvent) => {
    if (!this.enabled || !(event.target instanceof HTMLElement)) return
    const target = event.target.closest<HTMLElement>('[data-move]')
    if (!target?.dataset.move) return
    event.preventDefault()
    target.setPointerCapture(event.pointerId)
    this.touches.set(event.pointerId, target.dataset.move)
    target.classList.add('pressed')
  }

  private readonly pointerUp = (event: PointerEvent) => {
    const direction = this.touches.get(event.pointerId)
    this.touches.delete(event.pointerId)
    if (direction && !Array.from(this.touches.values()).includes(direction)) {
      this.root.querySelector(`[data-move="${direction}"]`)?.classList.remove('pressed')
    }
  }

  readonly clear = () => {
    this.keys.clear()
    this.touches.clear()
    this.root.querySelectorAll('.pressed').forEach(button => button.classList.remove('pressed'))
  }

  axes() {
    const pressed = new Set([...this.keys.values(), ...this.touches.values()])
    return { x: Number(pressed.has('right')) - Number(pressed.has('left')), z: Number(pressed.has('up')) - Number(pressed.has('down')) }
  }

  dispose() {
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('blur', this.clear)
    document.removeEventListener('visibilitychange', this.clear)
    this.root.removeEventListener('pointerdown', this.pointerDown)
    this.root.removeEventListener('pointerup', this.pointerUp)
    this.root.removeEventListener('pointercancel', this.pointerUp)
    this.root.removeEventListener('lostpointercapture', this.pointerUp)
  }
}
