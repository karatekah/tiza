'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
for(const key of ['GEMINI_API_KEY','OPENROUTER_API_KEY','CEREBRAS_API_KEY','FIREBASE_PROJECT','JUEGOS_SERVIDOR_ACTIVO']) delete process.env[key];
const {crearJuego}=require('../../src/agentes/bucle');
test('el presupuesto y la cancelación se respetan antes de publicar',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-stop-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const r=await crearJuego('frijol',{dir,signal:AbortSignal.abort(),demo:{url:'http://127.0.0.1:1',url_descarga:'http://127.0.0.1:1'}});
  assert.equal(r.estado,'error');
  assert.equal(r.intentos,0);
});
test('reparación acotada con recuperación de etapas y URL caída',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-workflow-'));
  t.after(()=>{delete process.env.SIMULADO_FALLO;fs.rmSync(dir,{recursive:true});});
  process.env.SIMULADO_FALLO='1';
  const op={dir,id:'test-workflow',cacheDir:path.join(dir,'cache'),publicarLocal:false,
    demo:{url:'http://127.0.0.1:1/juegos/frijol',url_descarga:'http://127.0.0.1:1/descargas/frijol'}};
  const r=await crearJuego('frijol',op);
  assert.equal(r.estado,'listo',r.nota);
  assert.equal(r.version_entregada,2);
  assert.equal(r.respaldo,false);
  assert.equal(r.url_jugar,null);
  assert.equal(r.qr_data_url,null);
  assert.ok(Buffer.from(r.archivo_base64,'base64').equals(fs.readFileSync(path.join(dir,'juego-2.html'))));
  assert.deepEqual(r.resultados,{generacion:true,archivo:true,publicacion:false});
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'patch-2.json'))).operations.length,1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'escenario-2.json'))).pasa,true);
  const next=await crearJuego('frijol',{...op,recuperar:true});
  assert.equal(next.estado,'listo',next.nota);
  assert.ok(next.metricas.some(e=>e.etapa==='publicar' && e.origen==='checkpoint'));
});

test('sin navegador no hay archivo verificado ni enlace de publicación',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-nobrowser-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const spec=require('../fixtures/secuencia');
  const result=await crearJuego(spec.titulo,{dir,spec,cacheDir:false,browserPool:{use(){throw Error('Navegador no disponible');}}});
  assert.equal(result.estado,'error');
  assert.equal(result.entrega_verificada,false);
  assert.equal(result.resultados.archivo,false);
  assert.equal(result.url_jugar,null);
  assert.ok(result.informe.pruebas.some(c=>c.id==='herramienta_probar_juego'&&c.bloqueante&&!c.pasa));
});
