import type { Scene } from '@babylonjs/core/scene'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'

export function appearance(scene: Scene, soilBase = '#ada785') {
  const material = (name: string, color: string) => {
    const m = new StandardMaterial(name, scene)
    m.diffuseColor = Color3.FromHexString(color)
    m.specularColor = Color3.Black()
    return m
  }
  function textured(name: string, base: string, repeat: number, grain: boolean) {
    const m = material(name, '#ffffff')
    const texture = new DynamicTexture(name, 256, scene, true)
    const ctx = texture.getContext()
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 256, 256)
    let seed = 1931
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,244,218,.12)' : 'rgba(56,44,30,.12)'
      ctx.fillRect(random()*256, random()*256, 1+random()*3, grain ? 4+random()*28 : 1+random()*3)
    }
    texture.update()
    texture.uScale = texture.vScale = repeat
    m.diffuseTexture = texture
    return m
  }
  const soil=textured('Terra', soilBase, 9, false)
  const texture=soil.diffuseTexture!
  texture.wrapU=texture.wrapV=DynamicTexture.WRAP_ADDRESSMODE
  return { soil, stone: textured('Granito', '#a8afb0', 2, false),
    wood: textured('Legno', '#bb8251', 1, true), crew: material('Squadra', '#ede1c5') }
}
