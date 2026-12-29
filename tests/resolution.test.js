import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles,pixelBudget,screenScale} from '../src/fidelity.js'
import {reflectionBand} from '../src/reflection-band.js'
import {Matrix4} from 'three'
import {readFileSync} from 'node:fs'

test('Mirror guard band encloses every projected asphalt triangle, including eye crossings',()=>{
  const h=880,m=new Matrix4()
  m.elements[15]=0;m.elements[11]=1
  const band=p=>reflectionBand([{visible:true,userData:{asphalt:new Float32Array(p)}}],m,h)
  assert(band([1,-.314,1,-1,.27,1,0,.1,1])>=Math.ceil(.635*h))
  assert(band([1,-.314,1,-1,.27,1,0,.1,1])<h)
  assert.equal(band([1,.41,1,1,.2,-1,-1,-.6,1]),h)
  assert.equal(band([1,.41,1,1,.003,0,-1,-.6,1]),h)
  assert.equal(band([0,.999,1]),h)
})
