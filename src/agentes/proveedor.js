// Capa fina de «proveedor» de modelo.
//   generar({sistema, usuario, esquema, imagenes?}) → {json|texto, uso:{entrada,salida}, ms, proveedor, modelo}
// Orden: Gemini (REST) → Cerebras → OpenRouter. Sin ninguna clave: proveedor `simulado`, determinista y SIN modelo
// (arma sus respuestas con las specs de ejemplo). Lo simulado siempre vuelve con `simulado: true` y una `nota`
// que dice «modo simulado (sin modelo)»; aquí nunca se finge que hubo un modelo.
'use strict';
const R = require('./recursos');

const MARCA_SIMULADO = 'modo simulado (sin modelo)';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const CEREBRAS_BASE = 'https://api.cerebras.ai/v1';
const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

const usoTotal = { entrada: 0, salida: 0, llamadas: 0 };
const cache = { modeloGemini: null, modeloCerebras: null, modeloOpenRouter: null, varianteGemini: 0, formatoOpenAI: {} };

function num(v, porDefecto) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : porDefecto; }
const {signal}=require('../orquestador/context');
function esperar(ms) { return require('node:timers/promises').setTimeout(ms,undefined,{signal:signal()}); }

function clavesDisponibles() {
  const lista = [];
  if (process.env.GEMINI_API_KEY) lista.push('gemini');
  if (process.env.CEREBRAS_API_KEY) lista.push('cerebras');
  if (process.env.OPENROUTER_API_KEY) lista.push('openrouter');
  return lista;
}

function esSimulado() { return clavesDisponibles().length === 0; }

// Solo Gemini recibe capturas; a los respaldos compatibles con OpenAI no se les envían imágenes.
function admiteImagenes() { return clavesDisponibles()[0] === 'gemini'; }

// Para GET /api/estado. No hace llamadas de red.
function info() {
  const orden = clavesDisponibles();
  if (!orden.length) return { proveedor: 'simulado', modelo: 'ninguno: ' + MARCA_SIMULADO, simulado: true, respaldos: [] };
  const p = orden[0];
  let modelo;
  if (p === 'gemini') modelo = process.env.GEMINI_MODEL || cache.modeloGemini || '(se elige con ListModels en la primera llamada)';
  else if (p === 'cerebras') modelo = process.env.CEREBRAS_MODEL || cache.modeloCerebras || '(se elige de la lista de modelos en la primera llamada)';
  else modelo = process.env.OPENROUTER_MODEL || cache.modeloOpenRouter || '(se elige de la lista de modelos en la primera llamada)';
  return { proveedor: p, modelo, simulado: false, respaldos: orden.slice(1) };
}

function usoAcumulado() { return Object.assign({}, usoTotal); }

// ---------------------------------------------------------------------------------------------------------------
// HTTP con tiempo límite y reintentos (espera exponencial + variación aleatoria ante 429/5xx y fallos de red)
// ---------------------------------------------------------------------------------------------------------------

class ErrorProveedor extends Error {
  constructor(mensaje, extra) { super(mensaje); Object.assign(this, extra || {}); }
}

async function pedirJson(url, opciones, limiteMs) {
  const respuesta = await fetch(url, Object.assign({}, opciones, { signal: AbortSignal.any([signal(),AbortSignal.timeout(Math.max(1, Math.floor(limiteMs)))].filter(Boolean)) }));
  const texto = await respuesta.text();
  let cuerpo = null;
  try { cuerpo = texto ? JSON.parse(texto) : null; } catch (e) { cuerpo = null; }
  if (!respuesta.ok) {
    const detalle = (cuerpo && (cuerpo.error && (cuerpo.error.message || cuerpo.error) || cuerpo.message)) || texto.slice(0, 300);
    throw new ErrorProveedor('HTTP ' + respuesta.status + ': ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)).slice(0, 400), {
      estado: respuesta.status,
      reintentarEn: Number(respuesta.headers.get('retry-after')) || 0
    });
  }
  if (cuerpo == null) throw new ErrorProveedor('respuesta que no es JSON: ' + texto.slice(0, 200), { estado: 0, reintentable: true });
  return cuerpo;
}

function esReintentable(e) {
  if (e.reintentable) return true;
  if (e.estado === 429 || (e.estado >= 500 && e.estado <= 599)) return true;
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return true;
  if (e.name === 'TypeError' && /fetch failed/i.test(e.message)) return true; // fallo de red de fetch
  return false;
}

// Ejecuta `fn(msRestantes)` con reintentos. `hasta` = instante (ms epoch) tras el cual ya no se intenta más.
async function conReintentos(fn, { hasta, alReintento }) {
  const maximo = num(process.env.LLM_REINTENTOS, 3);
  const porLlamada = num(process.env.LLM_TIMEOUT_MS, 75000);
  let ultimo;
  for (let intento = 1; intento <= maximo; intento++) {
    signal()?.throwIfAborted();
    const restante = hasta - Date.now();
    if (restante < 1500) throw ultimo || new ErrorProveedor('sin tiempo para llamar al modelo', { sinTiempo: true });
    try {
      return await fn(Math.min(porLlamada, restante));
    } catch (e) {
      ultimo = e;
      if (!esReintentable(e) || intento === maximo) throw e;
      const base = Math.min(8000, 1000 * Math.pow(2, intento - 1));
      const pausa = Math.max(base * (0.5 + Math.random()), (e.reintentarEn || 0) * 1000); // la variación va aquí, no en la lógica del juego
      if (Date.now() + pausa > hasta - 1500) throw e;
      if (alReintento) alReintento({ intento, pausaMs: Math.round(pausa), motivo: e.message });
      await esperar(pausa);
    }
  }
  throw ultimo;
}

function analizarJson(texto) {
  let t = String(texto || '').trim();
  const cerca = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (cerca) t = cerca[1].trim();
  try { return JSON.parse(t); } catch (e) {
    const i = t.indexOf('{'); const f = t.lastIndexOf('}');
    if (i >= 0 && f > i) { try { return JSON.parse(t.slice(i, f + 1)); } catch (e2) { /* cae abajo */ } }
    throw new ErrorProveedor('el modelo no devolvió JSON válido: ' + t.slice(0, 160), { reintentable: true });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Gemini
// ---------------------------------------------------------------------------------------------------------------

// JSON Schema → subconjunto que acepta `responseJsonSchema` (se quitan claves que Gemini no documenta).
const CLAVES_JSON_SCHEMA = ['type', 'properties', 'required', 'additionalProperties', 'enum', 'format', 'minimum', 'maximum',
  'items', 'prefixItems', 'minItems', 'maxItems', 'title', 'description', 'anyOf'];
function aJsonSchemaGemini(e) {
  if (Array.isArray(e)) return e.map(aJsonSchemaGemini);
  if (!e || typeof e !== 'object') return e;
  const s = {};
  for (const k of CLAVES_JSON_SCHEMA) {
    if (!(k in e)) continue;
    if (k === 'properties') { s.properties = {}; for (const p of Object.keys(e.properties)) s.properties[p] = aJsonSchemaGemini(e.properties[p]); }
    else if (k === 'items' || k === 'additionalProperties') s[k] = (typeof e[k] === 'object') ? aJsonSchemaGemini(e[k]) : e[k];
    else if (k === 'anyOf' || k === 'prefixItems') s[k] = e[k].map(aJsonSchemaGemini);
    else if (k === 'format') { if (['date-time', 'date', 'time'].includes(e.format)) s.format = e.format; }
    else s[k] = e[k];
  }
  if ('const' in e && !('enum' in s)) s.enum = [e.const];
  return s;
}

// JSON Schema → `responseSchema` (subconjunto de OpenAPI 3.0: tipos en mayúsculas, sin additionalProperties,
// los objetos sin propiedades declaradas se quitan porque Gemini los rechaza).
function aEsquemaGemini(e) {
  if (!e || typeof e !== 'object') return null;
  let tipo = e.type; let anulable = e.nullable === true;
  if (Array.isArray(tipo)) { anulable = anulable || tipo.includes('null'); tipo = tipo.find((t) => t !== 'null'); }
  if (!tipo) tipo = e.properties ? 'object' : (e.items ? 'array' : (e.enum ? 'string' : null));
  if (!tipo) return null;
  const s = { type: String(tipo).toUpperCase() };
  if (anulable) s.nullable = true;
  if (typeof e.description === 'string') s.description = e.description;
  if (tipo === 'object') {
    const props = {};
    for (const p of Object.keys(e.properties || {})) { const c = aEsquemaGemini(e.properties[p]); if (c) props[p] = c; }
    if (!Object.keys(props).length) return null; // p. ej. mapa libre de sprites: no se puede expresar aquí
    s.properties = props;
    const req = (e.required || []).filter((p) => props[p]);
    if (req.length) s.required = req;
    s.propertyOrdering = Object.keys(props);
  } else if (tipo === 'array') {
    s.items = aEsquemaGemini(e.items) || { type: 'STRING' };
    if (Number.isFinite(e.minItems)) s.minItems = e.minItems;
    if (Number.isFinite(e.maxItems)) s.maxItems = e.maxItems;
  } else if (tipo === 'string') {
    const en = e.enum || ('const' in e ? [e.const] : null);
    if (en && en.every((v) => typeof v === 'string')) { s.enum = en; s.format = 'enum'; }
  } else if (tipo === 'number' || tipo === 'integer') {
    if (Number.isFinite(e.minimum)) s.minimum = e.minimum;
    if (Number.isFinite(e.maximum)) s.maximum = e.maximum;
  }
  return s;
}

// ListModels una sola vez: el «flash» más reciente con generateContent. No se asume ningún id concreto.
function elegirFlash(modelos) {
  const candidatos = [];
  for (const m of modelos || []) {
    const id = String(m.name || '').replace(/^models\//, '');
    if (!Array.isArray(m.supportedGenerationMethods) || !m.supportedGenerationMethods.includes('generateContent')) continue;
    if (!/^gemini-/.test(id) || !/flash/.test(id)) continue;
    if (/(image|tts|audio|live|embedding|robotics|computer-use|native|thinking-exp)/.test(id)) continue;
    const v = id.match(/^gemini-(\d+(?:\.\d+)?)/);
    candidatos.push({
      id,
      version: v ? parseFloat(v[1]) : 0,
      lite: /lite/.test(id) ? 1 : 0,
      previa: /(preview|exp|latest)/.test(id) ? 1 : 0,
      conFecha: /-\d{3,}$/.test(id) || /\d{2}-\d{2}/.test(id) ? 1 : 0
    });
  }
  // Primero estables sin «lite»; dentro de eso, mayor versión; luego el alias sin sufijo de fecha.
  candidatos.sort((a, b) => (a.lite - b.lite) || (a.previa - b.previa) || (b.version - a.version) || (a.conFecha - b.conFecha) || (a.id.length - b.id.length));
  return candidatos.length ? candidatos[0].id : null;
}

async function modeloGemini(limiteMs) {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL.replace(/^models\//, '');
  if (cache.modeloGemini) return cache.modeloGemini;
  const datos = await pedirJson(GEMINI_BASE + '/models?pageSize=1000', { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } }, Math.min(limiteMs, 20000));
  const elegido = elegirFlash(datos.models);
  if (!elegido) throw new ErrorProveedor('ListModels no devolvió ningún modelo flash con generateContent; define GEMINI_MODEL');
  cache.modeloGemini = elegido;
  return elegido;
}

async function generarGemini({ sistema, usuario, esquema, imagenes, temperatura }, limiteMs) {
  const modelo = await modeloGemini(limiteMs);
  const partes = [{ text: String(usuario || '') }];
  for (const img of imagenes || []) partes.push({ inlineData: { mimeType: img.mime || 'image/png', data: img.base64 } });
  // Variantes de salida estructurada, de la más estricta a la más laxa. Si la API rechaza una (400), se pasa a la siguiente.
  const variantes = esquema ? ['responseJsonSchema', 'responseSchema', 'soloJson'] : ['texto'];
  let ultimo;
  for (let v = esquema ? cache.varianteGemini : 0; v < variantes.length; v++) {
    const cuerpo = { contents: [{ role: 'user', parts: partes }], generationConfig: { temperature: temperatura == null ? 0.4 : temperatura } };
    let sis = String(sistema || '');
    if (variantes[v] !== 'texto') cuerpo.generationConfig.responseMimeType = 'application/json';
    if (variantes[v] === 'responseJsonSchema') cuerpo.generationConfig.responseJsonSchema = aJsonSchemaGemini(esquema);
    if (variantes[v] === 'responseSchema') {
      const conv = aEsquemaGemini(esquema);
      if (!conv) continue;
      cuerpo.generationConfig.responseSchema = conv;
    }
    if (variantes[v] === 'soloJson' || variantes[v] === 'responseSchema') {
      sis += '\n\nResponde SOLO con un objeto JSON que cumpla este JSON Schema:\n' + JSON.stringify(esquema);
    }
    if (sis) cuerpo.systemInstruction = { parts: [{ text: sis }] };
    try {
      const datos = await pedirJson(GEMINI_BASE + '/models/' + encodeURIComponent(modelo) + ':generateContent', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(cuerpo)
      }, limiteMs);
      const cand = datos.candidates && datos.candidates[0];
      const texto = cand && cand.content && Array.isArray(cand.content.parts)
        ? cand.content.parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('') : '';
      if (!texto) {
        const motivo = (cand && cand.finishReason) || (datos.promptFeedback && datos.promptFeedback.blockReason) || 'sin candidatos';
        throw new ErrorProveedor('Gemini no devolvió texto (' + motivo + ')', { reintentable: true });
      }
      const um = datos.usageMetadata || {};
      const uso = { entrada: um.promptTokenCount || 0, salida: (um.candidatesTokenCount || 0) + (um.thoughtsTokenCount || 0) };
      if (esquema) cache.varianteGemini = v;
      return esquema ? { json: analizarJson(texto), uso, modelo, salida_estructurada: variantes[v] } : { texto, uso, modelo };
    } catch (e) {
      ultimo = e;
      if (e.estado === 400 && v < variantes.length - 1) continue; // esquema no aceptado: probar la variante siguiente
      throw e;
    }
  }
  throw ultimo || new ErrorProveedor('Gemini: no hubo variante de esquema utilizable');
}

// ---------------------------------------------------------------------------------------------------------------
// Cerebras y OpenRouter (API compatible con OpenAI)
// ---------------------------------------------------------------------------------------------------------------

async function modeloOpenAI(nombre, base, clave, limiteMs) {
  const variable = nombre === 'cerebras' ? 'CEREBRAS_MODEL' : 'OPENROUTER_MODEL';
  const enCache = nombre === 'cerebras' ? 'modeloCerebras' : 'modeloOpenRouter';
  if (process.env[variable]) return process.env[variable];
  if (cache[enCache]) return cache[enCache];
  const datos = await pedirJson(base + '/models', { headers: { authorization: 'Bearer ' + clave } }, Math.min(limiteMs, 20000));
  const lista = (datos.data || []).map((m) => m).filter((m) => m && m.id);
  let elegido = null;
  if (nombre === 'openrouter') {
    // Solo modelos gratuitos, y de preferencia los que declaran salida estructurada.
    const gratis = lista.filter((m) => /:free$/.test(m.id));
    const conFormato = gratis.filter((m) => Array.isArray(m.supported_parameters) && (m.supported_parameters.includes('structured_outputs') || m.supported_parameters.includes('response_format')));
    const orden = (conFormato.length ? conFormato : gratis).sort((a, b) => (b.context_length || 0) - (a.context_length || 0));
    elegido = orden.length ? orden[0].id : null;
  } else {
    const preferidos = lista.filter((m) => /(qwen|llama|gpt-oss)/i.test(m.id));
    elegido = (preferidos[0] || lista[0] || {}).id || null;
  }
  if (!elegido) throw new ErrorProveedor(nombre + ': la lista de modelos vino vacía; define ' + variable);
  cache[enCache] = elegido;
  return elegido;
}

async function generarOpenAI(nombre, { sistema, usuario, esquema, temperatura }, limiteMs) {
  const base = nombre === 'cerebras' ? CEREBRAS_BASE : OPENROUTER_BASE;
  const clave = nombre === 'cerebras' ? process.env.CEREBRAS_API_KEY : process.env.OPENROUTER_API_KEY;
  const modelo = await modeloOpenAI(nombre, base, clave, limiteMs);
  const formatos = esquema ? ['json_schema', 'json_object'] : ['texto'];
  let ultimo;
  for (let f = esquema ? (cache.formatoOpenAI[nombre] || 0) : 0; f < formatos.length; f++) {
    let sis = String(sistema || '');
    const cuerpo = { model: modelo, temperature: temperatura == null ? 0.4 : temperatura, messages: [] };
    if (formatos[f] === 'json_schema') cuerpo.response_format = { type: 'json_schema', json_schema: { name: 'salida', strict: false, schema: esquema } };
    if (formatos[f] === 'json_object') cuerpo.response_format = { type: 'json_object' };
    if (esquema) sis += '\n\nResponde SOLO con un objeto JSON que cumpla este JSON Schema:\n' + JSON.stringify(esquema);
    if (sis) cuerpo.messages.push({ role: 'system', content: sis });
    cuerpo.messages.push({ role: 'user', content: String(usuario || '') });
    try {
      const datos = await pedirJson(base + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + clave },
        body: JSON.stringify(cuerpo)
      }, limiteMs);
      const texto = datos.choices && datos.choices[0] && datos.choices[0].message && datos.choices[0].message.content;
      if (!texto) throw new ErrorProveedor(nombre + ' no devolvió texto', { reintentable: true });
      const u = datos.usage || {};
      const uso = { entrada: u.prompt_tokens || 0, salida: u.completion_tokens || 0 };
      if (esquema) cache.formatoOpenAI[nombre] = f;
      return esquema ? { json: analizarJson(texto), uso, modelo, salida_estructurada: formatos[f] } : { texto, uso, modelo };
    } catch (e) {
      ultimo = e;
      if ((e.estado === 400 || e.estado === 422) && f < formatos.length - 1) continue;
      throw e;
    }
  }
  throw ultimo;
}

// ---------------------------------------------------------------------------------------------------------------
// Proveedor simulado (sin modelo): determinista, a partir de las specs de ejemplo y las hojas de datos
// ---------------------------------------------------------------------------------------------------------------

function sinTildes(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

const PALABRAS = {
  suelta_y_acierta: ['gravedad', 'caida', 'caer', 'cae', 'caen', 'luna', 'peso', 'masa', 'fisica', 'planeta', 'soltar', 'altura', 'fuerza'],
  cuida_y_ordena: ['frijol', 'planta', 'germina', 'semilla', 'crec', 'ciclo', 'vida', 'ordenar', 'etapa', 'riego', 'regar', 'raiz', 'brote', 'cuidar', 'huerto']
};

// Elige mecánica según las palabras del pedido. → {nombre, motivo}
function elegirMecanicaPorPalabras(pedido) {
  const texto = sinTildes(pedido);
  const disponibles = Object.keys(R.mecanicas());
  let mejor = null;
  for (const nombre of disponibles) {
    const ejemplos=R.ejemplos().filter(e=>e.spec.mecanica===nombre);
    const ej=ejemplos.find(e=>texto.includes(sinTildes(e.tema))) || ejemplos[0];
    const palabras = (PALABRAS[nombre] || []).concat(ej ? [sinTildes(ej.tema)] : []);
    const halladas = palabras.filter((p) => texto.includes(p));
    if (!mejor || halladas.length > mejor.halladas.length) mejor = { nombre, halladas, tema:ej?.tema };
  }
  if (!mejor) return { nombre: null, motivo: 'no hay ninguna mecánica disponible en el motor', coincide: false };
  if (mejor.halladas.length) {
    return { nombre: mejor.nombre, tema:mejor.tema, coincide: true, motivo: 'el pedido menciona ' + mejor.halladas.map((p) => '«' + p + '»').join(', ') + ', que corresponde a esta mecánica' };
  }
  // Ninguna palabra coincide: la primera mecánica que tenga spec de ejemplo (y se dice).
  const conEjemplo = disponibles.filter((n) => R.ejemploDe(n));
  return { nombre: conEjemplo[0] || disponibles[0], coincide: false, motivo: 'ninguna palabra del pedido coincide con una mecánica; se toma la primera disponible' };
}

function gradoDelPedido(pedido) {
  const m = String(pedido || '').match(/(\d)\s*\.?\s*(?:º|°|er|ro|do|to|vo|mo|o)?\.?\s*(?:grado\s*)?(?:de\s*)?(primaria|secundaria)/i);
  if (m) return m[1] + '.º de ' + m[2].toLowerCase();
  const n = { primer: 1, segundo: 2, tercer: 3, cuarto: 4, quinto: 5, sexto: 6 };
  const p = sinTildes(pedido).match(/(primer|segundo|tercer|cuarto|quinto|sexto)o?\s*(?:grado\s*)?(?:de\s*)?(primaria|secundaria)/);
  if (p) return n[p[1]] + '.º de ' + p[2];
  return null;
}

function simuladoPlanificador({ pedido }) {
  const eleccion = elegirMecanicaPorPalabras(pedido);
  if (!eleccion.nombre) throw new ErrorProveedor(MARCA_SIMULADO + ': ' + eleccion.motivo);
  const M = R.mecanicas()[eleccion.nombre];
  const ej = R.ejemploDe(eleccion.nombre,eleccion.tema);
  const spec = ej ? ej.spec : {};
  const hoja = R.hojaDe(eleccion.nombre,eleccion.tema);
  let hechos = R.hechosDeHoja(hoja).map((h) => Object.assign({}, h, { fuente: h.fuente || ('datos/' + hoja.archivo) }));
  if (!hechos.length && Array.isArray(spec.fuentes)) hechos = R.clonar(spec.fuentes);
  return {
    pedido_original: String(pedido || ''),
    tema: ej?.tema,
    titulo_sugerido: spec.titulo || '',
    objetivo_aprendizaje: spec.objetivo || '',
    grado: gradoDelPedido(pedido) || spec.grado || '',
    mecanica: eleccion.nombre,
    por_que_mecanica: eleccion.motivo + '. Descripción de la mecánica: ' + String((M && M.descripcion) || '').slice(0, 300),
    controles: ['Teclado (ver instrucciones del juego)', 'Puntero o toque en pantalla'],
    condicion_victoria: 'Completar todos los niveles del juego de ejemplo de la mecánica ' + eleccion.nombre,
    hoja_datos: hechos,
    ideas_erroneas: [],
    pruebas: [],
    sin_coincidencia_con_pedido: eleccion.coincide ? undefined : true
  };
}

// Hojas numéricas de la spec con rango declarado en el esquema. → [{ruta, valor, min, max}]
function hojasNumericas(spec, esquema) {
  const lista = [];
  const visitar = (valor, esq, ruta) => {
    if (!esq || typeof esq !== 'object') return;
    if (typeof valor === 'number') {
      lista.push({ ruta, valor, min: Number.isFinite(esq.minimum) ? esq.minimum : null, max: Number.isFinite(esq.maximum) ? esq.maximum : null, entero: esq.type === 'integer' });
    } else if (Array.isArray(valor)) {
      valor.forEach((v, i) => visitar(v, esq.items, ruta.concat(i)));
    } else if (valor && typeof valor === 'object') {
      for (const k of Object.keys(valor)) visitar(valor[k], esq.properties && esq.properties[k], ruta.concat(k));
    }
  };
  visitar(spec, esquema, []);
  return lista;
}

function ponerEnRuta(obj, ruta, valor) {
  let o = obj;
  for (let i = 0; i < ruta.length - 1; i++) o = o[ruta[i]];
  o[ruta[ruta.length - 1]] = valor;
}

// SIMULADO_FALLO=1: busca, de forma determinista, un cambio de UN número dentro de su rango válido que vuelva
// el juego no ganable de verdad (lo confirma simular_partida). Así el ciclo de reparación se puede demostrar sin modelo.
function introducirDefecto(specBuena, M) {
  const simular = R.herramienta('simular_partida');
  const validar = R.herramienta('validar_spec');
  if (simular.error && validar.error) return { spec: null, nota: 'SIMULADO_FALLO=1 pedido, pero no se pudo introducir el defecto: ' + simular.error + '; ' + validar.error };
  const bloqueantes = (r) => ((r && r.pruebas) || []).filter((p) => p && !p.pasa && p.bloqueante).map((p) => String(p.id));
  const hojas = hojasNumericas(specBuena, (M && M.esquema) || {});
  // Primero los números de los niveles (del último nivel hacia atrás), luego el resto.
  const enNiveles = hojas.filter((h) => h.ruta.includes('niveles')).reverse();
  const resto = hojas.filter((h) => !h.ruta.includes('niveles'));
  const candidatos = [];
  for (const h of enNiveles.concat(resto)) {
    for (const extremo of [h.max, h.min]) {
      if (extremo == null || extremo === h.valor) continue;
      const mutada = R.clonar(specBuena);
      ponerEnRuta(mutada, h.ruta, extremo);
      candidatos.push({ h, extremo, mutada });
    }
  }
  const describir = (c, quien, ids) => 'defecto introducido a propósito (SIMULADO_FALLO=1): ' + c.h.ruta.join('.') + ' pasó de ' + c.h.valor + ' a ' + c.extremo +
    ' (dentro del rango del esquema); ' + quien + ' confirma que falla ' + ids.join(', ');
  // 1) Rápido: validar_spec dice que un nivel dejó de poder ganarse (y nada más está mal).
  const pasanValidar = []; let cualquiera = null;
  if (!validar.error) {
    for (const c of candidatos) {
      let ids;
      try { ids = bloqueantes(validar.fn(c.mutada)); } catch (e) { continue; }
      if (!ids.length) { pasanValidar.push(c); continue; }
      if (ids.every((id) => /ganable/.test(id))) return { spec: c.mutada, nota: describir(c, 'validar_spec', ids) };
      if (!cualquiera) cualquiera = { c, ids };
    }
  } else pasanValidar.push(...candidatos);
  // 2) Más lento (con tope de tiempo): la simulación con el jugador automático no logra ganar.
  if (!simular.error) {
    const hasta = Date.now() + 8000;
    for (const c of pasanValidar) {
      if (Date.now() > hasta) break;
      let ids;
      try { ids = bloqueantes(simular.fn(c.mutada)); } catch (e) { continue; }
      if (ids.length) return { spec: c.mutada, nota: describir(c, 'simular_partida', ids) };
    }
  }
  // 3) Defecto de contenido: marcar como correcta una opción que no lo es (o al revés), o cambiar el orden de dos
  //    elementos de una lista. Vale si alguna prueba bloqueante (exactitud o posibilidad de ganar) lo detecta.
  const otros = [];
  const visitar = (valor, ruta) => {
    if (typeof valor === 'boolean') otros.push({ ruta, antes: valor, despues: !valor });
    else if (Array.isArray(valor)) {
      if (valor.length >= 2 && valor.every((x) => typeof x === 'string') && valor[0] !== valor[1]) otros.push({ ruta, intercambio: true, antes: valor[0] + ', ' + valor[1], despues: valor[1] + ', ' + valor[0] });
      valor.forEach((x, i) => visitar(x, ruta.concat(i)));
    } else if (valor && typeof valor === 'object') for (const k of Object.keys(valor)) if (k !== 'arte' && k !== 'fuentes') visitar(valor[k], ruta.concat(k));
  };
  visitar(specBuena, []);
  const hasta = Date.now() + 8000;
  for (const o of otros) {
    if (Date.now() > hasta) break;
    const mutada = R.clonar(specBuena);
    if (o.intercambio) { let a = mutada; for (const k of o.ruta) a = a[k]; const t = a[0]; a[0] = a[1]; a[1] = t; } else ponerEnRuta(mutada, o.ruta, o.despues);
    let ids = []; let quien = 'validar_spec';
    if (!validar.error) { try { ids = bloqueantes(validar.fn(mutada)); } catch (e) { ids = []; } }
    if (!ids.length && !simular.error) { quien = 'simular_partida'; try { ids = bloqueantes(simular.fn(mutada)); } catch (e) { ids = []; } }
    if (ids.length) {
      return { spec: mutada, nota: 'defecto introducido a propósito (SIMULADO_FALLO=1): ' + o.ruta.join('.') + ' pasó de «' + o.antes + '» a «' + o.despues + '»; ' + quien + ' confirma que falla ' + ids.join(', ') };
    }
  }
  if (cualquiera) return { spec: cualquiera.c.mutada, nota: describir(cualquiera.c, 'validar_spec', cualquiera.ids) };
  return { spec: null, nota: 'SIMULADO_FALLO=1 pedido, pero ningún cambio probado hizo fallar una prueba bloqueante de la spec de ejemplo; se entrega sin defecto' };
}

function simuladoDisenador({ contrato, reparacion }) {
  const nombre = (contrato && contrato.mecanica) || (reparacion && reparacion.specAnterior && reparacion.specAnterior.mecanica);
  const ej = R.ejemploDe(nombre,contrato.tema);
  if (!ej) throw new ErrorProveedor(MARCA_SIMULADO + ': no hay spec de ejemplo para la mecánica «' + nombre + '» (specs/ejemplo-*.json)');
  const M = R.mecanicas()[nombre];
  const spec = R.clonar(ej.spec);
  const propGrado = M && M.esquema && M.esquema.properties && M.esquema.properties.grado;
  if (contrato && contrato.grado && !(propGrado && propGrado.enum && !propGrado.enum.includes(contrato.grado))) spec.grado = contrato.grado;
  if (reparacion) {
    return { spec, nota: 'reparación sin modelo: se restituyen los valores de la spec de ejemplo (specs/' + ej.archivo + ')' };
  }
  if (process.env.SIMULADO_FALLO === '1') {
    const d = introducirDefecto(spec, M);
    if (d.spec) return { spec: d.spec, nota: d.nota, defecto_intencional: true };
    return { spec, nota: d.nota };
  }
  return { spec, nota: 'sin modelo: la spec es la de ejemplo (specs/' + ej.archivo + ') con el grado del pedido' };
}

function simuladoEvaluador() {
  return {
    hallazgos: [],
    resumen: 'Sin modelo no hay revisión de contenido: nadie leyó los textos ni miró las capturas. Solo valen las pruebas de código.'
  };
}

function generarSimulado(pedido) {
  const s = pedido.simulado || {};
  let json; let nota = '';
  if (s.rol === 'planificador') { json = simuladoPlanificador(s); nota = 'contrato armado sin modelo, por palabras clave del pedido'; }
  else if (s.rol === 'disenador') { const r = simuladoDisenador(s); json = r.spec; nota = r.nota; if (r.defecto_intencional) pedido.__defecto = true; }
  else if (s.rol === 'evaluador') { json = simuladoEvaluador(); nota = 'no hubo revisión de contenido por un modelo'; }
  else throw new ErrorProveedor(MARCA_SIMULADO + ': no hay respuesta simulada para esta llamada (falta `simulado.rol`). Define GEMINI_API_KEY para usar un modelo.');
  const salida = { uso: { entrada: 0, salida: 0 }, proveedor: 'simulado', modelo: 'ninguno', simulado: true, nota: MARCA_SIMULADO + ': ' + nota };
  if (pedido.__defecto) salida.defecto_intencional = true;
  if (pedido.esquema) salida.json = json; else salida.texto = JSON.stringify(json);
  return salida;
}

// ---------------------------------------------------------------------------------------------------------------
// Entrada única
// ---------------------------------------------------------------------------------------------------------------

// Campos extra opcionales (no rompen el contrato): `simulado` {rol, …} con lo que necesita el proveedor simulado,
// `limiteMs` (presupuesto de tiempo de esta llamada), `temperatura`, `alReintento(info)`.
async function generar(pedido) {
  const inicio = Date.now();
  const orden = pedido.soloLocal ? [] : clavesDisponibles();
  if (!orden.length) {
    const r = generarSimulado(pedido);
    r.ms = Date.now() - inicio;
    usoTotal.llamadas++;
    return r;
  }
  const hasta = inicio + Math.max(2000, num(pedido.limiteMs, num(process.env.LLM_TIMEOUT_MS, 75000) * 2));
  const fallos = [];
  for (const nombre of orden) {
    try {
      const imagenes = nombre === 'gemini' ? pedido.imagenes : undefined;
      const r = await conReintentos(
        (ms) => nombre === 'gemini' ? generarGemini(Object.assign({}, pedido, { imagenes }), ms) : generarOpenAI(nombre, pedido, ms),
        { hasta, alReintento: (i) => pedido.alReintento && pedido.alReintento(Object.assign({ proveedor: nombre }, i)) }
      );
      r.proveedor = nombre;
      r.ms = Date.now() - inicio;
      r.imagenes_enviadas = imagenes ? imagenes.length : 0;
      if (fallos.length) r.fallos_previos = fallos.slice();
      usoTotal.entrada += r.uso.entrada; usoTotal.salida += r.uso.salida; usoTotal.llamadas++;
      return r;
    } catch (e) {
      fallos.push(nombre + ': ' + e.message);
    }
  }
  throw new ErrorProveedor('ningún proveedor de modelo respondió → ' + fallos.join(' | '), { fallos });
}

module.exports = {
  generar, info, esSimulado, admiteImagenes, usoAcumulado, MARCA_SIMULADO,
  // expuestos para pruebas y para el planificador
  aEsquemaGemini, aJsonSchemaGemini, elegirFlash, elegirMecanicaPorPalabras, gradoDelPedido
};
