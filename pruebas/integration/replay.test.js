'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {simular_partida}=require('../../src/herramientas/simular_partida');
const {generarHtml}=require('../../src/herramientas/empaquetar');
const {abrirNavegador}=require('../../src/herramientas/abrir_navegador');
const {compareInBrowser}=require('../../src/motor/replay');
test('la simulación guarda una traza reproducible en el HTML real',async t=>{
  const browser=await abrirNavegador();
  t.after(()=>browser.close());
  for(const tema of ['frijol','gravedad']){
    const spec=require('../../specs/ejemplo-'+tema+'.json');
    const result=simular_partida(spec,{grabar:true});
    assert.equal(result.trace?.finalTick,result.pasos);
    const page=await browser.newPage({offline:true});
    await page.setContent(generarHtml(spec));
    const parity=await compareInBrowser(page,spec,result.trace);
    assert.deepEqual(parity,{deterministic:true});
    await page.close();
  }
});
