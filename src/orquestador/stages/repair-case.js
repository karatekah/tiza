'use strict';
const {disenar}=require('../../agentes/disenador');
const {validar_spec}=require('../../herramientas/validar_spec');
const {simular_partida}=require('../../herramientas/simular_partida');
const {classify}=require('../retry-policy');
const {regression,scenario,policy}=require('../../motor/replay/scenarios');
const {recordGame}=require('../../motor/replay');

async function diagnose(capture){
  const {tema,spec,actions,fallas=[]}=capture;
  const failures=fallas.filter(p=>p.bloqueante&&!p.pasa);
  if(!failures.length || failures.some(p=>classify(p)!=='configuracion')){
    capture.clase='motor';
    return;
  }
  capture.clase='configuracion';
  const profile={...actions,limit:actions.profile==='ideal'?36000:actions.ticks};
  if(!capture.trace){
    try{
      capture.trace=recordGame(spec,{limit:profile.limit,policy:policy(profile.profile,profile.keys)});
    }catch(error){
      capture.errorReplay=error.message;
    }
  }
  const repair=capture.reparacion={aceptada:false};
  try{
    const evidence=capture.trace;
    const dis=await disenar({
      contrato:{tema,mecanica:spec.mecanica,grado:spec.grado},
      reparacion:{specAnterior:spec,pruebasFallidas:failures,evidencia:evidence}
    },{soloLocal:true});
    repair.cambio=dis.cambio;
    if(!validar_spec(dis.spec).pasa)throw Error('El parche sigue siendo inválido');
    if(!evidence)throw Error('Falta la traza del escenario original');
    repair.escenario=regression(dis.spec,evidence,false);
    if(!repair.escenario.pasa)throw Error('Falló el escenario original');
    scenario(dis.spec,profile);
    const sim=simular_partida(dis.spec,{grabar:true});
    if(!sim.pasa)throw Error('Falló la simulación de regresión');
    repair.hashFinal=sim.trace.finalStateHash;
    repair.aceptada=true;
  }catch(error){repair.error=error.message;}
}
module.exports={diagnose};
