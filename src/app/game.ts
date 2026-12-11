import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Culling/ray'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { Runtime } from '../physics/runtime'
import { SimulationClock, STEP } from '../physics/clock'
import { teamTools } from '../ui/team'
import { applicationPoint } from '../physics/push'
import type { ContactSelection } from '../physics/push'
import { terrainTools } from '../ui/terrain'
import { connectionTools } from '../ui/connections'
import { pieceIdentity } from '../world/rigid-piece'
import { yardHud } from '../ui/yard-hud'
import { createYard } from '../world/yard'
import { appearance } from '../world/appearance'
import { vectorGlyph, yardView } from '../world/view'
import type { RigidPiece } from '../world/rigid-piece'
import { GRAVITY } from '../science/units'

const format = (n: number, digits = 1) => n.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export function play(runtime: Runtime, canvas: HTMLCanvasElement, ui: HTMLElement) {
  const { scene } = runtime
  const hud = yardHud(ui)
  const art = appearance(scene)
  const view = yardView(scene, canvas)
  const gravity = vectorGlyph(scene, 'Peso', '#ffe095')
  const force = vectorGlyph(scene, 'Spinta', '#8cf4e4')
  const contact = MeshBuilder.CreateSphere('Punto di applicazione', { diameter: 0.065, segments: 8 }, scene)
  contact.isPickable = false
  contact.renderingGroupId = 1
  const ink = new StandardMaterial('Punto', scene)
  ink.emissiveColor = Color3.FromHexString('#90ffe9')
  contact.material = ink
  let clock = new SimulationClock()
  let yard = createYard(scene, art)
  let selection: ContactSelection
  function select(piece: RigidPiece, point: Vector3) {
    const inv = Matrix.Invert(piece.mesh.computeWorldMatrix(true))
    selection = { piece, local: Vector3.TransformCoordinates(point, inv) }
    hud.select.value = pieceIdentity(piece).id
    hud.mass.textContent = format(pieceIdentity(piece).mass) + ' kg'
    hud.feedback.textContent = 'Tocca la superficie per scegliere il punto di spinta.'
    hud.push.disabled = false
  }
  function bind() {
    for (const entity of [...yard.pieces, ...yard.crew]) view.shadows.addShadowCaster(entity.mesh)
    select(yard.pieces[0], yard.surfacePoint(yard.pieces[0]))
  }
  bind()
  const feedback = (message: string) => { hud.feedback.textContent = message }
  const tools = connectionTools(ui, () => selection, () => yard.connections, () => yard.works, () => {
    const piece = selection.piece
    const pos = piece.mesh.position
    const hit = yard.solver.raycast(pos.add(new Vector3(0,8,0)), pos)
    if (hit.body !== piece.body) { feedback('La superficie superiore è coperta.'); return }
    select(piece,hit.hitPointWorld)
    refresh()
  }, feedback)
  const toolbox=ui.querySelector<HTMLElement>('.site-tools')!
  const earth=terrainTools(toolbox,scene,()=>yard,()=>selection.piece,feedback)
  const team=teamTools(toolbox,()=>yard,()=>selection,(piece,point)=>{select(piece,point); refresh()},feedback)
  let inventoryRevision = -1
  function inventory() {
    if (inventoryRevision === yard.revision) return
    inventoryRevision = yard.revision
    const entries = new Map(yard.pieces.map(p => [pieceIdentity(p).id, pieceIdentity(p)]))
    const fragments = yard.pieces.filter(p => p.spec.geometry.kind === 'wood' && !p.assembly).length
    hud.wood.textContent = (entries.size-1-fragments) + ' pali' + (fragments ? ` · ${fragments} frammenti` : '')
    hud.select.replaceChildren(...[...entries.values()].map(item => new Option(item.label,item.id)))
    hud.select.value = pieceIdentity(selection.piece).id
    hud.mass.textContent = format(pieceIdentity(selection.piece).mass) + ' kg'
  }
  function tick() {
    if (yard.terminal) return
    yard.step(STEP,feedback)
    if (yard.terminal) { clock.running = false; feedback(yard.terminal + ' Ricomincia il cantiere.') }
  }
  function refresh() {
    inventory()
    tools.refresh()
    earth.refresh()
    team.refresh()
    const applied=yard.works.applied.find(a=>a.selection.piece===selection.piece)
    hud.push.disabled=!!yard.terminal
    const { piece } = selection
    hud.time.textContent = format(clock.ticks * STEP, 3) + ' s'
    hud.mode.textContent = clock.running ? 'In corso' : 'In pausa'
    hud.play.textContent = clock.running ? 'Pausa' : 'Avvia'
    hud.play.disabled = !!yard.terminal
    hud.step.disabled = clock.running || !!yard.terminal
    const member = yard.members.get(piece)
    const velocity = member?.intact ? Vector3.Center(member.parts[0].body.getLinearVelocity(),member.parts[1].body.getLinearVelocity()) : piece.body.getLinearVelocity()
    hud.velocity.textContent = format(velocity.length(), 2) + ' m/s'
    hud.weight.hidden = !hud.vectors.checked
    hud.weight.textContent = '↓ Peso ' + format(pieceIdentity(piece).mass * GRAVITY, 0) + ' N' +
      (applied ? ' · Spinta ' + format(applied.force.length(), 0) + ' N' : '')
    hud.section.hidden = !hud.vectors.checked || !member
    if (member) hud.section.textContent = member.intact ?
      `Sezione centrale · assiale ${format(member.reading.axial,0)} N · flessione ${format(member.reading.bending,1)} N·m · ${format(100*member.reading.utilization,0)}%` : 'Frammento · sezione ceduta'
    if (yard.terminal) feedback(yard.terminal + ' Ricomincia il cantiere.')
    contact.position.copyFrom(applicationPoint(selection))
    gravity.mesh.isVisible = hud.vectors.checked
    force.mesh.isVisible = hud.vectors.checked && Boolean(applied)
    if (gravity.mesh.isVisible) gravity.draw(member?.intact ? Vector3.Center(member.parts[0].mesh.position,member.parts[1].mesh.position) : piece.mesh.position, Vector3.Down())
    if (force.mesh.isVisible) {
      const point = applicationPoint(applied!.selection)
      force.draw(point,applied!.force)
    }
  }
  hud.select.onchange = () => {
    const piece = yard.representative(hud.select.value)
    select(piece, yard.surfacePoint(piece))
    refresh()
  }
  const pointer = scene.onPointerObservable.add(() => {
    const pick = scene.pick(scene.pointerX, scene.pointerY)
    const piece = yard.pieces.find(p => p.mesh === pick?.pickedMesh)
    if (pick?.pickedPoint && pick.pickedMesh?.name==='Suolo') {
      earth.pick(pick.pickedPoint.x,pick.pickedPoint.z);team.pick(pick.pickedPoint.x,pick.pickedPoint.z)
    }
    const worker=yard.crew.findIndex(w=>w.mesh===pick?.pickedMesh)
    if (worker>=0) team.worker(worker)
    if (piece && pick?.pickedPoint) { select(piece, pick.pickedPoint); refresh() }
  }, PointerEventTypes.POINTERTAP)
  hud.play.onclick = () => { clock.running = !clock.running; refresh() }
  hud.step.onclick = () => { if (!clock.running) clock.step(tick); refresh() }
  hud.vectors.onchange = refresh
  hud.push.onclick = () => {
    try {
      const i=yard.works.quickPush(selection)
      feedback(yard.crew[i].mesh.name+' pronto. Avvia o esegui un passo.')
    } catch (e) {feedback(e instanceof Error?e.message:'Punto fuori portata.')}
    refresh()
  }
  hud.home.onclick = view.home
  hud.reset.onclick = () => {
    view.shadows.getShadowMap()!.renderList = []
    yard.dispose()
    yard = createYard(scene, art)
    clock = new SimulationClock()
    hud.speed.value = '1'
    inventoryRevision = -1
    tools.reset()
    bind()
    earth.reset()
    team.reset()
    view.home()
    refresh()
  }
  refresh()
  runtime.run(elapsed => {
    const before = clock.ticks
    clock.advance(elapsed, Number(hud.speed.value), tick)
    if (clock.ticks !== before) refresh()
  })
  return () => {
    earth.dispose()
    scene.onPointerObservable.remove(pointer)
    yard.dispose()
    runtime.dispose()
  }
}
