import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformTool } from './transform-gesture'

const axes = [Vector3.Right(), Vector3.Up(), Vector3.Forward()]
const colors = ['#ff887b', '#a8ed83', '#87caff']

export const axisGuideMarkup = `<svg id="pieceGuides" hidden aria-label="Guide degli assi" role="img">
  ${axes.map((_, i) => `<g style="color:${colors[i]}"><path/><text>${'XYZ'[i]}</text></g>`).join('')}
</svg>`

export function drawAxisGuides(svg: SVGSVGElement, scene: Scene, mesh: Mesh, tool: TransformTool, canvas: HTMLCanvasElement) {
  const camera = scene.activeCamera!
  const viewport = camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight)
  const project = (point: Vector3) => Vector3.Project(point, Matrix.IdentityReadOnly, scene.getTransformMatrix(), viewport)
  const distance = Math.max(1, Vector3.Distance(camera.position, mesh.position))
  const length = Math.max(1.05, mesh.getBoundingInfo().boundingSphere.radiusWorld + .32, distance * .095)
  const axis = tool.axis
  Array.from(svg.querySelectorAll('g')).forEach((group, i) => {
    const direction = tool.mode === 'size' && mesh.rotationQuaternion
      ? axes[i].applyRotationQuaternion(mesh.rotationQuaternion)
      : axes[i]
    const circle = tool.mode === 'turn'
    const a = axes[(i + 1) % 3], b = axes[(i + 2) % 3]
    const points = circle ? Array.from({length: 49}, (_, j) => {
      const t = j * Math.PI / 24
      return mesh.position.add(a.scale(length * Math.cos(t))).add(b.scale(length * Math.sin(t)))
    }) : [mesh.position.subtract(direction.scale(length * .6)), mesh.position.add(direction.scale(length))]
    const projected = points.map(project)
    const label = project(mesh.position.add(direction.scale(length * (circle ? 1.15 : 1.07))))
    group.style.display = projected.some(p => p.z < 0 || p.z > 1 || !Number.isFinite(p.x + p.y)) ? 'none' : ''
    group.style.opacity = axis === null || i === axis ? '1' : '.28'
    group.querySelector('path')!.setAttribute('d', projected.map((p,j) => `${j ? 'L' : 'M'}${p.x},${p.y}`).join(' '))
    const text = group.querySelector('text')!
    text.setAttribute('x', String(label.x))
    text.setAttribute('y', String(label.y))
  })
}
