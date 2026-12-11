import { SimulationClock, STEP } from '../physics/clock'
import type { Runtime } from '../physics/runtime'
import { appearance } from '../world/appearance'
import { yardView } from '../world/view'
import { SandboxWorld } from './world'
import './sandbox.css'

export function play(runtime: Runtime, canvas: HTMLCanvasElement, ui: HTMLElement) {
  const view = yardView(runtime.scene, canvas)
  const art = appearance(runtime.scene)
  let world = new SandboxWorld(runtime.scene, art.soil)
  let clock = new SimulationClock()
  let editing = true
  canvas.setAttribute('aria-label', 'Vista 3D della sandbox')
  ui.className = 'sandbox'
  ui.innerHTML = `<header><div><small>From Zero</small><h1>Sandbox fisica</h1></div>
    <button id="home">Centra vista</button></header>
    <footer><span id="mode"></span><time></time><button id="run" class="play">Simula</button>
    <button id="step">Passo singolo</button><button id="reset">Ripristina</button></footer>`
  const el = (id: string) => ui.querySelector<HTMLButtonElement>('#'+id)!
  const time = ui.querySelector('time')!
  const tick = () => world.step(STEP)
  function refresh() {
    el('mode').textContent = editing ? 'Costruzione' : clock.running ? 'Simulazione' : 'Pausa'
    el('run').textContent = clock.running ? 'Pausa' : editing ? 'Simula' : 'Riprendi'
    el('step').disabled = clock.running
    time.textContent = (clock.ticks * STEP).toFixed(3) + ' s'
  }
  el('home').onclick = view.home
  el('run').onclick = () => { editing = false; clock.running = !clock.running; refresh() }
  el('step').onclick = () => { editing = false; clock.step(tick); refresh() }
  el('reset').onclick = () => {
    world.dispose()
    world = new SandboxWorld(runtime.scene, art.soil)
    editing = true
    clock = new SimulationClock()
    refresh()
  }
  refresh()
  runtime.run(elapsed => {
    clock.advance(elapsed, 1, tick)
    if (clock.running) refresh()
  })
  return () => { world.dispose(); ui.replaceChildren(); runtime.dispose() }
}
