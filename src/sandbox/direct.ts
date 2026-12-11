import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import type { PickingInfo } from '@babylonjs/core/Collisions/pickingInfo'
import type { Scene } from '@babylonjs/core/scene'
import type { Part } from './project'
import { tuple } from './structure'

// Claim the gesture before the orbit camera sees the initial press. Empty
// space and the other tools retain Babylon's native picking and navigation.
export function objectGestures(scene:Scene,canvas:HTMLCanvasElement,enabled:()=>boolean,
  grabbing:()=>boolean,tap:(hit:PickingInfo|null)=>void,select:(id:string)=>Part|undefined, move:(p:Part,finished:boolean)=>void, cancel:()=>void) {
  let drag:{pointer:number; x:number; y:number; point:Vector3; plane:Plane; part:Part; moved:boolean}|undefined
  let press:{pointer:number;x:number;y:number}|undefined
  const ray = (e:PointerEvent) => {
    const rect=canvas.getBoundingClientRect()
    return scene.createPickingRay(e.clientX-rect.left,e.clientY-rect.top,Matrix.Identity(),scene.activeCamera)
  }
  function consume(e:PointerEvent) {e.stopImmediatePropagation();e.preventDefault()}
  function down(e:PointerEvent) {
    if(!e.isPrimary)press=undefined
    if(drag){consume(e);return}
    if(e.button!==0||!e.isPrimary||!enabled())return
    const hit=scene.pickWithRay(ray(e))
    const id=hit?.pickedMesh?.metadata?.part
    if(!id||!hit?.pickedPoint||!grabbing()){
      press={pointer:e.pointerId,x:e.clientX,y:e.clientY}
      return
    }
    const part=select(id)
    if(!part)return
    consume(e);canvas.setPointerCapture(e.pointerId)
    drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,point:hit.pickedPoint.clone(),
      plane:Plane.FromPositionAndNormal(hit.pickedPoint,Vector3.Up()),part,moved:false}
  }
  function update(e:PointerEvent,finished=false) {
    if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press=undefined
    if(!drag||e.pointerId!==drag.pointer)return
    consume(e)
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true
    const line=ray(e), t=line.intersectsPlane(drag.plane)
    if(drag.moved&&t!==null) {
      const shift=line.origin.add(line.direction.scale(t)).subtract(drag.point)
      move({...drag.part,position:tuple(Vector3.FromArray(drag.part.position).add(shift))},finished)
    } else if(finished&&drag.moved)cancel()
  }
  function end(e:PointerEvent) {
    if(press?.pointer===e.pointerId){
      const simple=Math.hypot(e.clientX-press.x,e.clientY-press.y)<=5
      press=undefined
      if(simple&&enabled())tap(scene.pickWithRay(ray(e)))
      return
    }
    if(!drag||e.pointerId!==drag.pointer)return
    update(e,true);drag=undefined
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
  }
  function abort(e:PointerEvent) {
    if(press?.pointer===e.pointerId)press=undefined
    if(!drag||e.pointerId!==drag.pointer)return
    drag=undefined;cancel()
  }
  canvas.addEventListener('pointerdown',down,true)
  canvas.addEventListener('pointermove',update,true)
  canvas.addEventListener('pointerup',end,true)
  canvas.addEventListener('pointercancel',abort,true)
  canvas.addEventListener('lostpointercapture',abort,true)
  function interrupt(){
    const active=drag;drag=undefined;press=undefined
    if(!active)return
    if(canvas.hasPointerCapture(active.pointer))canvas.releasePointerCapture(active.pointer)
    if(active.moved)cancel()
  }
  return {cancel:interrupt,dispose(){interrupt();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',update,true)
    canvas.removeEventListener('pointerup',end,true);canvas.removeEventListener('pointercancel',abort,true)
    canvas.removeEventListener('lostpointercapture',abort,true)}}
}
