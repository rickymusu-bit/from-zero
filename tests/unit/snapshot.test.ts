import { expect, test } from 'vitest'
import { Editor } from '../../src/construction/editor'
import { bridgeStation } from '../../src/content/structures'
import { balanceStation, boulderStation } from '../../src/content/mechanics'
import { newSnapshot, validateSnapshot } from '../../src/persistence/snapshot'
import type { ProjectKey } from '../../src/persistence/snapshot'

const findBoard = (key: ProjectKey) => {
  if (key === 'bridge') return bridgeStation.board
  if (key === 'boulder') return boulderStation.board
  return balanceStation('unknown-b').board
}

test('il progetto di un ponte si ricostruisce da un salvataggio senza handle del motore', () => {
  const state = newSnapshot()
  const editor = new Editor(bridgeStation.board)
  editor.place('pier', 'pier', 0)
  editor.place('girder-2-pine', 'left-far', 0)
  state.projects.bridge = editor.blueprint
  const persisted: unknown = JSON.parse(JSON.stringify(state))
  expect(validateSnapshot(persisted, findBoard)).toBe(true)
  expect(new Editor(bridgeStation.board, state.projects.bridge).blueprint).toEqual(editor.blueprint)
})

test('salvataggi incompatibili, collegamenti invalidi e progressione incoerente sono respinti', () => {
  expect(validateSnapshot({ ...newSnapshot(), version: 2 }, findBoard)).toBe(false)
  expect(validateSnapshot({ ...newSnapshot(), completed: ['bridge'] }, findBoard)).toBe(false)
  expect(validateSnapshot({ ...newSnapshot(), projects: { bridge: [{ id: 'p1', part: 'pier', port: 'intruso' }] } }, findBoard)).toBe(false)
})
