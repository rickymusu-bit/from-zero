import { createRuntime } from '../physics/runtime'
import { runDiagnostic } from '../physics/diagnostic'
import './style.css'

async function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  const ui = document.querySelector<HTMLElement>('#interface')!
  try {
    const runtime = await createRuntime(canvas)
    const status = document.createElement('p')
    status.setAttribute('role', 'status')
    status.textContent = 'Fisica pronta'
    ui.replaceChildren(status)
    runDiagnostic(runtime, message => { status.textContent = message })
  } catch (cause) {
    const error = document.createElement('p')
    error.setAttribute('role', 'alert')
    error.textContent = cause instanceof Error ? cause.message : 'Impossibile avviare il gioco.'
    ui.replaceChildren(error)
  }
}

void start()
