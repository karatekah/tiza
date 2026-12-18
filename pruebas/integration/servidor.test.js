'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const {JobStore}=require('../../src/backend/store');
test('servidor durable, diez pedidos simultáneos y cancelación',{timeout:210000},async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-server-'));
  for(const key of Object.keys(process.env))if(/API_KEY|FIREBASE|SIMULADO_FALLO|GOOGLE_APPLICATION|VERCEL/.test(key))delete process.env[key];
  Object.assign(process.env,{TIZA_SIN_ENV:'1',TIZA_DATA_DIR:root,TIZA_AGENTES:'2',TIZA_WORKERS:'2',TIZA_BROWSER:'1'});
  const seed=new JobStore(root);
  seed.save({id:'previo',pedido:'frijol',estado:'en_curso',etapa:'simular',creado:1},'anterior');
  seed.close();
  const {servidor,shutdown,workers,browserPool}=require('../../src/servidor');
  t.after(async()=>{await shutdown();fs.rmSync(root,{recursive:true,maxRetries:3});});
  servidor.listen(0,'127.0.0.1');
  await once(servidor,'listening');
  const base=process.env.BASE_URL='http://127.0.0.1:'+servidor.address().port;
  async function api(suffix,body,key,status=200){
    const res=await fetch(base+'/api/pedidos'+suffix,body?{method:'POST',body:JSON.stringify(body),headers:key?{'Idempotency-Key':key}:{}}:{});
    const data=await res.json();
    assert.equal(res.status,status,data.error);
    return data;
  }
  async function done(id){
    for(let i=0;i<500;i++){
      const p=await api('/'+id);
      if(p.estado!=='en_curso'){assert.equal(p.estado,'listo',p.resultado?.nota);assert.equal(p.resultado.resultados.publicacion,true);return p;}
      await sleep(260);
    }
    assert.fail('Pedido pendiente '+id);
  }
  const body={pedido:'frijol'};
  assert.equal((await api('',body,'anterior')).id,'previo');
  await api('',{pedido:'otro'},'anterior',409);
  await done('previo');
  const list=await Promise.all(Array.from({length:10},(_,i)=>api('',body,'frijol-'+i)));
  assert.equal(new Set(list.map(p=>p.id)).size,10);
  const extra=await api('',body,'cancelar');
  await api('/'+extra.id+'/cancelar',{});
  assert.equal((await api('/'+extra.id)).estado,'error');
  await api('/'+extra.id+'/reintentar',{});
  const completed=await Promise.all([...list,extra].map(j=>done(j.id)));
  for(const p of completed)assert.ok(p.resultado.url_jugar.includes(p.id));
  const one='/'+list[0].id;
  assert.ok((await api(one+'/versiones')).length);
  assert.equal((await api(one+'/replay')).events.length,19);
  assert.ok((await api(one+'/metricas')).etapas.some(m=>m.origen==='cache'));
  assert.ok(workers.peak<=2);
  assert.equal(browserPool.peak,1);
});
