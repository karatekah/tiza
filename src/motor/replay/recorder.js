'use strict';
const {header}=require('./schema');
const {finalize}=require('./serializer');
function recorder(spec,plugin) {
  const trace={...header(spec,plugin),events:[],checkpoints:[]};
  return {
    state(tick,state) {
      if (tick%60===0) trace.checkpoints.push({tick,state:structuredClone(state)});
    },
    input(tick,input) {trace.events.push({tick,input:structuredClone(input)});},
    finish(finalTick,finalState) {return finalize({...trace,finalTick,finalState});}
  };
}
function recordGame(spec,{limit=36000,policy,signal}={}) {
  const M=require('../mecanicas')[spec.mecanica];
  const game=M.crear(structuredClone(spec),{planck:require('planck')});
  const sink=recorder(spec,M);
  let state=game.estado(), tick=0;
  sink.state(tick,state);
  while(tick<Math.min(limit,36000) && state.fase==='jugando') {
    signal?.throwIfAborted();
    const suggestion=policy?policy(state,tick):M.bot(state,spec);
    const input=suggestion?.tecla?{tipo:'tecla',tecla:suggestion.tecla}:
      suggestion?.clic?{tipo:'puntero',...suggestion.clic}:suggestion;
    if(input) {sink.input(tick,input);M.entrada(game,input);}
    game.paso();
    state=game.estado();
    sink.state(++tick,state);
  }
  return sink.finish(tick,state);
}
module.exports={recorder,recordGame};
