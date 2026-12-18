'use strict';
const {context,trace,SpanStatusCode}=require('@opentelemetry/api');
const {BasicTracerProvider,SimpleSpanProcessor,ConsoleSpanExporter}=require('@opentelemetry/sdk-trace-base');
const provider = new BasicTracerProvider({spanProcessors:process.env.TIZA_OTEL_CONSOLE==='1'
  ?[new SimpleSpanProcessor(new ConsoleSpanExporter())]:[]});
const tracer=provider.getTracer('tiza-engine',require('../../package.json').version);
function start() {
  const root=tracer.startSpan('crearJuego');
  const parent=trace.setSpan(context.active(),root);
  return {root, child:name=>tracer.startSpan(name,{},parent)};
}
function finish(span,ok) {
  span.setStatus({code:ok?SpanStatusCode.OK:SpanStatusCode.ERROR});
  span.end();
}
function summary(list) {
  const times=list.map(m=>m.durationMs).sort((a,b)=>a-b);
  const q=p=>times[Math.ceil(p*times.length)-1]||0;
  const byPlugin={};
  for(const e of list.filter(e=>e.plugin&&e.status!=='passed')) byPlugin[e.plugin]=(byPlugin[e.plugin]||0)+1;
  const repairs=list.filter(m=>m.etapa==='reparar');
  const cache=list.filter(m=>m.cacheable);
  return {reparaciones:repairs.length,porcentajeReparadas:repairs.length?100*repairs.filter(m=>m.aceptada).length/repairs.length:null,
    porcentajeCache:cache.length?100*cache.filter(m=>m.origen==='cache').length/cache.length:null,
    p50:q(.5),p95:q(.95),p99:q(.99),fallosPorPlugin:byPlugin,
    tokens:list.reduce((m,e)=>{if(e.proveedor && e.origen==='ejecucion')m[e.proveedor]=(m[e.proveedor]||0)+e.tokens;return m;},{}),
    cacheHits:list.filter(e=>e.origen==='cache').length,
    divergencias:list.filter(e=>e.divergencia).length,regresiones:list.filter(e=>e.regresion).length,
    rssMax:Math.max(0,...list.map(e=>e.rss))};
}
// El historial de trabajo completo vive en el almacén del pedido. El log
// técnico nunca copia prompts, configuraciones, capturas, mensajes ni URLs.
function logEvent({t,hora,etapa,tipo,datos}){
  const {intento,version,decision}=datos||{};
  return {t,hora,etapa,tipo,datos:{intento,version,decision}};
}
module.exports={start,finish,summary,logEvent};
