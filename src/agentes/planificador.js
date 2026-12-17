// Planificador: del pedido del docente al contrato.json (qué significa «terminado» antes de construir).
'use strict';
const R = require('./recursos');
const proveedor = require('./proveedor');

// Pruebas que el bucle ejecuta de verdad con código; se añaden siempre al contrato, las pida o no el modelo.
const PRUEBAS_DE_CODIGO = [
  { id: 'spec_valida', descripcion: 'La spec cumple el esquema de la mecánica y sus rangos (validar_spec).', bloqueante: true },
  { id: 'ganable', descripcion: 'Un jugador ideal gana la partida dentro del tope de pasos (simular_partida).', bloqueante: true },
  { id: 'no_gana_sin_jugar', descripcion: 'Una pasada sin entradas NO gana (simular_partida).', bloqueante: true },
  { id: 'exactitud_educativa', descripcion: 'Lo que el juego mide coincide con la hoja de datos (M.verificar).', bloqueante: true },
  { id: 'navegador', descripcion: 'En el navegador: los controles cambian estado y píxeles, el lienzo no está vacío, llega a «ganado», sin errores de consola ni peticiones externas (probar_juego).', bloqueante: true },
  { id: 'entrega', descripcion: 'El archivo publicado abre y se juega sin red (verificar_entrega).', bloqueante: false }
];

function esquemaContrato(nombres) {
  const texto = { type: 'string' };
  return {
    type: 'object',
    properties: {
      titulo_sugerido: texto,
      objetivo_aprendizaje: { type: 'string', description: 'Una oración: qué sabrá hacer o explicar el estudiante al terminar.' },
      grado: { type: 'string', description: 'Por ejemplo «4.º de primaria».' },
      mecanica: { type: 'string', enum: nombres },
      por_que_mecanica: texto,
      controles: { type: 'array', items: texto },
      condicion_victoria: texto,
      hoja_datos: {
        type: 'array',
        items: { type: 'object', properties: { dato: texto, valor: texto, fuente: texto, url: texto }, required: ['dato', 'valor', 'fuente'] }
      },
      ideas_erroneas: { type: 'array', items: texto, description: 'Ideas equivocadas frecuentes que el juego debe atacar.' },
      pruebas: {
        type: 'array',
        items: { type: 'object', properties: { id: texto, descripcion: texto, bloqueante: { type: 'boolean' } }, required: ['id', 'descripcion', 'bloqueante'] }
      }
    },
    required: ['objetivo_aprendizaje', 'grado', 'mecanica', 'por_que_mecanica', 'controles', 'condicion_victoria', 'hoja_datos', 'ideas_erroneas', 'pruebas']
  };
}

const SISTEMA = [
  'Eres el Planificador de un sistema que arma minijuegos educativos para docentes de primaria del Perú.',
  'No escribes código ni el juego: escribes el CONTRATO que acuerda qué significa «terminado» antes de construir.',
  'Reglas:',
  '- Escribe todo en español claro, para un docente.',
  '- Elige UNA mecánica de la lista del motor; no existen otras. Si el tema no encaja del todo, elige la más cercana y dilo en «por_que_mecanica».',
  '- La hoja de datos solo lleva hechos que puedas respaldar. Si el hecho está en las hojas de datos que te paso, cópialo de ahí con su fuente y url tal cual. No inventes cifras ni fuentes; si no tienes fuente, no pongas el hecho.',
  '- «ideas_erroneas»: de una a tres ideas equivocadas habituales en ese grado sobre el tema, que el juego debe ayudar a corregir.',
  '- «pruebas»: comprobaciones concretas y medibles (id corto en minúsculas con guiones bajos). Marca como bloqueantes las de exactitud y las de que el juego se pueda ganar.',
  '- No pidas datos personales de estudiantes ni los incluyas.'
].join('\n');

// planificar(pedido, {limiteMs}) → {contrato, uso, ms, proveedor, modelo, simulado, nota}
async function planificar(pedido, opciones) {
  const op = opciones || {};
  const mecanicas = R.mecanicas();
  const nombres = Object.keys(mecanicas);
  if (!nombres.length) throw new Error('el motor no tiene ninguna mecánica cargada (src/motor/mecanicas)' + (R.mecanicas.error ? ': ' + R.mecanicas.error : ''));
  const descripcion = nombres.map((n) => '- ' + n + ': ' + (mecanicas[n].descripcion || '(sin descripción)')).join('\n');
  const hojas = R.hojas().map((h) => 'datos/' + h.archivo + ':\n' + JSON.stringify(h.hoja)).join('\n\n') || '(no hay hojas de datos)';
  const usuario = [
    'Pedido del docente: «' + String(pedido) + '»',
    '',
    'Mecánicas disponibles en el motor (elige una por su nombre exacto):',
    descripcion,
    '',
    'Hojas de datos verificadas (toma de aquí los hechos y sus fuentes cuando apliquen):',
    hojas
  ].join('\n');

  const r = await proveedor.generar({
    sistema: SISTEMA, usuario, esquema: esquemaContrato(nombres), temperatura: 0.3, limiteMs: op.limiteMs,
    alReintento: op.alReintento, simulado: { rol: 'planificador', pedido }
  });
  const contrato = Object.assign({}, r.json || {});

  // Normalización con código: la mecánica tiene que existir y las pruebas de código van siempre.
  const ajustes = [];
  if (!mecanicas[contrato.mecanica]) {
    const e = proveedor.elegirMecanicaPorPalabras(pedido);
    ajustes.push('la mecánica «' + contrato.mecanica + '» no existe; se usa «' + e.nombre + '» (' + e.motivo + ')');
    contrato.mecanica = e.nombre;
  }
  for (const k of ['controles', 'hoja_datos', 'ideas_erroneas', 'pruebas']) if (!Array.isArray(contrato[k])) contrato[k] = [];
  if (!contrato.grado) contrato.grado = proveedor.gradoDelPedido(pedido) || '';
  const ids = new Set(contrato.pruebas.map((p) => p && p.id));
  for (const p of PRUEBAS_DE_CODIGO) if (!ids.has(p.id)) contrato.pruebas.push(Object.assign({ origen: 'codigo' }, p));
  contrato.pedido_original = String(pedido);
  if (ajustes.length) contrato.ajustes_del_sistema = ajustes;

  return { contrato, uso: r.uso, ms: r.ms, proveedor: r.proveedor, modelo: r.modelo, simulado: !!r.simulado, nota: r.nota || '' };
}

module.exports = { planificar, esquemaContrato, PRUEBAS_DE_CODIGO };
