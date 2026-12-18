'use strict';
function difference(a,b,field='') {
  if (a===b) return null;
  if (typeof a==='number' && typeof b==='number' && /(?:_m|_ms|_s|_kg|\.g|\.x|\.y)$/.test(field)
    && Math.abs(a-b)<=1e-9) return null;
  if (a && b && typeof a==='object' && typeof b==='object' && Array.isArray(a)===Array.isArray(b)) {
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])) {
      const d=difference(a[key],b[key],field?field+'.'+key:key);
      if (d) return d;
    }
    return null;
  }
  return {field,expected:a,actual:b};
}
function compareReplay(a,b) {
  const fail=(tick,d)=>({deterministic:false,firstDivergence:tick,...d});
  for (const k of ['formatVersion','engineVersion','pluginVersion','specHash','plugin','seed','tickRate']) {
    if(a[k]!==b[k])return fail(0,{field:k,expected:a[k],actual:b[k]});
  }
  for(let i=0;i<Math.max(a.events.length,b.events.length);i++){
    const l=a.events[i],r=b.events[i];
    const d=difference(l,r,'events.'+i);
    if (d) return fail(Math.min(l?.tick??Infinity,r?.tick??Infinity),d);
  }
  for(const key of ['detail','checkpoints']){
    const l=a[key]||[],r=b[key]||[];
    for(let i=0;i<Math.max(l.length,r.length);i++){
      const d=difference(l[i]?.state,r[i]?.state);
      if(d || l[i]?.tick!==r[i]?.tick) return fail(l[i]?.tick??r[i]?.tick,d||{field:'tick'});
    }
  }
  const d=difference(a.finalState,b.finalState) || difference(a.finalTick,b.finalTick,'finalTick');
  return d?fail(Math.min(a.finalTick,b.finalTick),d):{deterministic:true};
}
module.exports={compareReplay};
