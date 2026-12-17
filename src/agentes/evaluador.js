// Evaluador: contexto nuevo y escéptico. No ve el pedido ni la conversación del Diseñador: solo contrato,
// texto visible, informe de pruebas y (si el proveedor admite imágenes) las capturas PNG.
// Devuelve hallazgos {id, gravedad:'grave'|'leve', evidencia, sugerencia}. Lo visual no bloquea por sí solo.
'use strict';
const fs = require('fs');
const proveedor = require('./proveedor');

const ESQUEMA = {
  type: 'object',
  properties: {
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Identificador corto en minúsculas con guiones bajos.' },
          gravedad: { type: 'string', enum: ['grave', 'leve'] },
          categoria: { type: 'string', enum: ['exactitud', 'claridad', 'visual'] },
          evidencia: { type: 'string', description: 'Cita textual del juego o dato del informe que lo demuestra.' },
          sugerencia: { type: 'string', description: 'Cambio concreto en la spec que lo arregla.' }
        },
        required: ['id', 'gravedad', 'categoria', 'evidencia', 'sugerencia']
      }
    },
    resumen: { type: 'string' }
  },
  required: ['hallazgos', 'resumen']
};

const SISTEMA = [
  'Eres el Evaluador de un minijuego educativo para primaria. No lo construiste tú y desconfías: quien construye suele calificar su trabajo con indulgencia.',
  'Tu trabajo es encontrar errores reales de EXACTITUD y de CLARIDAD para el grado. No elogies. Si no hay evidencia, no hay hallazgo.',
  'Revisa:',
  '1. Exactitud: cada afirmación del texto visible frente a la hoja de datos del contrato y a los valores medidos del informe. Una cifra o relación que contradiga la hoja de datos o lo medido es «grave».',
  '2. Ideas erróneas: si un texto refuerza una de las ideas erróneas del contrato, es «grave».',
  '3. Claridad para el grado: instrucciones que un niño de ese grado no entendería, frases largas, tecnicismos, ortografía. Normalmente «leve»; «grave» solo si impide saber qué hacer.',
  '4. Capturas (si las hay): responde para ti estas preguntas cerradas: ¿se ve el objeto principal?, ¿el texto se lee y no se sale de la pantalla?, ¿se entiende qué hacer? Lo que veas ahí va con categoría «visual». Tu lectura de imágenes es aproximada: no afirmes posiciones exactas.',
  'Cada hallazgo lleva evidencia textual (cita exacta o id de prueba con su valor medido) y una sugerencia concreta. Sin hallazgos, devuelve la lista vacía.',
  'Responde en español.'
].join('\n');

// evaluar({contrato, textoVisible, informe, capturas:[rutas png]}, {limiteMs}) → {hallazgos, resumen, imagenes_enviadas, uso, …}
async function evaluar(entrada, opciones) {
  const op = opciones || {};
  const { contrato, textoVisible, informe, capturas } = entrada;
  const imagenes = [];
  if (proveedor.admiteImagenes()) {
    for (const ruta of (capturas || []).slice(0, 3)) {
      try { imagenes.push({ mime: 'image/png', base64: fs.readFileSync(ruta).toString('base64') }); } catch (e) { /* captura ausente: no se envía */ }
    }
  }
  // Las pruebas de dibujo y color no dicen nada del contenido; de las que pasan basta el valor medido.
  const pruebas = ((informe && informe.pruebas) || []).filter((p) => !/^(sprite_|sprites_|color_)/.test(String(p.id)))
    .map((p) => p.pasa ? { id: p.id, pasa: true, medido: p.medido } : { id: p.id, pasa: false, bloqueante: p.bloqueante, esperado: p.esperado, medido: p.medido });
  const usuario = [
    'Contrato:',
    JSON.stringify(contrato, null, 1),
    '',
    'Texto visible del juego (tal como lo lee el estudiante):',
    Array.isArray(textoVisible) ? textoVisible.join('\n') : String(textoVisible || '(no se pudo extraer)'),
    '',
    'Informe de pruebas ejecutadas por código (con valores medidos):',
    JSON.stringify({ pruebas, mediciones: informe && informe.mediciones }, null, 1),
    '',
    imagenes.length ? 'Se adjuntan ' + imagenes.length + ' capturas del juego (inicio, jugando, final).' : 'No se adjuntan capturas.'
  ].join('\n');

  const r = await proveedor.generar({
    sistema: SISTEMA, usuario, esquema: ESQUEMA, imagenes, temperatura: 0.2, limiteMs: op.limiteMs,
    alReintento: op.alReintento, simulado: { rol: 'evaluador' }
  });
  const crudo = (r.json && Array.isArray(r.json.hallazgos)) ? r.json.hallazgos : [];
  const hallazgos = crudo.filter((h) => h && h.evidencia).map((h, i) => ({
    id: String(h.id || 'hallazgo_' + (i + 1)),
    gravedad: h.gravedad === 'grave' ? 'grave' : 'leve',
    categoria: ['exactitud', 'claridad', 'visual'].includes(h.categoria) ? h.categoria : 'claridad',
    evidencia: String(h.evidencia),
    sugerencia: String(h.sugerencia || '')
  }));
  return {
    hallazgos, resumen: (r.json && r.json.resumen) || '', imagenes_enviadas: r.simulado ? 0 : imagenes.length,
    uso: r.uso, ms: r.ms, proveedor: r.proveedor, modelo: r.modelo, simulado: !!r.simulado, nota: r.nota || ''
  };
}

module.exports = { evaluar, ESQUEMA };
