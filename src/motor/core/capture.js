// Sólo en memoria. Los eventos pendientes de un paso se incluyen al completarlo.
  let recording=null;
  api.grabar=function(){
    if(modo==='jugando')throw Error('La grabación empieza antes de Jugar');
    recording={events:[],finalTick:0,overflow:false};
  };
  api.grabacion=function(){
    if(!recording)return null;
    if(recording.overflow)throw Error('Grabación fuera del límite de replay');
    return structuredClone({events:recording.events.filter(e=>e.tick<recording.finalTick),finalTick:recording.finalTick});
  };
