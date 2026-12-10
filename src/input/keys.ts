export function isControl(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest('button, input, select, textarea, dialog'))
}

export function listenKeys(handler: (event: KeyboardEvent) => void) {
  const listener = (event: KeyboardEvent) => {
    if (!isControl(event.target) && !event.altKey) handler(event)
  }
  window.addEventListener('keydown', listener)
  return () => window.removeEventListener('keydown', listener)
}
