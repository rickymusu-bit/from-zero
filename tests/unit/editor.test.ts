import { expect, test } from 'vitest'
import { Editor } from '../../src/construction/editor'
import { available, validateBlueprint } from '../../src/construction/blueprint'
import { beam, sandbox } from '../../src/content/catalog'

test('cambio ancoraggio, inventario, annulla, ripeti e reset sono atomici', () => {
  const editor = new Editor(sandbox)
  expect(editor.place('beam', 'cell-1', 1)).toBeNull()
  expect(editor.duplicate(editor.blueprint[0])).toBeNull()
  const id = editor.blueprint[0].id
  expect(editor.place('beam', 'cell-3', 2, false, id)).toBeNull()
  expect(editor.validateTrial()).toContain('Aggancia')
  expect(available(editor.blueprint, beam)).toBe(1)
  expect(editor.place('block', 'cell-3', 0)).toContain('occupato')
  editor.undo()
  expect(editor.blueprint[0].port).toBe('cell-1')
  editor.redo()
  expect(editor.blueprint.some(piece => piece.port === 'cell-3' && piece.turn === 2)).toBe(true)
  editor.reset()
  expect(available(editor.blueprint, beam)).toBe(3)
  editor.undo()
  expect(available(editor.blueprint, beam)).toBe(1)
})

test('rifiuta snapshot con pezzi, porte, orientamenti o ID incompatibili', () => {
  const invalid = [{ id: 'p1', part: 'beam', port: 'cell-1', turn: 8, attached: true }]
  expect(validateBlueprint(invalid, sandbox)).toBe(false)
  const e = new Editor(sandbox)
  expect(e.place('fake', 'cell-1', 0)).toContain('compatibile')
  expect(e.place('beam', 'fake', 0)).toContain('compatibile')
  e.place('beam', 'cell-1', 1)
  expect(validateBlueprint([...e.blueprint, { ...e.blueprint[0], port: 'cell-2' }], sandbox)).toBe(false)
})
