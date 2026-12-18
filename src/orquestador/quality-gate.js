'use strict';
/**
 * @typedef {{id:string, etapa:string, pasa:boolean, bloqueante:boolean, esperado:unknown, medido:unknown, detalle?:string}} Check
 * @typedef {{code:string, message:string}} ToolError
 */
/** @template T
 * @typedef {{success:boolean,status:'passed'|'failed'|'skipped'|'timeout',durationMs:number,data?:T,checks:Check[],errors:ToolError[]}} ToolResult
 */
/** @type {Record<string,string[]>} */
const requeridas = {
  validar_spec: ['spec_es_objeto','mecanica_existe','esquema_mecanica','fuentes_presentes','fuentes_completas'],
  simular_partida: ['ganable','no_gana_sin_jugar','estado_cumple_contrato','determinista'],
  probar_juego: ['gancho_de_pruebas','jugar_inicia_partida','lienzo_visible','lienzo_no_vacio','llega_a_ganado','control_cambia_estado','control_cambia_pixeles','sin_errores_de_consola','cero_peticiones_externas'],
  verificar_entrega: ['archivo_carga','archivo_jugar_funciona','archivo_lienzo_no_vacio','archivo_cero_peticiones_externas','archivo_cero_errores']
};
/** @param {string} etapa @param {any} data @returns {ToolResult<any>} */
function normalizar(etapa, data, durationMs = 0) {
  /** @type {Check[]} */
  const checks = [];
  const ids = new Set();
  const cumple = requeridas[etapa];
  /** @type {(id:string,pasa:boolean,medido:unknown)=>number} */
  const emitir = (id, pasa, medido) => checks.push({id, etapa, pasa, bloqueante:true, esperado:true, medido});
  if (!cumple) {
    const ok = etapa === 'empaquetar' ? typeof data?.ruta === 'string' && data.bytes > 0 :
      etapa === 'publicar' && !!data?.url && !!data.url_descarga && !!data.qr_data_url;
    emitir(etapa, ok && data?.pasa !== false, ok);
  } else {
    let invalido = typeof data?.pasa !== 'boolean' || !Array.isArray(data?.pruebas) || !data.pruebas.length;
    for (const c of Array.isArray(data?.pruebas) ? data.pruebas : []) {
      if (typeof c?.id !== 'string' || !c.id.trim() || ids.has(c.id) ||
          typeof c.pasa !== 'boolean' || typeof c.bloqueante !== 'boolean' ||
          !Object.hasOwn(c,'esperado') || !Object.hasOwn(c,'medido')) {
        invalido = true;
        continue;
      }
      ids.add(c.id);
      checks.push({...c, etapa, bloqueante: c.bloqueante || cumple.includes(c.id)});
    }
    if (data?.pasa && (cumple.some(id => !ids.has(id)) || checks.some(c => !c.pasa && c.bloqueante))) invalido = true;
    if (!data?.pasa && !checks.some(c => !c.pasa && c.bloqueante)) invalido = true;
    if (etapa==='verificar_entrega') {
      const completo = cumple.every(id=>checks.some(c=>c.id===id && c.pasa));
      if (typeof data?.archivo !== 'boolean' || data.archivo!==completo) invalido=true;
      const remote=['url_carga','url_jugar_funciona','url_lienzo_no_vacio','url_cero_peticiones_externas','url_cero_errores','url_mismo_contenido'];
      const urlOK=remote.every(id=>checks.some(c=>c.id===id && c.pasa));
      if(data?.publicacion===true && !urlOK || data?.publicacion===false && data.pasa===true ||
         data?.publicacion==null && checks.some(c=>c.id.startsWith('url_'))){
        emitir('contrato_publicacion',false,'Faltan pruebas del enlace o se contradicen');
      }
    }
    if (invalido) emitir('contrato_invalido', false, 'Informe ausente, incompleto o contradictorio');
  }
  const errors = checks.filter(c => !c.pasa && c.bloqueante).map(c=>({code:c.id, message:c.detalle || String(c.medido)}));
  return {success:!errors.length,status:errors.length?'failed':'passed',durationMs,data,checks,errors};
}
/** @param {string} etapa @param {string} message @param {'timeout'|'failed'|'skipped'} status @returns {ToolResult<never>} */
function omitida(etapa, message, status='skipped', durationMs=0) {
  const code = 'herramienta_' + etapa;
  return {success:false,status,durationMs,errors:[{code,message}],
    checks:[{id:code,etapa,pasa:false,bloqueante:true,esperado:'ejecutada',medido:status,detalle:message}]};
}
module.exports = {normalizar,omitida};
