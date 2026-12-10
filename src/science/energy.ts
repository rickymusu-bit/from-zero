import { G } from './statics'

export interface WheelConfig {
  radius: number
  count: number
  blade: number
  depth: number
}

export interface Flow {
  density: number
  flow: number
  head: number
}

export function powerBudget(config: WheelConfig, flow: Flow) {
  const available = flow.density * G * Math.max(flow.flow, 0) * Math.max(flow.head, 0)
  const fraction = Math.max(0, Math.min(1, config.count / 8 * config.blade * Math.min(1, config.depth / 0.25)))
  const efficiency = 0.25 * fraction
  const limit = efficiency * available
  const free = limit > 0 ? 0.85 * Math.sqrt(2 * G * flow.head) / config.radius : 0
  const nominal = 7.9 * (config.radius / 0.16) * fraction
  const stall = free > 0 ? Math.min(nominal, 4 * limit / free) : 0
  return { available, efficiency, limit, free, stall }
}

export function sourceTorque(budget: ReturnType<typeof powerBudget>, omega: number) {
  return budget.free === 0 ? 0 : budget.stall * Math.max(0, 1 - Math.max(0, omega) / budget.free)
}

export function transmission(omega: number, torque: number, ratio: number, efficiency: number) {
  const speed = omega / ratio
  const outTorque = efficiency * ratio * torque
  return { speed, torque: outTorque, power: speed * outTorque }
}

export function reflectedLoad(load: number, ratio: number, efficiency: number) {
  return load / (ratio * efficiency)
}

export interface Rotor {
  omega: number
  angle: number
}

export function stepRotor(
  state: Rotor, budget: ReturnType<typeof powerBudget>, load: number, inertia: number, viscous: number, dt: number,
) {
  const torque = sourceTorque(budget, state.omega)
  const drag = viscous * state.omega
  const omega = Math.max(0, state.omega + (torque - load - drag) / inertia * dt)
  const angle = state.angle + (state.omega + omega) / 2 * dt
  return { omega, angle }
}

export function rpm(omega: number) { return omega * 60 / (2 * Math.PI) }
