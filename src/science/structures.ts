import { G } from './statics'

export function spanLoads(length: number, massPerMeter: number, pointMass: number, position: number) {
  const x = Math.max(0, Math.min(length, position))
  const w = massPerMeter * G
  const p = pointMass * G
  const left = w * length / 2 + p * (length - x) / length
  const right = w * length + p - left
  const momentAt = (s: number) => left * s - w * s * s / 2 - p * Math.max(0, s - x)
  const peaks = [x, 0, length]
  if (w > 0) peaks.push(Math.max(0, Math.min(x, left / w)), Math.max(x, Math.min(length, (left - p) / w)))
  return { left, right, moment: Math.max(...peaks.map(momentAt)) }
}
