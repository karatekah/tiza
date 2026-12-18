'use strict';
const fs=require('node:fs');
const {compareReplay,replayGame}=require('../src/motor/replay');
const {run}=require('./properties');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const [file,second]=process.argv.slice(2);
if(!file)throw Error('Uso: npm run reproducir -- caso.json | spec.json replay.json');
const item=read(file);
const spec=second?item:item.spec, trace=second?read(second):item.trace;
if(trace){
  const comparison=compareReplay(trace,replayGame(spec,trace));
  console.log(JSON.stringify(comparison));
  if(!comparison.deterministic)process.exitCode=1;
}
if(!second)run(item.tema,item.input);
