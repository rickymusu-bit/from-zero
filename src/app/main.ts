import { createRuntime } from '../physics/runtime'
import { runDiagnostic } from '../physics/diagnostic'
import { BenchScene } from '../world/bench'
import { Lab } from '../ui/lab'
import { sandboxStation } from '../content/missions'
import { sandboxTrial } from '../physics/sandbox'
import './style.css'

async function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  const ui = document.querySelector<HTMLElement>('#interface')!
  try {
    const runtime = await createRuntime(canvas)
    if (new URLSearchParams(location.search).has('diagnostica')) {
      const status = document.createElement('p')
      status.setAttribute('role', 'status')
      ui.replaceChildren(status)
      runDiagnostic(runtime, message => { status.textContent = message })
      return
    }
    const bench = new BenchScene(runtime.scene, canvas, port => lab?.selectPort(port))
    const lab = new Lab(ui, bench, sandboxStation, [], {
      save() {},
      startTrial: (blueprint, report) => sandboxTrial(bench.art, sandboxStation.board, blueprint, report),
    })
    runtime.run()
    window.addEventListener('pagehide', event => {
      if (!event.persisted) { lab.dispose(); runtime.dispose() }
    })
  } catch (cause) {
    const error = document.createElement('p')
    error.setAttribute('role', 'alert')
    error.textContent = cause instanceof Error ? cause.message : 'Impossibile avviare il gioco.'
    ui.replaceChildren(error)
  }
}

void start()
