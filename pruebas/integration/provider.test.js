'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {crearJuego}=require('../../src/agentes/bucle');
const {hash}=require('../../src/motor/replay/serializer');

test('el adaptador HTTP envía evidencia, decodifica el parche y no factura de nuevo al recuperar',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-adapter-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,maxRetries:3}));
  for(const key of Object.keys(process.env))if(/API_KEY|FIREBASE|SIMULADO_FALLO|GOOGLE_APPLICATION|VERCEL/.test(key))delete process.env[key];
  Object.assign(process.env,{CEREBRAS_API_KEY:'fake-for-test-only',CEREBRAS_MODEL:'fixture',LLM_REINTENTOS:'1'});
  const spec=structuredClone(require('../../specs/ejemplo-frijol.json'));
  spec.etapas[0].opciones[0].correcta=false;
  const field='/etapas/0/opciones/0/correcta';
  const responses=[
    {mecanica:spec.mecanica,tema:'frijol',grado:spec.grado,objetivo_aprendizaje:'Germinación'},
    spec,
    {baseHash:hash(spec),reason:'Restaurar la condición de germinación',operations:[{op:'replace',path:field,value:'true'}]},
    {hallazgos:[],resumen:'Revisión de prueba'}
  ];
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const data=responses[calls.length];
    calls.push({url,body:JSON.parse(options.body)});
    return Response.json({choices:[{message:{content:JSON.stringify(data||{})}}],usage:{prompt_tokens:7,completion_tokens:3}});
  });
  const opts={dir,id:'adapter',soloArchivo:true,cacheDir:false};
  const result=await crearJuego('frijol',opts);
  assert.equal(result.estado,'listo',result.nota);
  assert.equal(result.version_entregada,2,result.nota);
  assert.equal(result.respaldo,false);
  assert.equal(result.revisado_por_modelo,true);
  assert.equal(calls.length,4);
  assert.ok(calls.every(c=>c.url==='https://api.cerebras.ai/v1/chat/completions'));
  const {body}=calls[2];
  const repair=JSON.parse(body.messages.at(-1).content);
  assert.equal(repair.baseHash,hash(spec));
  assert.equal(repair.paths[field],false);
  assert.ok(repair.fallos.some(f=>f.id==='frijol_germinacion_agua_aire_temperatura'));
  assert.ok(repair.replay.events.length>0);
  assert.equal(body.response_format.json_schema.schema.properties.operations.items.properties.value.type,'string');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'patch-2.json'))).operations[0].value,true);
  assert.equal(result.uso.entrada,28);
  const next=await crearJuego('frijol',{...opts,recuperar:true});
  assert.equal(next.version_entregada,2);
  assert.equal(next.uso.entrada,0);
  assert.equal(calls.length,4);
  for(const f of fs.readdirSync(dir,{recursive:true}).filter(f=>/\.jsonl?$/.test(f))){
    assert.ok(!fs.readFileSync(path.join(dir,f),'utf8').includes(process.env.CEREBRAS_API_KEY),f);
  }
});
