'use strict';
const {hash}=require('./serializer');
const ENGINE='1.1.0';
function header(spec,plugin) {
  return {formatVersion:1,engineVersion:ENGINE,plugin:spec.mecanica,pluginVersion:plugin.manifest?.version || '1.0.0',
    tickRate:60,specHash:hash(spec),seed:spec.semilla_azar ?? plugin.manifest?.defaultSeed ?? (spec.mecanica==='cuida_y_ordena'?20261212:null)};
}
function validate(spec,plugin,t) {
  for (const [k,v] of Object.entries(header(spec,plugin))) if (t?.[k]!==v) throw Error('Replay incompatible: '+k);
  if (!Number.isInteger(t.finalTick)||t.finalTick<0||t.finalTick>36000||!Array.isArray(t.events)||t.events.length>36000) throw Error('Duración de traza inválida');
  let prev=-1;
  for (const {tick,input} of t.events) {
    if (!Number.isInteger(tick)||tick<prev||tick>=t.finalTick) throw Error('Tick inválido');
    prev=tick;
    if (!(input?.tipo==='tecla' && typeof input.tecla==='string') &&
        !(input?.tipo==='puntero' && Number.isFinite(input.x) && Number.isFinite(input.y))) throw Error('Entrada inválida');
  }
}
module.exports={ENGINE,header,validate};
