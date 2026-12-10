export type Parts = [port: string, part: string][]

const banks: Parts = [['bank-left', 'crosshead'], ['bank-right', 'crosshead']]
export const longBridge: Parts = [...banks, ['whole-near', 'girder-4-oak'], ['whole-far', 'girder-4-oak']]
export const shortBridge: Parts = [
  ...banks, ['pier', 'pier'], ['middle', 'crosshead'],
  ...['left-near', 'left-far', 'right-near', 'right-far'].map((port): [string, string] => [port, 'girder-2-pine']),
]
export const waterParts = (radius = 0.16, blades = '8-cup', depth = 0.25): Parts => [
  ['shaft', 'mounted-axle'], ['runner', `wheel-${radius}`], ['blades', `blades-${blades}`], ['depth', `depth-${depth}`],
]
export const millParts = (gear: number): Parts => [['shaft', 'mounted-axle'], ['gear', `gear-${gear}`], ['coupling', 'coupling']]
