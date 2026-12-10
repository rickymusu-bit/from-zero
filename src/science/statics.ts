export interface Load {
  mass: number
  arm: number
}

export const G = 9.81

export function signedMoment(loads: readonly Load[]) {
  return loads.reduce((moment, load) => moment + G * load.mass * load.arm, 0)
}

export function massFromMoments(known: readonly Load[], arm: number) {
  return Math.abs(signedMoment(known)) / (G * Math.abs(arm))
}

export function liftModel(long: number, short: number, efficiency: number, force: number, height: number) {
  const ratio = long / short
  return { ratio, forceOut: efficiency * ratio * force, handleTravel: ratio * height, workIn: ratio * force * height }
}

export function stabilityElapsed(passes: boolean, previous: number, dt: number) {
  return passes ? previous + dt : 0
}

export function combinedMass(items: readonly { weight: number; x: number; y: number; size: readonly [number, number, number] }[]) {
  const mass = items.reduce((sum, item) => sum + item.weight, 0)
  const centerX = items.reduce((sum, item) => sum + item.weight * item.x, 0) / mass
  const centerY = items.reduce((sum, item) => sum + item.weight * item.y, 0) / mass
  let ix = 0
  let iy = 0
  let iz = 0
  for (const item of items) {
    const [w, h, d] = item.size
    ix += item.weight * ((h * h + d * d) / 12 + (item.y - centerY) ** 2)
    iy += item.weight * ((w * w + d * d) / 12 + (item.x - centerX) ** 2)
    iz += item.weight * ((w * w + h * h) / 12 + (item.y - centerY) ** 2 + (item.x - centerX) ** 2)
  }
  return { mass, centerX, centerY, ix, iy, iz }
}
