import { createRuntime } from '../physics/runtime'
import './style.css'

async function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  const ui = document.querySelector<HTMLElement>('#interface')!
  let runtime: Awaited<ReturnType<typeof createRuntime>> | undefined
  try {
    runtime = await createRuntime(canvas)
    if (new URLSearchParams(location.search).has('diagnostica')) {
      const { runDiagnostic } = await import('../physics/diagnostic')
      const status = document.createElement('p')
      status.setAttribute('role', 'status')
      ui.replaceChildren(status)
      runDiagnostic(runtime, message => { status.textContent = message })
      return
    }
    const archive = new URLSearchParams(location.search).get('laboratorio')
    const { play } = archive === 'monolite'
      ? await import('./game') : archive === 'casa' ? await import('../house/game') : await import('../sandbox/game')
    const dispose = await play(runtime, canvas, ui)
    window.addEventListener('pagehide', event => { if (!event.persisted) dispose() })
  } catch (cause) {
    runtime?.dispose()
    const error = document.createElement('p')
    error.setAttribute('role', 'alert')
    error.textContent = cause instanceof Error ? cause.message : 'Impossibile avviare il gioco.'
    ui.replaceChildren(error)
  }
}

void start()
