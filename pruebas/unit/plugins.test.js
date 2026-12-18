'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {generarHtml}=require('../../src/herramientas/empaquetar');
const registry=require('../../src/motor/mecanicas');
test('el registro expone dependencias explícitas y se incluye sólo el plugin elegido',()=>{
  for(const [tema,id,max] of [['frijol','cuida_y_ordena',150000],['gravedad','suelta_y_acierta',400000]]) {
    assert.equal(registry[id].manifest.id,id);
    const html=generarHtml(require('../../specs/ejemplo-'+tema+'.json'));
    assert.ok(Buffer.byteLength(html)<max);
    assert.ok(!html.includes(tema==='frijol'?'suelta_y_acierta':'cuida_y_ordena'));
  }
});

test('un directorio local adicional registra un plugin sin tocar el núcleo',t=>{
  const fs=require('node:fs'),path=require('node:path');
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tiza-plugin-'));
  t.after(()=>fs.rmSync(root,{recursive:true}));
  const dir=path.join(root,'dummy');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({...registry.cuida_y_ordena.manifest,id:'dummy'}));
  fs.writeFileSync(path.join(dir,'index.js'),"module.exports={nombre:'dummy',esquema:{},crear(){},validar(){},bot(){},entrada(){},verificar(){},dibujar(){}}");
  const dummy=require('../../src/motor/core/registry').registry(root).dummy;
  assert.equal(dummy.nombre,'dummy');
  const code=require('../../src/motor/core/bundle').bundle(dummy.manifest,root);
  const context={};
  require('node:vm').runInNewContext(code,context);
  assert.equal(context.JUEGO_MECANICAS.dummy.nombre,'dummy');
});
