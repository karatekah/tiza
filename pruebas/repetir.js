'use strict';
const {recordGame,replayGame,compareReplay,compareInBrowser}=require('../src/motor/replay');
const {generarHtml}=require('../src/herramientas/empaquetar');
const {abrirNavegador}=require('../src/herramientas/abrir_navegador');
const assert=require('node:assert/strict');
async function main(){
  const browser=await abrirNavegador();
  try{
    for(const tema of ['frijol','gravedad']){
      const spec=require('../specs/ejemplo-'+tema+'.json');
      const trace=recordGame(spec);
      const page=await browser.newPage({offline:true});
      await page.setContent(generarHtml(spec));
      for(let i=0;i<100;i++){
        assert.deepEqual(compareReplay(trace,replayGame(spec,trace)),{deterministic:true});
        assert.deepEqual(await compareInBrowser(page,spec,trace),{deterministic:true});
      }
      await page.close();
      console.log(tema,'Node y Chromium 100/100',trace.finalStateHash);
    }
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
