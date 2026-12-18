'use strict';
const {stable,hash}=require('./serializer');
const {header}=require('./schema');
const {recordGame,replayGame,compareReplay}=require('./index');
const profiles=['ideal','aleatorio','inactivo','repetido','invalido','mixto'];
function policy(profile,keys){
  if(profile==='ideal')return undefined;
  return (_,tick)=>{
    if(profile==='inactivo'||tick>=keys.length)return null;
    const code=keys[tick];
    if(profile==='invalido')return {tecla:'Invalid'+code};
    if(profile==='mixto'&&tick%2===0)return {clic:{x:code%961,y:(code*17)%541}};
    if(profile==='repetido')return {tecla:'Space'};
    return {tecla:code%5===0?'Space':'Digit'+(code%9+1)};
  };
}
function invariants(trace,profile,limit){
  stable(trace.finalState);
  if(trace.finalTick>limit)throw Error('Límite de simulación excedido');
  if(!trace.events.length && trace.finalState.fase==='ganado')throw Error('Victoria sin jugar');
  if(profile==='ideal'&&limit===36000&&trace.finalState.fase!=='ganado')throw Error('Bot sin victoria');
  const m=trace.finalState.mediciones;
  if(m?.motor_fisica==='planck'){
    const check=(entry,ticks)=>{
      if(ticks==null)return;
      const expected=60*Math.sqrt(2*entry.altura_m/entry.g);
      if(!Number.isFinite(expected)||Math.abs(expected-ticks)>1.5)throw Error('Tiempo de caída fuera de tolerancia');
    };
    if(m.prediccion){
      check(m.prediccion,m.prediccion.pasos_a);check(m.prediccion,m.prediccion.pasos_b);
    }
    for(const level of m.niveles||[])check(level,level.pasos_caida);
  }
}
function scenario(spec,{profile,keys,limit,signal},capture){
  const trace=recordGame(spec,{policy:policy(profile,keys),limit,signal});
  capture?.(trace);
  invariants(trace,profile,limit);
  const saved=JSON.parse(stable(trace));
  const result=compareReplay(trace,replayGame(spec,saved));
  if(!result.deterministic)throw Error('Divergencia '+JSON.stringify(result));
  return trace;
}
// Un parche cambia el hash. Se trasladan sólo las entradas al nuevo encabezado.
function regression(spec,old,preserveWin=true){
  const plugin=require('../mecanicas')[spec.mecanica];
  const trace=replayGame(spec,{...header(spec,plugin),events:old.events,finalTick:old.finalTick});
  invariants(trace,'regresion',old.finalTick);
  const won=trace.finalState.fase==='ganado';
  const checks=won?plugin.verificar(spec,trace.finalState):[];
  const pasa=(!preserveWin||old.finalState.fase!=='ganado'||won)&&!checks.some(c=>c.bloqueante&&!c.pasa);
  return {pasa,preserveWin,base:old.specHash,spec:hash(spec),finalTick:trace.finalTick,estado:trace.finalStateHash,fase:trace.finalState.fase,checks};
}
function smoke(spec){
  const keys=Array.from({length:24},(_,i)=>i*31+7);
  return profiles.slice(1).map(profile=>{
    const id='invariante_'+profile;
    try{
      scenario(spec,{profile,keys,limit:90});
      return {id,pasa:true,bloqueante:true,esperado:true,medido:true};
    }catch(error){
      return {id,pasa:false,bloqueante:true,esperado:true,medido:error.message,detalle:'Reproducir con perfil '+profile};
    }
  });
}
module.exports={profiles,policy,scenario,invariants,regression,smoke};
