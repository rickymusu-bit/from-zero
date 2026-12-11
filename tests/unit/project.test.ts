import {expect,test} from 'vitest'
import { blankProject } from '../../src/sandbox/project'
import { decodeProject, EditHistory } from '../../src/sandbox/persistence'
test('storia ramificata e caricamento atomico dei dati SI',()=>{
  const p=blankProject(),history=new EditHistory(p)
  p.air=false;history.record(p)
  expect(history.move(-1).air).toBe(true)
  expect(history.move(1).air).toBe(false)
  history.move(-1);history.record({...p,hz:120})
  expect(history.canRedo).toBe(false)
  expect(decodeProject(JSON.stringify(p))).toEqual(p)
  for(const value of [{...p,version:2},{...p,ground:{kind:'sand',stock:10,columns:[]}},
    {...p,parts:[{id:'p',material:'iron',shape:'box',size:[0,1,1],position:[0,0,0],angles:[0,0,0]}]},
    {...p,links:[{id:'x',kind:'rigid',a:{part:'missing',point:[0,0,0]},b:{part:'b',point:[0,0,0]}}]}])
    expect(()=>decodeProject(JSON.stringify(value))).toThrow()
})
