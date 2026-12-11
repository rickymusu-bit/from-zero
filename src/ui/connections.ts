import type { ContactSelection } from '../physics/push'
import type { Connections } from '../physics/connections'
import { pieceIdentity } from '../world/rigid-piece'

const metric = (n: number) => n.toLocaleString('it-IT',{maximumFractionDigits:2})

export function connectionTools(root: HTMLElement, selection: () => ContactSelection, network: () => Connections,
  top: () => void, feedback: (message: string) => void) {
  const panel = document.createElement('details')
  panel.name = 'attrezzi'
  panel.innerHTML = `<summary>Corde e legature</summary><div class="rig-controls">
    <label>Collegamento<select class="kind"><option value="rope">Corda con rinvii</option><option value="lashing">Legatura tra pali</option></select></label>
    <div class="rig-actions"><button class="top">Punto superiore</button><button class="add">Aggiungi punto</button></div>
    <small class="path">Scegli i punti nell’ordine del percorso.</small>
    <label class="slack-row">Lasco (m)<input class="slack" type="number" min="0" max="80" step="0.05" value="0.05"></label>
    <div class="rig-actions"><button class="tie">Lega al passo</button><button class="cancel">Annulla</button></div>
    <label>Collegamenti attivi<select class="active"></select></label>
    <small class="reading"></small><div class="rig-actions"><button class="untie">Slega</button><button class="cut">Taglia a metà</button><button class="splice">Giunta spezzoni</button></div>
    <small class="stock"></small></div>`
  root.querySelector('.site-tools')!.append(panel)
  const el = <T extends HTMLElement>(name: string) => panel.querySelector<T>('.'+name)!
  const kind = el<HTMLSelectElement>('kind')
  const active = el<HTMLSelectElement>('active')
  const slack = el<HTMLInputElement>('slack')
  let points: ContactSelection[] = []
  let pending: (() => void) | undefined
  let signature = ''
  function refresh() {
    const net = network()
    const ids = [...net.links.keys()].join(',')
    if (ids !== signature || active.options.length === 0) {
      const was = active.value
      active.replaceChildren()
      for (const link of net.links.values()) active.add(new Option((link.kind === 'rope' ? 'Corda ' : 'Legatura ')+link.id,String(link.id)))
      if (!net.links.size) active.add(new Option('Nessuno',''))
      else if (net.links.has(Number(was))) active.value = was
      signature = ids
    }
    const link = net.links.get(Number(active.value))
    el('reading').textContent = link ? `${link.tension.toFixed(0)} N / ${link.capacity.toFixed(0)} N · ${link.energy.toFixed(2)} J · percorso ${link.length.toFixed(2)} m` : ''
    el('stock').textContent = `${net.stock.coils.length} ${net.stock.coils.length === 1 ? 'spezzone' : 'spezzoni'} · ${metric(net.stock.free)} m liberi`
    root.querySelector('#rope-stock')!.textContent = `${metric(net.stock.free)} m di corda`
    el('path').textContent = points.length ? points.map(n => pieceIdentity(n.piece).label).join(' → ') : 'Scegli i punti nell’ordine del percorso.'
    el<HTMLButtonElement>('tie').disabled = !!pending || points.length < 2
    el<HTMLButtonElement>('untie').disabled = !!pending || !link
    el<HTMLButtonElement>('cut').disabled = !!pending || !link
    el<HTMLButtonElement>('splice').disabled = !!pending || net.stock.coils.length < 2
    el<HTMLButtonElement>('add').disabled = !!pending || points.length >= (kind.value === 'rope' ? 8 : 2)
    kind.disabled = !!pending
    el('slack-row').hidden = kind.value === 'lashing'
  }
  function queue(command: () => void) {
    pending = command
    feedback('Ordine in attesa del prossimo passo.')
    refresh()
  }
  el('top').onclick = top
  el('add').onclick = () => { const n = selection(); points.push({ piece: n.piece, local: n.local.clone() }); refresh() }
  el('cancel').onclick = () => { points = []; pending = undefined; feedback('Ordine annullato.'); refresh() }
  kind.onchange = () => { points = []; refresh() }
  active.onchange = refresh
  el('tie').onclick = () => {
    const draft = [...points], mode = kind.value === 'rope' ? 'rope' : 'lashing'
    const extra = mode === 'rope' ? slack.valueAsNumber : 0
    queue(() => {
      const link = network().attach(mode,draft,extra)
      points = []
      feedback(`Collegamento ${link.id} realizzato con ${metric(link.strand.length)} m.`)
    })
  }
  el('untie').onclick = () => {
    const id = Number(active.value)
    queue(() => { network().release(id); feedback('Collegamento rimosso.') })
  }
  el('cut').onclick = () => {
    const link = network().links.get(Number(active.value))
    if (link) queue(() => {
      network().release(link.id,true,link.strand.length/2)
      feedback('Corda tagliata in due spezzoni.')
    })
  }
  el('splice').onclick = () => queue(() => feedback(network().stock.splice() ? 'Giunzione completata.' : 'Spezzoni troppo corti.'))
  refresh()
  return { refresh, execute() {
    const command = pending
    pending = undefined
    if (command) {
      try { command() } catch (e) { feedback(e instanceof Error ? e.message : 'Ordine non eseguibile.') }
    }
  }, reset() { pending = undefined; points = []; signature = ''; refresh() } }
}
