import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3,Color4 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Scene } from '@babylonjs/core/scene'
import { SoilGrid } from '../science/soil'
import { groundSurface } from '../terrain/surface'
import { appearance } from '../world/appearance'
import { catalog,depot,height,river,type Material,type Point } from './catalog'

export function landscape(scene:Scene,canvas:HTMLCanvasElement) {
  const grid=new SoilGrid(28,height), art=appearance(scene)
  const ground=groundSurface(scene,grid,art.soil)
  const camera=new ArcRotateCamera('Vista del pianoro',-1.6,.89,18,new Vector3(0,0,1.1),scene)
  camera.minZ=.1; camera.maxZ=160
  scene.clearColor=Color4.FromHexString('#dadbc8ff')
  scene.fogMode=3;scene.fogStart=25;scene.fogEnd=78;scene.fogColor=Color3.FromHexString('#d8d8ba')
  const sky=new HemisphericLight('Luce diffusa',Vector3.Up(),scene)
  sky.intensity=.74;sky.groundColor=Color3.FromHexString('#9f8262')
  const sun=new DirectionalLight('Sole',new Vector3(.65,-1,.54),scene)
  sun.position=new Vector3(-16,25,-12);sun.intensity=.9;sun.diffuse=Color3.FromHexString('#ffebc5')
  const shadows=new ShadowGenerator(1024,sun)
  shadows.usePercentageCloserFiltering=true;shadows.bias=.001
  let seed=873
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const swatch=(name:string,hex:string)=>{
    const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=Color3.Black();return m
  }
  const ochre=swatch('Terra asciutta','#ac7959'), straw=swatch('Canne','#c39b49'), bark=swatch('Corteccia','#71523a')
  const grass=swatch('Erba','#8f9959'),stone=swatch('Ciottoli','#abb09a')
  const leaf=['#77844e','#626f41','#889354','#546540'].map(h=>swatch('Chioma',h))
  const ghost=swatch('Sagoma','#fdcc6c');ghost.emissiveColor.set(.22,.13,.025);ghost.alpha=.78
  const refused=swatch('Posizione impraticabile','#aa4b37');refused.alpha=.8
  const marked=swatch('Progetto','#e4bf79'),water=swatch('Acqua','#4c7b76')
  water.disableLighting=true;water.emissiveColor=Color3.FromHexString('#497671')
  const terrain=ground.tiles.map(t=>t.mesh)
  const coords=(x:number,z:number,dy=0)=>new Vector3(x,grid.surface(x,z)+dy,z)
  function tint(mesh:Mesh) {
    const pos=mesh.getVerticesData(VertexBuffer.PositionKind)!,colors:number[]=[]
    for(let i=0;i<pos.length;i+=3) {
      const x=pos[i]+mesh.position.x,z=pos[i+2]+mesh.position.z,bank=Math.abs(x-river(z))
      const trail=Math.exp(-((z-1.7*Math.sin(x*.32)+1.2)**2)/3.2)
      const glade=Math.exp(-((x+.7)**2+(z-.2)**2)/34)
      const dirt=Math.max(trail*.74,glade*.87,Math.max(0,1-Math.abs(bank-1.9)))
      const wave=.06*Math.sin(1.7*x+.9*z)+.045*Math.sin(2.4*z-.2*x)+rand()*.035
      colors.push(.63+dirt*.34+wave,.73+dirt*.10+wave,.43+dirt*.19+wave,1)
    }
    mesh.setVerticesData(VertexBuffer.ColorKind,colors)
  }
  terrain.forEach(tint)
  const outer=MeshBuilder.CreateGround('Collines',{width:120,height:120,subdivisions:120,updatable:true},scene)
  const vp=outer.getVerticesData(VertexBuffer.PositionKind)!
  for(let i=0;i<vp.length;i+=3) {
    const x=vp[i],z=vp[i+2], edge=Math.max(Math.abs(x),Math.abs(z))
    vp[i+1]=height(x,z)+Math.max(0,edge-14)*(.15+.12*Math.sin(x*.22)+.04*Math.sin(z*.4))

  }
  const outerIndices=outer.getIndices()!,rim:number[]=[]
  for(let i=0;i<outerIndices.length;i+=3){
    const tri=[outerIndices[i],outerIndices[i+1],outerIndices[i+2]]
    if(tri.some(k=>Math.max(Math.abs(vp[3*k]),Math.abs(vp[3*k+2]))>14))rim.push(...tri)
  }
  outer.setIndices(rim)
  const uv=outer.getVerticesData(VertexBuffer.UVKind)!
  for(let i=0;i<vp.length/3;i++){uv[i*2]=vp[i*3]/grid.size;uv[i*2+1]=vp[i*3+2]/grid.size}
  outer.updateVerticesData(VertexBuffer.UVKind,uv)
  outer.updateVerticesData(VertexBuffer.PositionKind,vp,true);outer.createNormals(true)
  outer.material=art.soil;outer.isPickable=false;outer.receiveShadows=true;tint(outer)
  const strip=MeshBuilder.CreateRibbon('Ruscello',{pathArray:[-1,1].map(side=>Array.from({length:111},(_,i)=>{
    const z=i*.52-28;return new Vector3(river(z)+side*1.35,-.34,z)
  })),sideOrientation:Mesh.DOUBLESIDE},scene)
  strip.material=water;strip.isPickable=false
  const ripples:Vector3[][]=[]
  for(let i=0;i<145;i++){
    const z=rand()*32-16,x=river(z)+(rand()-.5)*2
    ripples.push([new Vector3(x,-.328,z),new Vector3(x+.03,-.328,z+.25+rand()*.45)])
  }
  const glints=MeshBuilder.CreateLineSystem('Riflessi',{lines:ripples},scene);glints.color=Color3.FromHexString('#80a49a');glints.alpha=.45;glints.isPickable=false
  function rod(a:Vector3,b:Vector3,r:number,end:number,material:StandardMaterial) {
    const v=b.subtract(a),m=MeshBuilder.CreateCylinder('Legno',{height:v.length(),diameterBottom:r*2,diameterTop:end*2,tessellation:9},scene)
    m.position.copyFrom(Vector3.Center(a,b))
    // Align the cylinder's local Y axis with the full 3D segment.
    m.setDirection(v,0,Math.PI/2,0)
    m.material=material;return m
  }
  const scenery:Mesh[]=[]
  function clump(pos:Vector3,scale:Vector3,mat:StandardMaterial) {
    const m=MeshBuilder.CreateIcoSphere('Volume',{radius:1,subdivisions:2,flat:false},scene)
    m.position.copyFrom(pos);m.scaling.copyFrom(scale);m.rotation.y=rand()*6.28;m.material=mat;return m
  }
  for(let i=0;i<70;i++){
    const x=rand()*66-33,z=rand()*48-6
    if(Math.hypot(x*.98,z*.86)<11 || Math.abs(x-river(z))<2.1)continue
    const base=height(x,z)+Math.max(0,Math.max(Math.abs(x),Math.abs(z))-14)*(.15+.12*Math.sin(x*.22)+.04*Math.sin(z*.4))
    const h=2+rand()*2.2
    scenery.push(rod(new Vector3(x,base-.17,z),new Vector3(x+.13,base+h,z),h*.052,h*.028,bark))
    for(let k=0;k<8;k++) {
      const angle=k*2.4,spread=k===0?0:h*.28
      const center=new Vector3(x+spread*Math.cos(angle),base+h+(k===0?.8:rand()*.5),z+spread*Math.sin(angle))
      if(k%2===1)scenery.push(rod(new Vector3(x,base+h*.68,z),center,h*.037,.035,bark))
      scenery.push(clump(center,new Vector3(h*.42,h*.37,h*.41),leaf[k%4]))
    }
  }
  for(let i=0;i<310;i++){
    const x=rand()*28-14,z=rand()*28-14,bank=Math.abs(x-river(z))
    if(bank<1.6 || (Math.abs(x)<4 && Math.abs(z)<3.4)) continue
    const s=.03+rand()*.12
    if(i%4===0)scenery.push(clump(coords(x,z,s*.2),new Vector3(s*2,s*.8,s*1.5),stone))
    else for(let j=0;j<3;j++)scenery.push(rod(coords(x+j*.045,z),coords(x+.04+j*.06,z+.035,.13+rand()*.20),.018,0,grass))
  }
  // Batch static scenery by material, keeping the interactive stock separate.
  for(const mat of [grass,stone,bark,...leaf]){
    const meshes=scenery.filter(m=>m.material===mat)
    if(!meshes.length)continue
    const batch=Mesh.MergeMeshes(meshes,true,true)!
    batch.isPickable=false;batch.receiveShadows=true;shadows.addShadowCaster(batch)
  }
  function model(id:Material,p:Point,angle=0,draft=false) {
    const {length:L,width:w}=catalog[id],pieces:Mesh[]=[]
    const color=draft?ghost:id==='pole'?art.wood:id==='clay'?ochre:id==='reeds'?straw:bark
    if(id==='clay') {
      for(let i=0;i<4;i++)pieces.push(clump(new Vector3((i%2-.5)*.24,.12+(i===3?.12:0),(i%3-1)*.12),new Vector3(.21,.16,.17),color))
    } else {
      const n=id==='pole'?1:id==='reeds'?14:8,r=id==='pole'?w/2:w/9
      for(let k=0;k<n;k++){
        const a=k*2.4,off=w*.32*Math.sqrt(k/n),y=id==='pole'?r:w*.49+Math.sin(a)*off,z=Math.cos(a)*off
        pieces.push(rod(new Vector3(-L/2,y,z),new Vector3(L/2-(k%3)*.035,y+.018,z+(k%4)*.009),r,r*.86,color))
      }
    }
    const mesh=Mesh.MergeMeshes(pieces,true,true)!
    mesh.name=catalog[id].name;mesh.position.copyFrom(coords(p.x,p.z,.015));mesh.rotation.y=angle
    mesh.isPickable=!draft;mesh.metadata={material:id}
    if(!draft)shadows.addShadowCaster(mesh)
    mesh.computeWorldMatrix(true);return mesh
  }
  const stock:Mesh[]=[]
  for(let k=0;k<3;k++)stock.push(model('pole',{x:depot.x+(k%2)*.19,z:depot.z+k*.30},-.24))
  stock.push(model('reeds',{x:-3.3,z:1.8},.2),model('clay',{x:-4.6,z:1.65}),model('twigs',{x:-3.7,z:2.4},.2))
  const footprint=(p:Point,q:Point)=>[p,{x:p.x,z:q.z},q,{x:q.x,z:p.z},p]
  const line=(points:Vector3[],gold=true)=>{
    const m=MeshBuilder.CreateLines('Traccia',{points},scene);m.color=Color3.FromHexString(gold?'#ffda82':'#9e5633');m.isPickable=false;m.renderingGroupId=1;return m
  }
  function outline(a:Point,b:Point){
    const corners=footprint(a,b),points:Vector3[]=[]
    for(let i=0;i<4;i++)for(let j=0;j<12;j++){
      const t=j/12;points.push(coords(corners[i].x*(1-t)+corners[i+1].x*t,corners[i].z*(1-t)+corners[i+1].z*t,.04))
    }
    return line([...points,points[0]])
  }
  function pin(p:Vector3) {
    const m=MeshBuilder.CreateSphere('Punto di attacco',{diameter:.24,segments:12},scene)
    m.position.copyFrom(p);m.material=marked;m.isPickable=false;return m
  }
  function pick(e:PointerEvent,poles=false){
    const rect=canvas.getBoundingClientRect()
    const x=e.clientX-rect.left,y=e.clientY-rect.top
    const cast=(dx:number,dy:number)=>scene.pick(x+dx,y+dy,m=>m.name==='Suolo' || (poles && m.isPickable && !!m.metadata?.material))
    const hit=cast(0,0)
    if(!poles || hit?.pickedMesh?.metadata?.material==='pole')return hit
    // A finger covers several pixels. Keep the actual visible surface hit of
    // the nearest sampled ray, including ground and other lots as occluders.
    if(e.pointerType==='touch'){
      for(const radius of [3,6,9,12])for(let i=0;i<8;i++){
        const theta=i*Math.PI/4,nearby=cast(radius*Math.cos(theta),radius*Math.sin(theta))
        if(nearby?.pickedMesh?.metadata?.material==='pole')return nearby
      }
    }
    return null
  }
  return {camera,grid,coords,model,outline,pin,stock,pick,refused,dispose:ground.dispose}
}
