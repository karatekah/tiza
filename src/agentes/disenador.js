// Diseñador: del contrato a la spec (JSON conforme a M.esquema). Nunca escribe código.
// Al reparar recibe SOLO las pruebas fallidas y la spec anterior.
'use strict';
const R = require('./recursos');
const proveedor = require('./proveedor');

const SISTEMA = [
  'Eres el Diseñador de minijuegos educativos para primaria. Tu única salida es un objeto JSON: la «spec» que configura un motor de juego ya hecho.',
  'Reglas:',
  '- No escribes código. Solo rellenas la spec respetando el esquema: tipos, campos obligatorios, mínimos, máximos y listas cerradas.',
  '- Todos los textos en español, cortos, con vocabulario del grado indicado. Sin tecnicismos innecesarios.',
  '- Los datos y cifras salen de la hoja de datos del contrato. No inventes hechos ni fuentes; copia cada fuente en «fuentes».',
  '- El juego tiene que poder ganarse jugando bien y NO ganarse sin jugar. Un programa lo va a simular y medir: si un nivel no se puede ganar, la spec se rechaza.',
  '- Los sprites son SVG sencillos (viewBox «0 0 100 100», formas básicas, sin scripts, sin enlaces externos, sin texto). Si dudas, deja el sprite fuera: el motor dibuja un respaldo.',
  '- Cuando te pasen pruebas fallidas, corrige lo mínimo necesario para que pasen y conserva todo lo demás tal cual.'
].join('\n');

// disenar({contrato, pedido, reparacion?: {specAnterior, pruebasFallidas}}, {limiteMs}) → {spec, uso, ms, proveedor, modelo, simulado, nota}
async function disenar(entrada, opciones) {
  const op = opciones || {};
  const { contrato, pedido, reparacion } = entrada;
  const nombre = (reparacion && reparacion.specAnterior && reparacion.specAnterior.mecanica) || (contrato && contrato.mecanica);
  const M = R.mecanicas()[nombre];
  if (!M) throw new Error('la mecánica «' + nombre + '» no está en el motor');
  const ej = R.ejemploDe(nombre,contrato?.tema);

  const patch = require('../orquestador/stages/patch');
  const solicitud = reparacion && patch.request(reparacion);
  const usuario = solicitud ? solicitud.prompt : [
      'Pedido del docente: «' + String(pedido || (contrato && contrato.pedido_original) || '') + '»',
      '',
      'Contrato acordado:',
      JSON.stringify(contrato, null, 1),
      '',
      'Esquema de la spec de la mecánica «' + nombre + '» (cúmplelo al pie de la letra):',
      JSON.stringify(M.esquema),
      '',
      ej ? 'Spec de ejemplo de esta mecánica, ya probada (úsala de guía de estructura y de valores que funcionan; adapta textos, niveles y arte al pedido):\n' + JSON.stringify(ej.spec)
         : '(No hay spec de ejemplo para esta mecánica.)'
    ].join('\n');

  const r = await proveedor.generar({
    soloLocal:op.soloLocal===true,
    sistema: solicitud ? 'Repara sólo los valores relacionados con los fallos. Devuelve baseHash, reason y operations replace. En value codifica cada escalar con JSON.stringify.' : SISTEMA,
    usuario, esquema: solicitud ? solicitud.schema : M.esquema, temperatura: reparacion ? 0.2 : 0.5, limiteMs: op.limiteMs,
    alReintento: op.alReintento, simulado: { rol: 'disenador', contrato, reparacion }
  });
  let cambio;
  if (reparacion) {
    cambio = r.simulado ? patch.proposal(reparacion.specAnterior,r.json) : {
      ...r.json, operations:r.json.operations.map(o=>({...o,value:JSON.parse(o.value)}))
    };
  }
  if (op.soloLocal && cambio?.operations.length > 1) {
    // Un ejemplo puede diferir también en parámetros correctos del generador.
    // Admitir sólo una sustitución que repare la configuración por sí sola.
    const {validar_spec}=require('../herramientas/validar_spec');
    const base=reparacion.specAnterior;
    const single=cambio.operations.find(operation=>{
      const candidate=patch.applyPatch(base,{...cambio,operations:[operation]});
      return validar_spec(candidate).pasa;
    });
    if(!single)throw Error('No se encontró un parche local de un solo campo');
    cambio={...cambio,operations:[single]};
  }
  const spec = reparacion ? patch.applyPatch(reparacion.specAnterior,cambio) : r.json;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('el Diseñador no devolvió un objeto de spec');
  if (!spec.mecanica) spec.mecanica = nombre;
  return {
    spec, cambio, uso: r.uso, ms: r.ms, proveedor: r.proveedor, modelo: r.modelo, simulado: !!r.simulado, nota: r.nota || '',
    defecto_intencional: !!r.defecto_intencional
  };
}

module.exports = { disenar };
