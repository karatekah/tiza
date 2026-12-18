'use strict';
const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs');
const {Execution}=require('../src/orquestador/context');
const {createTools}=require('../src/orquestador/stages/tools');
const {generarHtml}=require('../src/herramientas/empaquetar');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-bench-'));
const mode=process.argv[2]||'all';
const n=Number(process.env.TIZA_SAMPLES||3);
const samples=[];
function distribution(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  const percentile=p=>Math.round(100*sorted[Math.ceil(p*sorted.length)-1])/100;
  return {median:percentile(.5),p95:percentile(.95)};
}
async function once(spec,dir,cacheDir,kind){
  fs.mkdirSync(dir,{recursive:true});
  const ctx=new Execution(dir,{cacheDir});
  const tools=createTools(ctx);
  const file=path.join(dir,'juego.html');
  const timings={};
  const start=performance.now();
  async function check(stage,...args){
    const {ok,r,motivo}=await tools.run(stage,args,90000);
    if(!ok||!r.pasa)throw Error(motivo||stage+' falló');
    timings[stage]=ctx.metrics.at(-1).durationMs;
    return r;
  }
  try{
    if(mode==='bundle'){
      const bytes=Buffer.byteLength(generarHtml(spec));
      timings.empaquetar=performance.now()-start;
      return {kind,bytes,timings,ms:performance.now()-start,rss:process.memoryUsage().rss};
    }
    ctx.move('planificar');ctx.move('disenar');
    await check('validar_spec',spec);
    const sim=await check('simular_partida',spec,{grabar:true});
    if(mode!=='simulation'){
      await check('empaquetar',spec,file);
      await check('probar_juego',file,{dirCapturas:dir,trace:sim.trace});
      ctx.move('decidir');ctx.move('publicar');
      await check('verificar_entrega',{rutaHtml:file});
    }
  }finally{await tools.close();ctx.finish(true);}
  const eligible=ctx.metrics.filter(m=>m.etapa!=='empaquetar');
  return {kind,bytes:fs.existsSync(file)?fs.statSync(file).size:0,timings:{...timings,...tools.times},
    ms:performance.now()-start,rss:process.memoryUsage().rss,hits:100*eligible.filter(m=>m.origen==='cache').length/eligible.length};
}
async function main(){
  if(!Number.isSafeInteger(n)||n<1)throw Error('TIZA_SAMPLES inválido');
  for(const tema of ['frijol','gravedad']){
    const spec=require('../specs/ejemplo-'+tema+'.json');
    for(let i=0;i<n;i++){
      const dir=path.join(root,tema,String(i));
      for(const kind of ['cold','warm']){
        const run=await once(spec,path.join(dir,kind),path.join(dir,'cache'),kind);
        samples.push({tema,...run});
      }
    }
    for(const kind of ['cold','warm']){
      const s=samples.filter(v=>v.tema===tema&&v.kind===kind);
      const stages=Object.fromEntries(Object.keys(s[0].timings).map(k=>[k,distribution(s.map(v=>v.timings[k]))]));
      console.log(JSON.stringify({tema,kind,n,bytes:s[0].bytes,rssMax:Math.max(...s.map(v=>v.rss)),ms:distribution(s.map(v=>v.ms)),
        cachePercent:mode==='bundle'?null:s.reduce((a,v)=>a+v.hits,0)/n,stages}));
    }
  }
  fs.mkdirSync('.tiza',{recursive:true});
  fs.writeFileSync('.tiza/bench-'+mode+'.json',JSON.stringify({node:process.version,platform:process.platform,mode,samples},null,2));
}
main().finally(()=>fs.rmSync(root,{recursive:true,force:true}));
