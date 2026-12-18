'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {setTimeout:sleep}=require('node:timers/promises');

test('tras una caída real durante la verificación se reanuda el pedido sin publicar dos veces',{timeout:120000},async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-restart-'));
  let child,api,id,visits=0;
  const first=Promise.withResolvers();
  const site=http.createServer((req,res)=>{
    if(req.url!=='/juegos/'+id+'/')return res.writeHead(404).end();
    if(++visits===1){
      // Dejar la petición pendiente justo después del checkpoint de publicación.
      first.resolve();
      return;
    }
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(fs.readFileSync(path.join(root,'juegos',id,'index.html')));
  });
  async function stop(force){
    if(!child||child.exitCode!==null||child.signalCode!==null)return;
    const exited=once(child,'exit',{signal:AbortSignal.timeout(10000)});
    if(force)child.kill('SIGKILL');
    else child.send('stop');
    try{await exited;}finally{if(child.exitCode===null && child.signalCode===null)child.kill('SIGKILL');}
  }
  t.after(async()=>{
    site.closeAllConnections();
    site.close();
    try{await stop(false);}finally{fs.rmSync(root,{recursive:true,maxRetries:4});}
  });
  site.listen(0,'127.0.0.1');
  await once(site,'listening');
  const env={...process.env,TIZA_DATA_DIR:root,TIZA_SIN_ENV:'1',BASE_URL:'http://127.0.0.1:'+site.address().port};
  for(const k of Object.keys(env))if(/API_KEY|FIREBASE|SIMULADO_FALLO|GOOGLE_APPLICATION|VERCEL|MECANICA_EXTRA|TOPE_MS/.test(k))delete env[k];
  async function start(){
    child=fork(path.resolve(__dirname,'../fixtures/servidor.js'),[],{env,execArgv:[],windowsHide:true});
    const [port]=await once(child,'message',{signal:AbortSignal.timeout(15000)});
    api='http://127.0.0.1:'+port+'/api/pedidos';
  }
  async function request(url='',options){
    const res=await fetch(api+url,options);
    assert.ok(res.ok,'HTTP '+res.status);
    return res.json();
  }
  const post=()=>request('',{method:'POST',headers:{'Idempotency-Key':'reinicio'},body:JSON.stringify({pedido:'frijol'})});
  await start();
  id=(await post()).id;
  const limit=AbortSignal.timeout(75000);
  await Promise.race([first.promise,once(limit,'abort').then(()=>assert.fail('No se inició la verificación de la URL'))]);
  assert.equal((await request('/'+id)).estado,'en_curso');
  await stop(true);
  await start();
  assert.equal((await post()).id,id);
  let job;
  do{
    await sleep(120);
    job=await request('/'+id);
  }while(job.estado==='en_curso');
  assert.equal(job.estado,'listo',job.resultado?.nota);
  assert.equal(job.resultado.resultados.publicacion,true);
  assert.ok(visits>=2);
  const {etapas}=await request('/'+id+'/metricas');
  assert.deepEqual(etapas.filter(m=>m.etapa==='publicar').map(m=>m.origen),['ejecucion','checkpoint']);
  assert.ok(etapas.some(m=>m.etapa==='verificar_entrega' && m.origen==='ejecucion' && m.status==='passed'));
});
