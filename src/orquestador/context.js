'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {AsyncLocalStorage}=require('node:async_hooks');
const {performance}=require('node:perf_hooks');
const {hash}=require('../motor/replay/serializer');
const {transition}=require('./transitions');
const {store,fingerprint}=require('./checkpoint-store');
const {budget}=require('./retry-policy');
const telemetry=require('./telemetry');
const current=new AsyncLocalStorage();
const signal=()=>current.getStore();
class Execution {
  constructor(dir,op) {
    this.op=op;
    this.start=Date.now();
    this.deadline=this.start+budget(op);
    this.signal=AbortSignal.any([AbortSignal.timeout(budget(op)),...(op.signal?[op.signal]:[])]);
    this.state='inicio';
    this.metrics=[];
    this.dir=dir;
    this.checkpoints=store(path.join(dir,'checkpoints'));
    this.cache=op.cacheDir===false||op.demo&&!op.cacheDir?null:store(op.cacheDir||path.resolve(__dirname,'../../.tiza/cache'));
    this.build=fingerprint();
    this.spans=telemetry.start();
  }
  move(next) {this.state=transition(this.state,next);}
  check() {
    this.signal.throwIfAborted();
    if(Date.now()>=this.deadline) throw new DOMException('Presupuesto agotado','TimeoutError');
  }
  async step(etapa,input,execute,{cache=false,save=true,maxMs,restore=x=>x,pack=x=>x}={}) {
    this.check();
    this.move(etapa);
    const key=hash([this.build,etapa,input]);
    const span=this.spans.child(etapa);
    const start=performance.now();
    const metric={etapa,cacheable:!!(cache&&this.cache),origen:'ejecucion',status:'failed',plugin:this.plugin,key};
    const stageSignal=maxMs?AbortSignal.any([this.signal,AbortSignal.timeout(Math.floor(maxMs))]):this.signal;
    try {
      let result;
      if (save && this.op.recuperar) {
        const old=this.checkpoints.get(key);
        if(old){result=restore(old);if(result)metric.origen='checkpoint';}
      }
      if (!result && cache && this.cache) {
        const entry=this.cache.get(key);
        if(entry){result=restore(entry);if(result)metric.origen='cache';}
      }
      if(!result) result=await current.run(stageSignal,()=>execute(stageSignal));
      this.check();
      stageSignal.throwIfAborted();
      if(result?.pasa!==false){
        metric.status='passed';
        if(save || cache && this.cache){
          const value=pack(result);
          if(save && metric.origen!=='checkpoint') this.checkpoints.put(key,value);
          if(cache && this.cache && metric.origen==='ejecucion') this.cache.put(key,value);
        }
      }
      if(result?.uso && metric.origen==='ejecucion') {
        metric.tokens=(result.uso.entrada||0)+(result.uso.salida||0);
        metric.proveedor=result.proveedor;
      }
      metric.divergencia=result?.pruebas?.some(c=>c.id==='replay_equivalente'&&!c.pasa)||false;
      return result;
    } catch(e) {
      if(stageSignal.aborted || e.name==='TimeoutError')metric.status='timeout';
      throw e;
    } finally {
      metric.durationMs=Math.round((performance.now()-start)*100)/100;
      metric.rss=process.memoryUsage().rss;
      this.metrics.push(metric);
      span.setAttributes({status:metric.status,origen:metric.origen,rss:metric.rss,tokens:metric.tokens||0,
        plugin:metric.plugin||'',proveedor:metric.proveedor||'',divergencia:!!metric.divergencia});
      telemetry.finish(span,metric.status==='passed');
      fs.appendFileSync(path.join(this.dir,'metricas.jsonl'),JSON.stringify(metric)+'\n');
      this.op.onMetric?.(metric);
    }
  }
  finish(ok) {
    telemetry.finish(this.spans.root,ok);
    return telemetry.summary(this.metrics);
  }
}
module.exports={Execution,signal};
