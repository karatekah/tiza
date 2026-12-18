'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {invariants,regression}=require('../../src/motor/replay/scenarios');
const {recordGame}=require('../../src/motor/replay');
const spec=require('../../specs/ejemplo-gravedad.json');
test('un cambio de física que falsea mediciones se detecta independientemente',()=>{
  const trace=recordGame(spec);
  assert.doesNotThrow(()=>invariants(trace,'ideal',36000));
  trace.finalState.mediciones.prediccion.pasos_a+=3;
  assert.throws(()=>invariants(trace,'ideal',36000),/caída/);
  trace.finalState.errores=NaN;
  assert.throws(()=>invariants(trace,'ideal',36000),/finito/);
});
test('se repiten entradas antiguas sobre la candidata y se protege una victoria previa',()=>{
  const trace=recordGame(spec);
  assert.equal(regression(spec,trace).pasa,true);
  trace.events=[];
  assert.equal(regression(spec,trace).pasa,false);
});
