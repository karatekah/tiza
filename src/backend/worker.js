'use strict';
const {parentPort}=require('node:worker_threads');
const {simular_partida}=require('../herramientas/simular_partida');
parentPort.on('message',({spec,options})=>{
  try{parentPort.postMessage({result:simular_partida(spec,options)});}
  catch(error){parentPort.postMessage({error:error.message});}
});
