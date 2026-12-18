'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {logEvent,summary}=require('../../src/orquestador/telemetry');
test('el log técnico excluye texto, URL y credenciales',()=>{
  const item=logEvent({t:1,hora:'2026',etapa:'probar',tipo:'informe',texto_docente:'privado',datos:{pedido:'privado',token:'privado',url:'privado',intento:2}});
  assert.equal(item.etapa,'probar');
  assert.doesNotMatch(JSON.stringify(item),/privado/);
});
test('rehidratar un checkpoint no factura tokens por segunda vez',()=>{
  const items=['ejecucion','checkpoint'].map(origen=>({etapa:'reparar',proveedor:'test',origen,tokens:4,durationMs:10,rss:42,status:'passed'}));
  assert.equal(summary(items).tokens.test,4);
});
