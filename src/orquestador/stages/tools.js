'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {sha256,hash}=require('../../motor/replay/serializer');
const {herramienta}=require('../../agentes/recursos');
const gate=require('../quality-gate');
const {abrirNavegador}=require('../../herramientas/abrir_navegador');
const {chromium}=require('playwright');
function browserStamp(){
  const dirs=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean);
  const candidates=process.env.PLAYWRIGHT_BUNDLED?[chromium.executablePath()]:
    process.platform==='win32'?['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']
      .flatMap(name=>dirs.map(d=>path.join(d,name))):['/opt/google/chrome/chrome'];
  for(const exe of candidates) {
    try {const st=fs.statSync(exe);return [path.basename(exe),st.mtimeMs,st.size];} catch {}
  }
  return process.env.VERCEL?'sparticuz':null;
}
function createTools(ctx){
  let browser;
  const times={arranque:0,cierre:0};
  async function withBrowser(signal,fn){
    async function use(b){
      signal.throwIfAborted();
      const wrapper={async newContext(opts){
        signal.throwIfAborted();
        const c=await b.newContext(opts);
        const cancel=()=>c.close().catch(()=>{});
        signal.addEventListener('abort',cancel,{once:true});
        c.once('close',()=>signal.removeEventListener('abort',cancel));
        if(signal.aborted) await cancel();
        return c;
      }};
      return fn(wrapper);
    }
    if(ctx.op.browserPool)return ctx.op.browserPool.use(signal,use);
    if(!browser?.isConnected()){const t=performance.now();browser=await abrirNavegador();times.arranque+=performance.now()-t;}
    return use(browser);
  }
  async function run(name,args,maxMs){
    const tool=herramienta(name);
    const start=Date.now();
    try{
      const input=args[0];
      const options={maxMs};
      let key=input;
      if(name==='validar_spec'||name==='simular_partida'){options.cache=true;key=args;}
      if(name==='empaquetar'){
        // La ruta es específica del pedido. Sólo se reutiliza si conserva su contenido.
        key=[input,args[1]];
        options.pack=r=>({...r,digest:sha256(fs.readFileSync(r.ruta))});
        options.restore=r=>fs.existsSync(r.ruta)&&r.digest===sha256(fs.readFileSync(r.ruta))?r:null;
      }
      if(name==='probar_juego'){
        const stamp=browserStamp();
        key=[sha256(fs.readFileSync(input)),hash(args[1].trace||null),stamp];
        options.cache=!!stamp;
        options.pack=r=>({...r,capturas:r.capturas.map(f=>fs.readFileSync(f).toString('base64'))});
        options.restore=r=>({...r,capturas:r.capturas.map((b,i)=>{
          const f=path.join(args[1].dirCapturas,['1-inicio.png','2-jugando.png','3-final.png'][i]);
          fs.writeFileSync(f,Buffer.from(b,'base64'));
          return f;
        })});
      }
      if(name==='publicar'){
        const digest=sha256(fs.readFileSync(input.rutaHtml));
        key=[input,digest,process.env.BASE_URL,process.env.FIREBASE_PROJECT,process.env.FIREBASE_URL,process.env.FIREBASE_SITE,!!(process.env.FIREBASE_TOKEN||process.env.GOOGLE_APPLICATION_CREDENTIALS)];
        options.restore=r=>{
          // Sólo se regeneran archivos locales. Los despliegues se verifican por URL.
          if(r.modo!=='local')return r;
          if(!Array.isArray(r.archivos)||r.archivos.length!==2)return null;
          return r.archivos.every(f=>fs.existsSync(f)&&sha256(fs.readFileSync(f))===digest)?r:null;
        };
      }
      if(name==='verificar_entrega'){
        options.save=false;
        key=[sha256(fs.readFileSync(input.rutaHtml)),browserStamp()];
        options.cache=!input.url && !!key[1];
      }
      const r=await ctx.step(name,key,async signal=>{
        if(tool.error)throw Error(tool.error);
        let result;
        if(name==='probar_juego')result=await withBrowser(signal,navegador=>tool.fn(input,{...args[1],navegador}));
        else if(name==='verificar_entrega')result=await withBrowser(signal,navegador=>tool.fn({...input,navegador}));
        else if(name==='simular_partida'&&ctx.op.workers)result=await ctx.op.workers.run(input,args[1],signal);
        else if(name==='publicar')result=await tool.fn({...input,signal});
        else result=await tool.fn(...args);
        const normalized=gate.normalizar(name,result,Date.now()-start);
        if(name==='probar_juego' && args[1].trace && !normalized.checks.some(c=>c.id==='replay_equivalente' && c.pasa)) {
          if(!normalized.checks.some(c=>c.id==='replay_equivalente'))throw Error('No se verificó el replay');
        }
        if(!normalized.success && ['empaquetar','publicar'].includes(name))throw Error('Resultado inválido de '+name);
        return {...result,pasa:normalized.success,pruebas:normalized.checks};
      },options);
      return {ok:true,r};
    }catch(e){
      ctx.check();
      const err=gate.omitida(name,e.message,e.name==='TimeoutError'?'timeout':'failed',Date.now()-start);
      return {ok:false,motivo:err.errors[0].message,informe:err};
    }
  }
  return {run,times,close:async()=>{if(browser){const t=performance.now();await browser.close().catch(()=>{});times.cierre+=performance.now()-t;}}};
}
module.exports={createTools};
