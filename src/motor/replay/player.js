'use strict';
// Función autocontenida, compartida por Node y el código de prueba en Chromium.
function play({spec, trace, plugin, planck, from=-1, until=-1}) {
  const M=plugin || globalThis.JUEGO_MECANICAS[spec.mecanica];
  const game=M.crear(structuredClone(spec),{planck:planck || globalThis.planck});
  const checkpoints=[], detail=[];
  let i=0, tick=0, state=game.estado();
  while (true) {
    if (tick%60===0) checkpoints.push({tick,state:structuredClone(state)});
    if (tick>=from && tick<=until) detail.push({tick,state:structuredClone(state)});
    if (state.fase!=='jugando'||tick===trace.finalTick||tick===until) break;
    while (trace.events[i]?.tick===tick) M.entrada(game,trace.events[i++].input);
    game.paso();
    state=game.estado();
    tick++;
  }
  return {...trace,checkpoints,detail,finalTick:tick,finalState:state};
}
function replayGame(spec,trace,interval={}) {
  const plugin=require('../mecanicas')[spec.mecanica];
  require('./schema').validate(spec,plugin,trace);
  return require('./serializer').finalize(play({spec,trace,plugin,planck:require('planck'),from:interval.from,until:interval.until}));
}
module.exports={play,replayGame};
