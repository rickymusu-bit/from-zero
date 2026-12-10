import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Culling/ray'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { Runtime } from '../physics/runtime'
import { SimulationClock, STEP } from '../physics/clock'
import { solverStep } from '../physics/step'
import { preparePush, applicationPoint } from '../physics/push'
import type { ContactSelection } from '../physics/push'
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
  let push: ReturnType<typeof preparePush>
  let applied: { point: Vector3; force: Vector3 } | undefined
  function select(piece: RigidPiece, point: Vector3) {
    const inv = Matrix.Invert(piece.mesh.computeWorldMatrix(true))
    selection = { piece, local: Vector3.TransformCoordinates(point, inv) }
    hud.select.value = piece.spec.id
    hud.mass.textContent = format(piece.mass) + ' kg'
    hud.feedback.textContent = 'Tocca la superficie per scegliere il punto di spinta.'
    push = undefined
    applied = undefined
    hud.push.disabled = false
  }
  function bind() {
    for (const entity of [...yard.pieces, ...yard.crew]) view.shadows.addShadowCaster(entity.mesh)
    select(yard.pieces[0], yard.surfacePoint(yard.pieces[0]))
  }
  bind()
  function tick() {
    applied = undefined
    if (push) {
      const result = push.apply(STEP)
      applied = result
      if (!result || result.finished) {
        hud.feedback.textContent = result ? 'Spinta conclusa.' : 'Contatto perso. Spinta interrotta.'
        push = undefined
        hud.push.disabled = false
      } else {
        hud.feedback.textContent = push.worker + ' in spinta.'
      }
    }
    solverStep(scene, STEP)
  }
  function refresh() {
    const { piece } = selection
    hud.time.textContent = format(clock.ticks * STEP, 3) + ' s'
    hud.mode.textContent = clock.running ? 'In corso' : 'In pausa'
    hud.play.textContent = clock.running ? 'Pausa' : 'Avvia'
    hud.step.disabled = clock.running
    hud.velocity.textContent = format(piece.body.getLinearVelocity().length(), 2) + ' m/s'
    hud.weight.hidden = !hud.vectors.checked
    hud.weight.textContent = '↓ Peso ' + format(piece.mass * GRAVITY, 0) + ' N' +
      (applied ? ' · Spinta ' + format(applied.force.length(), 0) + ' N' : '')
    contact.position.copyFrom(applicationPoint(selection))
    gravity.mesh.isVisible = hud.vectors.checked
    force.mesh.isVisible = hud.vectors.checked && Boolean(applied || push)
    if (gravity.mesh.isVisible) gravity.draw(piece.mesh.position, Vector3.Down())
    if (force.mesh.isVisible) {
      const point = applicationPoint(selection)
      const worker = yard.crew.find(w => w.mesh.name === push?.worker)
      const direction = applied?.force ?? point.subtract(worker!.mesh.position)
      direction.y = 0
      force.draw(point, direction)
    }
  }
  hud.select.onchange = () => {
    const piece = yard.pieces.find(p => p.spec.id === hud.select.value)!
    select(piece, yard.surfacePoint(piece))
    refresh()
  }
  const pointer = scene.onPointerObservable.add(() => {
    const pick = scene.pick(scene.pointerX, scene.pointerY)
    const piece = yard.pieces.find(p => p.mesh === pick?.pickedMesh)
    if (piece && pick?.pickedPoint) { select(piece, pick.pickedPoint); refresh() }
  }, PointerEventTypes.POINTERTAP)
  hud.play.onclick = () => { clock.running = !clock.running; refresh() }
  hud.step.onclick = () => { if (!clock.running) clock.step(tick); refresh() }
  hud.vectors.onchange = refresh
  hud.push.onclick = () => {
    push = preparePush(yard, selection)
    hud.push.disabled = Boolean(push)
    hud.feedback.textContent = !push ? 'Punto fuori portata o coperto. Scegli un lato vicino a un lavoratore.' :
      clock.running ? push.worker + ' pronto.' : push.worker + ' pronto. Avvia o esegui un passo.'
    refresh()
  }
  hud.home.onclick = view.home
  hud.reset.onclick = () => {
    view.shadows.getShadowMap()!.renderList = []
    yard.dispose()
    yard = createYard(scene, art)
    clock = new SimulationClock()
    hud.speed.value = '1'
    bind()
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
    scene.onPointerObservable.remove(pointer)
    yard.dispose()
    runtime.dispose()
  }
}
