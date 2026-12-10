import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { colors } from '../content/catalog'
import type { WheelConfig } from '../science/energy'
import type { Art } from './art'
import { vector } from './art'
import type { Point } from '../construction/blueprint'

export function wheelMesh(art: Art, config: WheelConfig, at: Point, scale = 1) {
  const root = new TransformNode('ruota-idraulica', art.scene)
  root.position.copyFrom(vector(at))
  root.scaling.setAll(scale)
  const r = config.radius
  art.piece('corona', 'disc', [r * 1.64, r * 1.64, 0.105], [0, 0, 0], colors.wood).parent = root
  art.piece('mozzo', 'disc', [r * 0.54, r * 0.54, 0.18], [0, 0, 0], colors.brass).parent = root
  for (let index = 0; index < config.count; index++) {
    const theta = index * 2 * Math.PI / config.count
    const blade = art.box('pala', [0.049, 0.038, config.blade > 0.9 ? 0.183 : 0.144],
      [r * 0.89 * Math.cos(theta), r * 0.89 * Math.sin(theta), 0], colors.oak)
    blade.rotation.z = theta + Math.PI / 2
    blade.parent = root
  }
  return root
}

export function gearMesh(art: Art, radius: number, teeth: number, at: Point) {
  const root = new TransformNode('ingranaggio', art.scene)
  root.position.copyFrom(vector(at))
  art.piece('disco', 'disc', [radius * 2, radius * 2, 0.11], [0, 0, 0], colors.brass).parent = root
  art.piece('albero', 'disc', [radius * 0.6, radius * 0.6, 0.19], [0, 0, 0], colors.metal).parent = root
  for (let index = 0; index < teeth; index++) {
    const theta = index * 2 * Math.PI / teeth
    const tooth = art.box('dente', [0.047, 0.047, 0.115],
      [radius * Math.cos(theta), radius * Math.sin(theta), 0], colors.brass)
    tooth.rotation.z = theta
    tooth.parent = root
  }
  return root
}
