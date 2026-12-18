'use strict';
const {recordGame}=require('./recorder');
const {play,replayGame}=require('./player');
const {compareReplay}=require('./comparator');
const {finalize}=require('./serializer');
async function compareInBrowser(page,spec,trace) {
  require('./schema').validate(spec,require('../mecanicas')[spec.mecanica],trace);
  const input={spec,trace:{...trace,checkpoints:[],finalState:null}};
  const actual=finalize(await page.evaluate(play,input));
  const result=compareReplay(trace,actual);
  if(result.deterministic) return result;
  const until=result.firstDivergence;
  const interval={from:Math.max(0,until-59),until};
  const detailed=compareReplay(replayGame(spec,trace,interval),await page.evaluate(play,{...input,...interval}));
  return detailed.deterministic?result:detailed;
}
function traceFromInputs(spec,{events,finalTick}){
  const plugin=require('../mecanicas')[spec.mecanica];
  return replayGame(spec,{...require('./schema').header(spec,plugin),events,finalTick});
}
module.exports={traceFromInputs,recordGame,replayGame,compareReplay,compareInBrowser};
