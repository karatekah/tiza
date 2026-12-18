'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {applyPatch,proposal}=require('../../src/orquestador/stages/patch');
const spec=require('../../specs/ejemplo-gravedad.json');
test('replace restringido a escalares del esquema y versión base exacta',()=>{
  const target=structuredClone(spec);
  target.niveles[0].carrito_velocidad_ms=3.5;
  const p=proposal(spec,target);
  assert.equal(p.operations.length,1);
  assert.deepEqual(applyPatch(spec,p),target);
  assert.throws(()=>applyPatch(target,p));
  for(const path of ['/niveles/0/extra','/mecanica','/__proto__/id','/niveles/0','/niveles/0/constructor','/fuentes/0/url']){
    assert.throws(()=>applyPatch(spec,{...p,operations:[{op:'replace',path,value:1}]}));
  }
  assert.throws(()=>applyPatch(spec,{...p,operations:[{op:'add',path:'/titulo',value:'x'}]}));
});
