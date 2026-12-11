import type { ContactSelection } from '../physics/push'
import type { Connections } from '../physics/connections'
import type { Workforce } from '../labor/workforce'
import { pieceIdentity } from '../world/rigid-piece'

const metric = (n: number) => n.toLocaleString('it-IT',{maximumFractionDigits:2})

export function connectionTools(root: HTMLElement, selection: () => ContactSelection, network: () => Connections,
  work:()=>Workforce, top: () => void, feedback: (message: string) => void) {
  const panel = document.createElement('details')
  panel.name = 'attrezzi'
  panel.innerHTML = `<summary>Corde e legature</summary><div class="rig-controls">
    <label for="rigger">Addetto al cordame</label><select id="rigger" class="rigger"></select>
    <label>Collegamento<select class="kind"><option value="rope">Corda con rinvii</option><option value="lashing">Legatura tra pali</option></select></label>
    <div class="rig-actions"><button class="top">Punto superiore</button><button class="add">Aggiungi punto</button></div>
    <small class="path">Scegli i punti nell’ordine del percorso.</small>
    <label class="slack-row">Lasco (m)<input class="slack" type="number" min="0" max="80" step="0.05" value="0.05"></label>
    <div class="rig-actions"><button class="tie">Assegna legatura</button><button class="cancel">Annulla</button></div>
    <label>Collegamenti attivi<select class="active"></select></label>
    <small class="reading"></small><div class="rig-actions"><button class="untie">Slega</button><button class="cut">Taglia a metà</button><button class="splice">Giunta spezzoni</button></div>
    <small class="stock"></small></div>`
  root.querySelector('.site-tools')!.append(panel)
  const el = <T extends HTMLElement>(name: string) => panel.querySelector<T>('.'+name)!
  const kind = el<HTMLSelectElement>('kind')
  const active = el<HTMLSelectElement>('active')
  const slack = el<HTMLInputElement>('slack')
  let points: ContactSelection[] = []
  const rigger=el<HTMLSelectElement>('rigger')
  work().crew.forEach((worker,i)=>rigger.add(new Option(worker.mesh.name,String(i))))
  let signature = ''
  function refresh() {
    const net = network()
    const rigged=[...net.links.values()].filter(l=>!l.grip)
    const ids = rigged.map(l=>l.id).join(',')
    if (ids !== signature || active.options.length === 0) {
      const was = active.value
      active.replaceChildren()
      for (const link of rigged) active.add(new Option((link.kind === 'rope' ? 'Corda ' : 'Legatura ')+link.id,String(link.id)))
      if (!rigged.length) active.add(new Option('Nessuno',''))
      else if (net.links.has(Number(was))) active.value = was
      signature = ids
    }
    const link = net.links.get(Number(active.value))
    el('reading').textContent = link ? `${link.tension.toFixed(0)} N / ${link.capacity.toFixed(0)} N · ${link.energy.toFixed(2)} J · percorso ${link.length.toFixed(2)} m` : ''
    el('stock').textContent = `${net.stock.coils.length} ${net.stock.coils.length === 1 ? 'spezzone' : 'spezzoni'} · ${metric(net.stock.free)} m liberi`
    root.querySelector('#rope-stock')!.textContent = `${metric(net.stock.free)} m di corda`
    el('path').textContent = points.length ? points.map(n => pieceIdentity(n.piece).label).join(' → ') : 'Scegli i punti nell’ordine del percorso.'
    el<HTMLButtonElement>('tie').disabled = points.length < 2
    el<HTMLButtonElement>('untie').disabled = !link
    el<HTMLButtonElement>('cut').disabled = !link
    el<HTMLButtonElement>('splice').disabled = net.stock.coils.length < 2
    el<HTMLButtonElement>('add').disabled = points.length >= (kind.value === 'rope' ? 8 : 2)
    el('slack-row').hidden = kind.value === 'lashing'
  }
  function queue(points:ContactSelection[], command: () => void) {
    work().rig(Number(rigger.value),points,command)
    feedback('Lavoro di cordame assegnato.')
    refresh()
  }
  el('top').onclick=top
  el('add').onclick = () => { const n = selection(); points.push({ piece: n.piece, local: n.local.clone() }); refresh() }
  el('cancel').onclick = () => { points = []; if(work().planned(Number(rigger.value))?.kind==='rig') work().stop(Number(rigger.value)); feedback('Ordine annullato.'); refresh() }
  kind.onchange = () => { points = []; refresh() }
  active.onchange = refresh
  el('tie').onclick = () => {
    const draft = [...points], mode = kind.value === 'rope' ? 'rope' : 'lashing'
    const extra = mode === 'rope' ? slack.valueAsNumber : 0
    queue(draft,() => {
      const link = network().attach(mode,draft,extra)
      points = []
      feedback(`Collegamento ${link.id} realizzato con ${metric(link.strand.length)} m.`)
    })
  }
  el('untie').onclick = () => {
    const id = Number(active.value)
    const link=network().links.get(id)
    if (!link) return
    queue([link.nodes[0]],() => { network().release(id); feedback('Collegamento rimosso.') })
  }
  el('cut').onclick = () => {
    const link = network().links.get(Number(active.value))
    if (link) queue([link.nodes[0]],() => {
      network().release(link.id,true,link.strand.length/2)
      feedback('Corda tagliata in due spezzoni.')
    })
  }
  el('splice').onclick = () => queue([],() => feedback(network().stock.splice() ? 'Giunzione completata.' : 'Spezzoni troppo corti.'))
  refresh()
  return { refresh, reset() { points=[]; signature=''; rigger.value='0'; refresh() } }
}
