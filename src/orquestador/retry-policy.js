'use strict';
const MAX_REPARACIONES=3;
function budget(options) {
  const tope=Number(options.topeMs??process.env.TOPE_MS)||240000;
  return Math.min(options.demo?165000:2147483647,Math.max(1,Math.floor(tope)));
}
function classify(check) {
  if(check.id.startsWith("invariante_") || check.no_ejecutada || ['contrato_invalido','verificar_sin_excepciones','sin_excepciones',
    'validar_sin_excepciones','replay_equivalente','determinista','gancho_de_pruebas','prueba_completada',
    'sin_errores_de_consola','control_cambia_estado','control_cambia_pixeles'].includes(check.id)) return 'motor';
  return 'configuracion';
}
module.exports={MAX_REPARACIONES,budget,classify};
