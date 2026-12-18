'use strict';
const {Worker}=require('node:worker_threads');
const {abrirNavegador}=require('../herramientas/abrir_navegador');
class Limit{
  constructor(size){
    if(!Number.isSafeInteger(size)||size<1||size>64)throw Error('Tamaño de pool inválido');
    this.size=size;this.active=0;this.peak=0;this.waiting=[];
  }
  async use(signal,fn){
    signal.throwIfAborted();
    if(this.active>=this.size){
      await new Promise((resolve,reject)=>{
        const take=()=>{signal.removeEventListener('abort',cancel);resolve();};
        const cancel=()=>{this.waiting.splice(this.waiting.indexOf(take),1);reject(signal.reason);};
        signal.addEventListener('abort',cancel,{once:true});
        this.waiting.push(take);
      });
    }else this.active++;
    this.peak=Math.max(this.active,this.peak);
    try{signal.throwIfAborted();return await fn();}
    finally{if(this.waiting.length)this.waiting.shift()();else this.active--;}
  }
}
class Simulations extends Limit{
  constructor(size=2){super(size);this.idle=[];}
  run(spec,options,signal){
    return this.use(signal,async()=>{
      const worker=this.idle.pop()||new Worker(require.resolve('./worker'));
      try{
        const value=await new Promise((resolve,reject)=>{
          const cancel=()=>reject(signal.reason);
          const fail=()=>reject(Error('Worker interrumpido'));
          worker.once('message',resolve);
          worker.once('error',reject);
          worker.once('exit',fail);
          signal.addEventListener('abort',cancel,{once:true});
          worker.postMessage({spec,options});
          worker.cleanup=()=>{
            signal.removeEventListener('abort',cancel);
            worker.off('message',resolve);worker.off('error',reject);worker.off('exit',fail);
          };
        });
        if(value.error)throw Error(value.error);
        this.idle.push(worker);
        return value.result;
      }catch(error){await worker.terminate();throw error;}
      finally{worker.cleanup?.();}
    });
  }
  close(){return Promise.all(this.idle.splice(0).map(w=>w.terminate()));}
}
class Browsers extends Limit{
  constructor(size=1){super(size);}
  use(signal,fn){
    return super.use(signal,async()=>{
      if(!this.browser?.isConnected()){
        this.opening??=abrirNavegador().finally(()=>{this.opening=null;});
        this.browser=await this.opening;
      }
      signal.throwIfAborted();
      return fn(this.browser);
    });
  }
  async close(){await this.browser?.close();}
}
module.exports={Limit,Simulations,Browsers};
