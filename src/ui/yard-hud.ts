import { initialPieces, site } from '../world/scenario'

export function yardHud(root: HTMLElement) {
  const entries = initialPieces()
  root.innerHTML = `
    <header class="objective panel">
      <div class="brand"><i aria-hidden="true"></i> From Zero</div>
      <h1>Metti in piedi il monolite</h1>
      <div class="inventory"><span>4 lavoratori</span><span id="wood-stock">${entries.length-1} pali</span><span id="rope-stock">${site.ropeMeters} m di corda</span></div>
    </header>
    <div class="site-tools panel"></div>
    <aside class="inspector panel" aria-label="Ispezione">
      <label for="piece">Oggetto selezionato</label>
      <select id="piece"></select>
      <div class="measure"><span>Massa</span><b id="mass"></b></div>
      <div class="measure"><span>Velocità</span><b id="velocity"></b></div>
      <label class="check"><input id="vectors" type="checkbox" checked> Mostra forze</label>
      <div id="weight" class="legend"></div><small id="section" class="legend" hidden></small>
      <button id="push" class="action">Spingi per 0,4 s</button>
      <p id="feedback" role="status">Scegli un punto sulla superficie o un oggetto dall’elenco.</p>
    </aside>
    <footer class="transport panel">
      <div class="clock"><i aria-hidden="true"></i><span id="mode">In pausa</span><time>0,000 s</time></div>
      <button id="play" class="play">Avvia</button>
      <button id="step">Un passo</button>
      <label class="speed"><span>Velocità del tempo</span><select id="speed"><option value="1">1×</option><option value="2">2×</option></select></label>
      <button id="home">Centra vista</button>
      <button id="reset">Ricomincia</button>
    </footer>`
  const button = (id: string) => root.querySelector<HTMLButtonElement>('#'+id)!
  const select = root.querySelector<HTMLSelectElement>('#piece')!
  for (const p of entries) select.add(new Option(p.label, p.id))
  return { select, wood: root.querySelector<HTMLElement>('#wood-stock')!, play: button('play'), step: button('step'), push: button('push'), home: button('home'), reset: button('reset'),
    vectors: root.querySelector<HTMLInputElement>('#vectors')!, speed: root.querySelector<HTMLSelectElement>('#speed')!,
    time: root.querySelector('time')!, mode: root.querySelector<HTMLElement>('#mode')!,
    mass: root.querySelector<HTMLElement>('#mass')!, velocity: root.querySelector<HTMLElement>('#velocity')!,
    section: root.querySelector<HTMLElement>('#section')!,
    weight: root.querySelector<HTMLElement>('#weight')!, feedback: root.querySelector<HTMLElement>('#feedback')! }
}
