'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizar } = require('../../src/orquestador/quality-gate');
const prueba = {id:'ganable', pasa:true, bloqueante:true, esperado:true, medido:true};
test('los informes vacíos, parciales o contradictorios no autorizan una entrega', () => {
  for (const r of [null, {}, {pasa:false,pruebas:[]}, {pasa:true,pruebas:[{}]},
    {pasa:true,pruebas:[prueba]}, {pasa:false,pruebas:[prueba]},
    {pasa:true,pruebas:[{...prueba,pasa:false}]}]) {
    const result = normalizar('simular_partida', r);
    assert.equal(result.success, false);
    assert.ok(result.checks.some(c=>c.bloqueante && !c.pasa));
  }
});
test('los identificadores de pruebas son locales a su etapa', () => {
  const checks = ['validar_spec','simular_partida'].flatMap((stage,i) =>
    normalizar(stage,{pasa:!i,pruebas:[{...prueba,pasa:!i}]}).checks);
  assert.ok(checks.some(c=>c.etapa==='simular_partida' && c.id==='ganable' && !c.pasa));
});
