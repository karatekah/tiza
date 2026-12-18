'use strict';
const transitions={
  inicio:['planificar'],
  planificar:['disenar','validar_spec'],
  disenar:['validar_spec','decidir'],
  reparar:['validar_spec','decidir'],
  validar_spec:['simular_partida','decidir'],
  simular_partida:['empaquetar','decidir'],
  empaquetar:['probar_juego','decidir'],
  probar_juego:['evaluar','decidir'],
  evaluar:['decidir'],
  decidir:['reparar','validar_spec','publicar','verificar_entrega'],
  publicar:['verificar_entrega'],
  verificar_entrega:['listo'],
  listo:[],error:[]
};
function transition(from,to) {
  if(to!=='error'&&!transitions[from]?.includes(to)) throw Error('Transición inesperada '+from+' → '+to);
  return to;
}
module.exports={transition};
