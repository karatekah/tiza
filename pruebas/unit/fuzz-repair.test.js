'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fc=require('fast-check');
const {check}=require('../properties');
const {applyPatch}=require('../../src/orquestador/stages/patch');
const {replayGame}=require('../../src/motor/replay');
const {validar_spec}=require('../../src/herramientas/validar_spec');

test('un contraejemplo de configuración sigue fallando en CI y produce una reparación local verificable',async t=>{
  // La campaña debe ser local incluso con un proveedor accidental en el entorno.
  t.mock.method(globalThis,'fetch',async()=>{throw Error('No se permite usar la red');});
  const before=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='test-disabled';
  t.after(()=>{if(before)process.env.GEMINI_API_KEY=before;else delete process.env.GEMINI_API_KEY;});
  const arbitrary=fc.record({
    fields:fc.record({seed:fc.constant(918),max:fc.integer({min:11,max:100}),bad:fc.constant(-1)}),
    actions:fc.constant({profile:'mixto',keys:[3,8,4],ticks:30})
  });
  const failure=await check('frijol',{arbitrary,seed:472,numRuns:5});
  assert.equal(failure.clase,'configuracion');
  assert.equal(failure.spec.max_errores,11);
  assert.equal(failure.reparacion.aceptada,true);
  assert.equal(failure.reparacion.cambio.operations.length,1);
  const candidate=applyPatch(failure.spec,failure.reparacion.cambio);
  assert.equal(candidate.semilla_azar,918);
  assert.ok(validar_spec(candidate).pasa);
  assert.equal(failure.trace.events.length,3);
  assert.equal(replayGame(failure.spec,failure.trace).finalStateHash,failure.trace.finalStateHash);
  assert.equal(failure.reparacion.escenario.pasa,true);
  assert.equal(globalThis.fetch.mock.callCount(),0);
});

test('los defectos del verificador se conservan sin enviar un parche al diseñador',async()=>{
  // Un generador defectuoso marca como inválido un valor que sí admite el esquema.
  const arbitrary=fc.constant({
    fields:{seed:918,max:5,bad:6},
    actions:{profile:'inactivo',keys:[],ticks:30}
  });
  const failure=await check('frijol',{arbitrary,seed:472,numRuns:1});
  assert.equal(failure.clase,'motor');
  assert.match(failure.error,/configuración inválida/);
  assert.equal(failure.reparacion,undefined);
});
