'use strict';
const {createHash}=require('node:crypto');
function stable(value) {
  return JSON.stringify(value, (_,v)=>{
    if (typeof v==='number' && !Number.isFinite(v)) throw new Error('Número no finito');
    if (!v || typeof v!=='object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]));
  });
}
const sha256 = bytes=>'sha256:'+createHash('sha256').update(bytes).digest('hex');
const hash = value=>sha256(stable(value));
function finalize(trace) {
  for (const cp of trace.checkpoints) cp.hash=hash(cp.state);
  trace.finalStateHash=hash(trace.finalState);
  return trace;
}
module.exports={stable,sha256,hash,finalize};
