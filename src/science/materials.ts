// SI, illustrative dry materials. Characteristic values for the macroscopic model.
export const materials = {
  version: 2,
  stone: { density: 1000 / (3 * 0.32 * 0.4), friction: 0.55, compression: 90e6, tension: 5e6 },
  wood: { density: 520, friction: 0.45, modulus: 9e9, compression: 30e6,
    transverseCompression: 4e6, tension: 45e6, bending: 45e6, shear: 6e6 },
  soil: { friction: 0.60 },
  rope: { diameter: 0.012, linearDensity: 0.09, modulus: 80e6, strength: 22e6,
    knotEfficiency: 0.55, spliceEfficiency: 0.7, endAllowance: 0.24, spliceOverlap: 0.36,
    wrapPreload: 240, dampingTime: 0.009 },
} as const

export function section(diameter: number) {
  return { area: Math.PI * diameter ** 2 / 4, inertia: Math.PI * diameter ** 4 / 64 }
}

export function poleDemand(diameter: number, length: number, axial: number, shear: number,
  moment: number, torque: number, effectiveLengthFactor = 2) {
  const wood = materials.wood
  const { area, inertia } = section(diameter)
  const radius = diameter / 2
  const euler = Math.PI ** 2 * wood.modulus * inertia / (effectiveLengthFactor * length) ** 2
  // Positive axial load denotes tension. The sum is a conservative interaction envelope.
  const normal = Math.abs(axial) / (area * (axial >= 0 ? wood.tension : wood.compression))
  const bending = Math.abs(moment) * radius / (inertia * wood.bending)
  const tangential = (4 * Math.abs(shear) / (3 * area) + Math.abs(torque) * radius / (2 * inertia)) / wood.shear
  return { euler, utilization: Math.max(normal + bending + tangential, -axial / euler) }
}

// Screen an unresolved half-span using a conservative upper bound on a point load.
// Crossing the envelope needs finer spatial resolution before this support can be accepted.
export function unresolvedLimit(diameter: number, length: number) {
  const { area, inertia } = section(diameter)
  return Math.min(materials.wood.bending * inertia / (diameter/2 * length),
    materials.wood.compression * area, Math.PI**2 * materials.wood.modulus * inertia/(2*length)**2)
}
