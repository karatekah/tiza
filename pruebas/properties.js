'use strict';
const fc=require('fast-check');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {scenario,profiles}=require('../src/motor/replay/scenarios');
const {validar_spec}=require('../src/herramientas/validar_spec');
const {proposal,applyPatch}=require('../src/orquestador/stages/patch');
const {stable}=require('../src/motor/replay/serializer');
const {classify}=require('../src/orquestador/retry-policy');
const {compareReplay,replayGame}=require('../src/motor/replay');
const runs=Number(process.argv[2]||100);
const seed=Number(process.env.TIZA_SEED||20261218);
const constants=(min,max)=>fc.oneof(fc.constantFrom(min,max),fc.integer({min,max}));
const actions=fc.record({
  profile:fc.constantFrom(...profiles),
  keys:fc.array(fc.nat(10000),{maxLength:45}),
  ticks:constants(1,150)
});
const fields={
  frijol:fc.record({seed:constants(1,999999),max:constants(1,10),bad:fc.constantFrom(0,-1,11)}),
  gravedad:fc.record({speed:constants(20,50),height:constants(2,7),mass:constants(1,9),bad:fc.constantFrom(-1,0,9)})
};
function make(tema,input){
  const spec=structuredClone(require('../specs/ejemplo-'+tema+'.json'));
  const {seed,max,speed,height,mass,bad}=input;
  if(tema==='frijol')Object.assign(spec,{semilla_azar:seed,max_errores:max});
  else Object.assign(spec.niveles[0],{altura_m:height,masa_caja_kg:mass,carrito_velocidad_ms:speed/10});
  const invalid=structuredClone(spec);
  if(tema==='frijol')invalid.max_errores=bad;
  else invalid.niveles[0].carrito_velocidad_ms=bad;
  return {spec,invalid};
}
function run(tema,input,capture={}){
  const {spec,invalid}=make(tema,input);
  const {profile,ticks,keys}=input.actions;
  capture.spec=spec;
  capture.actions=input.actions;
  const good=validar_spec(spec);
  capture.fallas=good.pruebas.filter(c=>c.bloqueante&&!c.pasa);
  assert.ok(good.pasa,JSON.stringify(capture.fallas));
  assert.equal(validar_spec(invalid).pasa,false,'Se aceptó una configuración inválida');
  const repaired=applyPatch(invalid,proposal(invalid,spec));
  assert.equal(stable(repaired),stable(spec));
  const limit=profile==='ideal'?36000:ticks;
  const trace=scenario(spec,{profile,keys,limit},trace=>{capture.trace=trace;});
  assert.ok(compareReplay(trace,replayGame(repaired,trace)).deterministic);
}
function check(tema){
  const property=fc.property(fc.record({fields:fields[tema],actions}),c=>run(tema,{...c.fields,actions:c.actions}));
  const report=fc.check(property,{numRuns:runs,seed,path:process.env.TIZA_PATH||''});
  if(!report.failed){console.log(tema+' · '+report.numRuns+' escenarios · semilla '+seed);return;}
  const [c]=report.counterexample;
  const capture={tema,seed:report.seed,path:report.counterexamplePath,input:{...c.fields,actions:c.actions}};
  try{run(tema,capture.input,capture);}catch(e){capture.error=e.message;}
  capture.clase=capture.fallas?.length?classify(capture.fallas[0]):'motor';
  const dir=path.join('salidas','corpus');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,tema+'-'+seed+'.json'),JSON.stringify(capture,null,2));
  console.error(tema,report.seed,report.counterexamplePath,report.numShrinks,capture.error);
  process.exitCode=1;
}
if(require.main===module){
  if(process.env.TIZA_TEMA&&!Object.hasOwn(fields,process.env.TIZA_TEMA))throw Error('Tema desconocido');
  if(!Number.isSafeInteger(runs)||runs<1)throw Error('Número de escenarios inválido');
  for(const tema of Object.keys(fields))if(!process.env.TIZA_TEMA||process.env.TIZA_TEMA===tema)check(tema);
}
module.exports={run};
