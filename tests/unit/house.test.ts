import {expect,test} from 'vitest'
import {depot,excavation,materialEstimate} from '../../src/house/catalog'

test('la profondità raddoppia volume e tempo a parità di superficie',()=>{
  const a={x:1,z:2}, b={x:-1,z:3}
  const first=excavation(a,b,.15), second=excavation(b,a,.30)
  expect(first.area).toBe(2)
  expect(first.volume).toBeCloseTo(.3)
  expect(first.seconds).toBeCloseTo(160)
  expect(second.seconds).toBeCloseTo(2*first.seconds)
})

test('la stima del trasporto distingue distanza e massa del lotto',()=>{
  const end={x:depot.x+5.5,z:depot.z}
  expect(materialEstimate('pole',end)).toEqual({people:2,seconds:22})
  expect(materialEstimate('reeds',depot)).toEqual({people:1,seconds:12})
})
