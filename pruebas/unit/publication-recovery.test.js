'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {Execution}=require('../../src/orquestador/context');
const {createTools}=require('../../src/orquestador/stages/tools');

test('una publicación local sólo se reutiliza si la página y la descarga siguen intactas',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-pub-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,maxRetries:3}));
  for(const k of Object.keys(process.env))if(/FIREBASE|GOOGLE_APPLICATION/.test(k))delete process.env[k];
  process.env.TIZA_DATA_DIR=dir;
  const rutaHtml=path.join(dir,'juego.html');
  fs.writeFileSync(rutaHtml,'<html>original</html>');
  async function publish(expected){
    const ctx=new Execution(dir,{recuperar:true,cacheDir:false});
    ctx.state='decidir';
    const result=await createTools(ctx).run('publicar',[{id:'uno',rutaHtml}],10000);
    ctx.finish(result.ok);
    assert.ok(result.ok,result.motivo);
    assert.equal(ctx.metrics[0].origen,expected);
    return result.r.archivos;
  }
  const [index,download]=await publish('ejecucion');
  await publish('checkpoint');
  fs.unlinkSync(download);
  await publish('ejecucion');
  fs.writeFileSync(index,'<html>cambiado</html>');
  await publish('ejecucion');
  for(const file of [index,download])assert.deepEqual(fs.readFileSync(file),fs.readFileSync(rutaHtml));
});
