import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'

// Periodic growth rings keep the grain continuous when a face repeats its UVs.
export function timberFinish(material:StandardMaterial) {
  const texture=material.diffuseTexture as DynamicTexture
  const ctx=texture.getContext(), {width,height}=texture.getSize()
  const pixels=ctx.getImageData(0,0,width,height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width*2*Math.PI,v=y/height*2*Math.PI
    const ring=v*9+.65*Math.sin(u)+.30*Math.sin(2*u+v)+.15*Math.sin(4*u-2*v)
    const latewood=((1+Math.cos(ring))/2)**6
    const fiber=Math.sin(v*53+.8*Math.sin(u*3))*.055
    const shade=1-.23*latewood+fiber
    const i=4*(x+y*width)
    pixels.data[i]=203*shade;pixels.data[i+1]=147*shade;pixels.data[i+2]=86*shade;pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  texture.update()
}
