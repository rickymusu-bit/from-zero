import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import type { Part } from './project'
import { tuple } from './structure'

export type TransformMode = 'move'|'turn'|'size'
export interface TransformTool { mode:TransformMode; axis:number|null }
type Point = {x:number;y:number}
function sample(points:Map<number,Point>) {
  const [a,b]=points.values()
  if(!b)return {...a,span:0,angle:0}
  const dx=b.x-a.x,dy=b.y-a.y
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)}
}
const units=[Vector3.Right(),Vector3.Up(),Vector3.Forward()]

export function transformGestures(canvas:HTMLCanvasElement,grips:HTMLElement,camera:ArcRotateCamera,editor:{
  tool:()=>TransformTool|undefined; current:()=>Part|undefined
  preview:(original:Part,next:Part,mode:TransformMode)=>void
  finish:(original:Part,next:Part,mode:TransformMode)=>void
  restore:(original:Part)=>void; tap:(point:Point)=>void
}) {
  const points=new Map<number,Point>()
  let session:{tool:TransformTool; original:Part; base:Part; next:Part; start:ReturnType<typeof sample>
    right:Vector3; forward:Vector3; sight:Vector3; metres:number; moved:boolean; multi:boolean; corner?:Point}|undefined
  function rebase(){
    if(!session)return
    session.base=session.next
    session.start=sample(points)
  }
  function consume(e:PointerEvent){e.preventDefault();e.stopImmediatePropagation()}
  function down(e:PointerEvent){
    const tool=editor.tool(),original=editor.current()
    if(!tool||!original||e.button!==0)return
    consume(e)
    if(points.size===2)return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.setPointerCapture(e.pointerId)
    if(session){session.multi=true;session.corner=undefined;rebase();return}
    const sight=camera.getForwardRay().direction.normalizeToNew()
    const forward=new Vector3(sight.x,0,sight.z).normalize()
    const depth=Vector3.Dot(Vector3.FromArray(original.position).subtract(camera.position),sight)
    const metres=2*Math.max(camera.minZ,depth)*Math.tan(camera.fov/2)/canvas.clientHeight
    const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-corner]')
    const bounds=grips.getBoundingClientRect()
    session={original,base:original,next:original,tool,start:sample(points),forward,sight,
      right:Vector3.Cross(Vector3.Up(),forward),metres,moved:false,multi:false,
      corner:handle?{x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2}:undefined}
  }
  function update(e:PointerEvent){
    const s=session
    if(!s||!points.has(e.pointerId))return
    consume(e);points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const now=sample(points),dx=now.x-s.start.x,dy=now.y-s.start.y
    const pair=points.size===2,twist=now.angle-s.start.angle
    if(!s.moved&&Math.max(Math.hypot(dx,dy),Math.abs(now.span-s.start.span),
      pair?Math.abs(Math.sin(twist/2))*now.span:0)<3)return
    s.moved=true
    const {base,tool}=s,next=structuredClone(base),axis=tool.axis
    if(tool.mode==='move'){
      let shift:Vector3
      if(axis!==null)shift=units[axis].scale((dx-dy)*s.metres)
      else shift=s.right.scale(dx*s.metres).add((pair?s.forward:Vector3.Up()).scale(-dy*s.metres))
      next.position=tuple(Vector3.FromArray(base.position).add(shift))
    }else if(tool.mode==='turn'){
      const sensitivity=Math.PI/180
      const delta=axis!==null?Quaternion.RotationAxis(units[axis],(dx-dy)*sensitivity):
        pair?Quaternion.RotationAxis(s.sight,-twist):
        Quaternion.RotationAxis(Vector3.Up(),dx*sensitivity).multiply(Quaternion.RotationAxis(s.right,dy*sensitivity))
      const q=Quaternion.FromEulerVector(Vector3.FromArray(base.angles).scale(sensitivity))
      next.angles=tuple(delta.multiply(q).toEulerAngles().scale(1/sensitivity))
    }else{
      let factor=Math.exp((dx-dy)/140)
      if(s.corner)factor=Math.hypot(now.x-s.corner.x,now.y-s.corner.y)/
        Math.max(1,Math.hypot(s.start.x-s.corner.x,s.start.y-s.corner.y))
      else if(pair)factor=now.span/Math.max(1,s.start.span)
      for(const i of [0,1,2]){
        if(axis===null||axis===i||base.shape==='sphere'||base.shape!=='box'&&axis===0&&i===2)
          next.size[i]=base.size[i]*factor
      }
    }
    s.next=next
    editor.preview(s.original,next,tool.mode)
  }
  function reset(){
    session=undefined
    const ids=[...points.keys()];points.clear()
    for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
  }
  function cancel(){
    const original=session?.original
    reset();if(original)editor.restore(original)
  }
  function up(e:PointerEvent){
    const s=session
    if(!s||!points.has(e.pointerId))return
    update(e);points.delete(e.pointerId)
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
    if(points.size){rebase();return}
    reset()
    if(s.moved)editor.finish(s.original,s.next,s.tool.mode)
    else if(!s.multi&&!s.corner)editor.tap(e)
  }
  const interrupted=(e:PointerEvent)=>{if(points.has(e.pointerId))cancel()}
  const hidden=()=>{if(document.hidden)cancel()}
  const listeners=new AbortController(), options={capture:true,signal:listeners.signal}
  canvas.addEventListener('pointerdown',down,options);grips.addEventListener('pointerdown',down,options)
  canvas.addEventListener('pointermove',update,options);canvas.addEventListener('pointerup',up,options)
  canvas.addEventListener('pointercancel',interrupted,options);canvas.addEventListener('lostpointercapture',interrupted,options)
  window.addEventListener('blur',cancel,{signal:listeners.signal})
  document.addEventListener('visibilitychange',hidden,{signal:listeners.signal})
  return {cancel,dispose(){cancel();listeners.abort()}}
}
