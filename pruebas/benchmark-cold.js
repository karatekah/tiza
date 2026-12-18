'use strict';
// Compara el recorrido público de las herramientas en procesos y navegadores nuevos.
// La base se extrae con un índice aislado. Ambas versiones usan el mismo node_modules.
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');

const root=path.resolve(__dirname,'..');
const baseline='refs/tags/v0.1.1';
const themes=['frijol','gravedad'];
function checkoutBase(dir){
  const env={...process.env,GIT_INDEX_FILE:path.join(dir,'base.index')};
  const git=(...args)=>execFileSync('git',args,{cwd:root,env,encoding:'utf8'}).trim();
  const ref=git('rev-parse','--verify',baseline+'^{commit}');
  if(ref!=='9f15c40ddb71be090047d802f26dae49720d3f6f')throw Error('Referencia de medición inesperada');
  git('read-tree',ref);
  git('checkout-index','--all','--prefix='+path.relative(root,dir).split(path.sep).join('/')+'/base/');
  const planck='node_modules/planck/dist/planck.min.js';
  const target=path.join(dir,'base',planck);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(path.join(root,planck),target);
  return ref;
}

async function measure(tema,version,dir){
  const source=version==='base'?path.join(dir,'base'):root;
  const load=createRequire(path.join(source,'package.json'));
  const spec=load('./specs/ejemplo-'+tema+'.json');
  assert.deepEqual(spec,require('../specs/ejemplo-'+tema+'.json'));
  const tool=name=>load('./src/herramientas/'+name)[name];
  const folder=fs.mkdtempSync(path.join(dir,'trial-'));
  const file=path.join(folder,'juego.html');
  const candidate=version!=='base';
  const t0=performance.now();
  const valid=tool('validar_spec')(spec);
  assert.ok(valid.pasa);
  const sim=tool('simular_partida')(spec,{grabar:candidate});
  assert.ok(sim.pasa);
  // Se omite también la caché de plantillas precompiladas.
  const html=load('./src/herramientas/empaquetar').generarHtml(spec,{build:true});
  fs.writeFileSync(file,html);
  const start=performance.now();
  const navegador=candidate?await load('./src/herramientas/abrir_navegador').abrirNavegador():undefined;
  let nav;
  try{
    nav=await tool('probar_juego')(file,{dirCapturas:folder,navegador,trace:sim.trace});
    assert.ok(nav.pasa,JSON.stringify(nav.pruebas.filter(c=>!c.pasa)));
    assert.equal(nav.capturas.length,3);
    assert.equal(nav.fase,'ganado');
    assert.ok(nav.pruebas.some(p=>p.id==='boton_reintentar'&&p.pasa));
    assert.equal(nav.entradas,sim.entradas);
    for(const id of ['control_cambia_estado','control_cambia_pixeles','sin_errores_de_consola','cero_peticiones_externas']){
      assert.ok(nav.pruebas.some(p=>p.id===id&&p.pasa),id);
    }
    if(candidate)assert.ok(nav.pruebas.some(c=>c.id==='replay_equivalente'&&c.pasa));
    const offline=await tool('verificar_entrega')({rutaHtml:file,navegador});
    assert.ok(offline.pasa);
  }finally{await navegador?.close();}
  const end=performance.now();
  return {tema,version,ms:end-t0,browserMs:end-start,loopMs:nav.msBucle,inputs:nav.entradas,bytes:Buffer.byteLength(html)};
}
function compare(){
  const n=Number(process.env.TIZA_SAMPLES||3);
  if(!Number.isSafeInteger(n)||n<1)throw Error('TIZA_SAMPLES inválido');
  const out=path.join(root,'.tiza');
  fs.mkdirSync(out,{recursive:true});
  const dir=fs.mkdtempSync(path.join(out,'cold-'));
  try{
    const base=checkoutBase(dir);
    const samples=[],results=[];
    for(const tema of themes){
      for(let i=0;i<n;i++){
        for(const version of i%2?['candidate','base']:['base','candidate']){
          const sample=JSON.parse(execFileSync(process.execPath,[__filename,'--trial',tema,version,dir],
            {encoding:'utf8',env:{...process.env,PLAYWRIGHT_BUNDLED:'1',VERCEL:'',MECANICA_EXTRA:''}}));
          samples.push(sample);
          console.log(tema,version,Math.round(sample.ms),'ms');
        }
      }
      function stats(version){
        const values=samples.filter(s=>s.tema===tema&&s.version===version).map(s=>s.ms).sort((a,b)=>a-b);
        return {median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2,p95:values[Math.ceil(n*.95)-1]};
      }
      const before=stats('base'),after=stats('candidate');
      const reduction=100*(1-after.median/before.median);
      results.push({tema,before,after,reduction});
      console.log(tema,'reducción',reduction.toFixed(1)+'%');
    }
    const data={base,node:process.version,platform:process.platform,playwright:require('playwright/package.json').version,n,results,samples};
    fs.writeFileSync(path.join(out,'bench-cold.json'),JSON.stringify(data,null,2));
    if(process.argv.includes('--check'))assert.ok(results.every(r=>r.reduction>=50),'Objetivo de mejora en frío pendiente');
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}
}
if(process.argv[2]==='--trial')measure(...process.argv.slice(3)).then(s=>console.log(JSON.stringify(s)));
else compare();
