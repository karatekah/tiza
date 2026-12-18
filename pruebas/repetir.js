'use strict';
const {recordGame,replayGame,compareReplay}=require('../src/motor/replay');
const assert=require('node:assert/strict');
for(const tema of ['frijol','gravedad']){
  const spec=require('../specs/ejemplo-'+tema+'.json');
  const trace=recordGame(spec);
  for(let i=0;i<100;i++) assert.deepEqual(compareReplay(trace,replayGame(spec,trace)),{deterministic:true});
  console.log(tema,'100/100',trace.finalStateHash);
}
