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
    await page.evaluate(()=>window.__game.grabar());
    await page.click('#btn-jugar');
    await page.keyboard.press('Digit2');
    await page.waitForFunction(()=>window.__game.grabacion().events.length>0);
    const inputs=await page.evaluate(()=>window.__game.grabacion());
    const recorded=require('../../src/motor/replay').traceFromInputs(spec,inputs);
    assert.equal(recorded.events[0].input.tecla,'Digit2');
    assert.ok((await compareInBrowser(page,spec,recorded)).deterministic);
    // Introducir un defecto entre dos checkpoints sin alterar las entradas.
    await page.evaluate(id=>{
      const plugin=globalThis.JUEGO_MECANICAS[id];
      const create=plugin.crear;
      plugin.crear=(...args)=>{
        const game=create(...args);
        let tick=0;
        return {
          ...game,
          paso(){game.paso();tick++;},
          estado(){
            const state=game.estado();
            return tick<71?state:{...state,aciertos:state.aciertos+1};
          }
        };
      };
    },spec.mecanica);
    const diff=await compareInBrowser(page,spec,result.trace);
    assert.equal(diff.firstDivergence,71);
    assert.equal(diff.field,'aciertos');
    await page.close();
  }
});
