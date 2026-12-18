'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const spec=require('../fixtures/secuencia');
const {crearJuego}=require('../../src/agentes/bucle');
test('una tercera temática funciona sin proveedor, sin exponerla en la demo',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-tercer-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,maxRetries:3}));
  const result=await crearJuego(spec.titulo,{spec,dir,cacheDir:false,soloArchivo:true});
  assert.equal(result.estado,'listo',result.nota);
  assert.equal(result.llamadas_a_modelo,0);
  assert.equal(result.titulo,spec.titulo);
  assert.equal(result.resultados.archivo,true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'spec.json'))).tema,'numeros_pares');
  assert.equal(require('../../src/demo/catalogo').plantilla('numeros_pares'),null);
});
