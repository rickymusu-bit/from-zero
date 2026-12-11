import { GizmoManager } from '@babylonjs/core/Gizmos/gizmoManager'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

export function handles(scene:Scene,changed:(mesh:Mesh)=>void) {
  let manager:GizmoManager|undefined,mesh:Mesh|undefined
  let moveHook=false,rotateHook=false
  const finish=()=>{if(mesh)changed(mesh)}
  return {
    attach(target:Mesh|undefined,mode:string,snap:number) {
      mesh=target
      if(!target||mode==='none'){manager?.attachToMesh(null);return}
      manager??=new GizmoManager(scene)
      manager.usePointerToAttachGizmos=false
      manager.positionGizmoEnabled=mode==='move'
      manager.rotationGizmoEnabled=mode==='rotate'
      const move=manager.gizmos.positionGizmo,rotate=manager.gizmos.rotationGizmo
      if(move&&!moveHook){move.updateGizmoRotationToMatchAttachedMesh=false;move.onDragEndObservable.add(finish);moveHook=true}
      if(rotate){
        rotate.snapDistance=snap*Math.PI/180
        if(!rotateHook){rotate.onDragEndObservable.add(finish);rotateHook=true}
      }
      manager.attachToMesh(target)
    },
    dispose(){manager?.dispose()},
  }
}
