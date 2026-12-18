// validar_spec(spec) → { pasa, pruebas }
// Comprobaciones estáticas de una spec: campos comunes, paleta, sprites SVG, esquema de la mecánica y M.validar(spec).
// No ejecuta el juego. CLI: node src/herramientas/validar_spec.js specs/x.json
'use strict';
const fs = require('fs');
const path = require('path');

const TAM_MAX_SPRITE = 20000; // bytes por sprite
const TAM_MAX_SPRITES = 120000; // bytes entre todos
const ETIQUETAS_PROHIBIDAS = ['script', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'animate', 'set', 'animatetransform', 'animatemotion'];

function prueba(id, pasa, bloqueante, esperado, medido, detalle) {
  return { id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' };
}

// Normaliza lo que devuelva una mecánica para que siempre tenga el formato único de prueba.
function normalizarPruebas(lista, prefijo) {
  const error = () => prueba('contrato_invalido',false,true,'pruebas completas y únicas',prefijo,'Informe de plugin vacío, duplicado o incompleto');
  if (!Array.isArray(lista) || !lista.length) return [error()];
  const ids = new Set(), checks=[];
  let invalido=false;
  for(const p of lista){
    if(typeof p?.id!=='string'||!p.id.trim()||ids.has(p.id)||typeof p.pasa!=='boolean'||
        typeof p.bloqueante!=='boolean'||!Object.hasOwn(p,'esperado')||!Object.hasOwn(p,'medido')){
      invalido=true;
      continue;
    }
    ids.add(p.id);
    checks.push({...p,esperado:p.esperado??null,medido:p.medido??null,detalle:String(p.detalle??'')});
  }
  if(invalido)checks.push(error());
  return checks;
}

// Registro de mecánicas: las reales + las que se pasen por opciones o por MECANICA_EXTRA (ruta a un módulo; solo para pruebas).
function registroMecanicas(opciones) {
  let reales = {};
  try { reales = require('../motor/mecanicas'); } catch (e) { reales = {}; }
  const reg = Object.assign({}, reales);
  if (process.env.MECANICA_EXTRA) {
    for (const r of process.env.MECANICA_EXTRA.split(',').filter(Boolean)) {
      const m = require(path.resolve(r));
      if (m && m.nombre) reg[m.nombre] = m;
    }
  }
  if (opciones && opciones.mecanicas) Object.assign(reg, opciones.mecanicas);
  return reg;
}

const esTexto = (v) => typeof v === 'string' && v.trim().length > 0;
const esHex = (v) => typeof v === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.trim());

function luminancia(hex) {
  let h = hex.trim().slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contraste(a, b) {
  const la = luminancia(a), lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ---------- Comprobador simple de XML bien formado ----------
// Devuelve { ok, error, elementos: [{nombre, attrs, conTransform}] } (el primero es la raíz).
function analizarXml(s) {
  const elementos = [];
  const pila = [];
  let i = 0, raices = 0;
  const n = s.length;
  const falla = (error) => ({ ok: false, error, elementos });
  const textoValido = (t) => !/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#[0-9]+|#x[0-9a-fA-F]+);)/.test(t);
  while (i < n) {
    const lt = s.indexOf('<', i);
    const texto = s.slice(i, lt === -1 ? n : lt);
    if (texto.trim()) {
      if (!pila.length) return falla('hay texto fuera del elemento raíz');
      if (!textoValido(texto)) return falla('hay un «&» sin escapar en el texto');
    }
    if (lt === -1) break;
    if (s.startsWith('<!--', lt)) {
      const fin = s.indexOf('-->', lt + 4);
      if (fin === -1) return falla('comentario sin cerrar');
      i = fin + 3; continue;
    }
    if (s.startsWith('<![CDATA[', lt)) {
      const fin = s.indexOf(']]>', lt + 9);
      if (fin === -1) return falla('CDATA sin cerrar');
      i = fin + 3; continue;
    }
    if (s.startsWith('<?', lt)) {
      const fin = s.indexOf('?>', lt + 2);
      if (fin === -1) return falla('instrucción de proceso sin cerrar');
      i = fin + 2; continue;
    }
    if (s.startsWith('<!', lt)) return falla('no se admite DOCTYPE ni declaraciones «<!»');
    // Busca el cierre «>» respetando comillas.
    let j = lt + 1, comilla = null;
    while (j < n) {
      const c = s[j];
      if (comilla) { if (c === comilla) comilla = null; else if (c === '<') return falla('«<» dentro de un atributo'); }
      else if (c === '"' || c === "'") comilla = c;
      else if (c === '>') break;
      else if (c === '<') return falla('«<» inesperado dentro de una etiqueta');
      j++;
    }
    if (j >= n) return falla('etiqueta sin cerrar con «>»');
    let cuerpo = s.slice(lt + 1, j);
    i = j + 1;
    if (cuerpo[0] === '/') {
      const nombre = cuerpo.slice(1).trim();
      const abierta = pila.pop();
      if (!abierta) return falla(`cierre </${nombre}> sin apertura`);
      if (abierta.nombre !== nombre) return falla(`se esperaba </${abierta.nombre}> y llegó </${nombre}>`);
      continue;
    }
    let autocierre = false;
    if (cuerpo.endsWith('/')) { autocierre = true; cuerpo = cuerpo.slice(0, -1); }
    const m = /^([A-Za-z_][\w:.-]*)/.exec(cuerpo);
    if (!m) return falla('nombre de etiqueta no válido');
    const nombre = m[1];
    let resto = cuerpo.slice(nombre.length);
    const attrs = {};
    const reAttr = /^\s+([^\s=/<>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)')/;
    let a;
    while ((a = reAttr.exec(resto))) {
      if (Object.prototype.hasOwnProperty.call(attrs, a[1])) return falla(`atributo repetido «${a[1]}» en <${nombre}>`);
      const valor = a[2] !== undefined ? a[2] : a[3];
      if (!textoValido(valor)) return falla(`«&» sin escapar en el atributo «${a[1]}»`);
      attrs[a[1]] = valor;
      resto = resto.slice(a[0].length);
    }
    if (resto.trim()) return falla(`atributos mal escritos en <${nombre}>: «${resto.trim().slice(0, 40)}»`);
    if (!pila.length) { raices++; if (raices > 1) return falla('hay más de un elemento raíz'); }
    const padre = pila[pila.length - 1];
    const el = { nombre, attrs, conTransform: !!(attrs.transform || (padre && padre.conTransform)) };
    elementos.push(el);
    if (!autocierre) pila.push(el);
  }
  if (pila.length) return falla(`falta cerrar <${pila[pila.length - 1].nombre}>`);
  if (!raices) return falla('no hay ningún elemento');
  return { ok: true, error: null, elementos };
}

const num = (v) => (v === undefined || v === '' ? 0 : Number(v));

// Caja aproximada de las formas básicas (sin transformaciones) para saber si el dibujo cabe en el viewBox.
function cajaDe(el) {
  const a = el.attrs;
  switch (el.nombre.toLowerCase()) {
    case 'rect': case 'image': return [num(a.x), num(a.y), num(a.x) + num(a.width), num(a.y) + num(a.height)];
    case 'circle': return [num(a.cx) - num(a.r), num(a.cy) - num(a.r), num(a.cx) + num(a.r), num(a.cy) + num(a.r)];
    case 'ellipse': return [num(a.cx) - num(a.rx), num(a.cy) - num(a.ry), num(a.cx) + num(a.rx), num(a.cy) + num(a.ry)];
    case 'line': return [Math.min(num(a.x1), num(a.x2)), Math.min(num(a.y1), num(a.y2)), Math.max(num(a.x1), num(a.x2)), Math.max(num(a.y1), num(a.y2))];
    case 'polygon': case 'polyline': {
      const v = String(a.points || '').trim().split(/[\s,]+/).map(Number).filter((x) => Number.isFinite(x));
      if (v.length < 2) return null;
      const xs = v.filter((_, k) => k % 2 === 0), ys = v.filter((_, k) => k % 2 === 1);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    default: return null;
  }
}

function validarSprite(nombre, svg, pruebas) {
  const id = `sprite_${nombre}`;
  if (typeof svg !== 'string') {
    pruebas.push(prueba(`${id}_texto`, false, false, 'cadena con un <svg>', typeof svg, `El sprite «${nombre}» no es una cadena; la mecánica usará su dibujo de respaldo.`));
    return;
  }
  const bytes = Buffer.byteLength(svg, 'utf8');
  pruebas.push(prueba(`${id}_tamano`, bytes <= TAM_MAX_SPRITE, true, `≤ ${TAM_MAX_SPRITE} bytes`, bytes, bytes <= TAM_MAX_SPRITE ? '' : `El sprite «${nombre}» pesa demasiado; simplifica el dibujo.`));
  const x = analizarXml(svg.trim());
  const raiz = x.elementos[0];
  const esSvg = x.ok && raiz && raiz.nombre.toLowerCase() === 'svg';
  // Un SVG que no se analiza no bloquea: la mecánica dibuja su respaldo. Se informa para que el Diseñador lo corrija.
  pruebas.push(prueba(`${id}_xml`, esSvg, false, 'XML bien formado con raíz <svg>', x.ok ? (raiz ? `<${raiz.nombre}>` : 'vacío') : x.error,
    esSvg ? '' : `El sprite «${nombre}» no es un SVG bien formado (${x.error || 'la raíz no es <svg>'}); se usará el dibujo de respaldo.`));
  // Seguridad: se comprueba aunque el XML no esté bien formado (sobre los elementos leídos y sobre el texto).
  const bajo = svg.toLowerCase();
  const prohibidas = x.elementos.map((e) => e.nombre.toLowerCase().replace(/^.*:/, '')).filter((e) => ETIQUETAS_PROHIBIDAS.includes(e));
  if (/<\s*script/.test(bajo) && !prohibidas.includes('script')) prohibidas.push('script');
  const manejadores = [];
  const externos = [];
  for (const el of x.elementos) {
    for (const [k, v] of Object.entries(el.attrs)) {
      const kb = k.toLowerCase();
      if (/^on/.test(kb)) manejadores.push(`${el.nombre}@${k}`);
      if ((kb === 'href' || kb === 'xlink:href' || kb === 'src') && !v.trim().startsWith('#')) externos.push(`${el.nombre}@${k}=${v.slice(0, 60)}`);
      if (/url\(\s*['"]?(?!#)/i.test(v) || /javascript:/i.test(v)) externos.push(`${el.nombre}@${k}=${v.slice(0, 60)}`);
    }
  }
  if (!x.ok) {
    if (/\son[a-z]+\s*=/.test(bajo)) manejadores.push('atributo on…');
    if (/(href|src)\s*=\s*["'](?!#)/.test(bajo) || /url\(\s*['"]?(?!#)/.test(bajo) || /javascript:/.test(bajo)) externos.push('referencia externa en el texto');
  }
  if (/@import|<\s*style[^>]*>[^<]*url\(/.test(bajo)) externos.push('@import o url() en <style>');
  pruebas.push(prueba(`${id}_sin_script`, prohibidas.length === 0 && manejadores.length === 0, true, 'sin <script>, sin manejadores on…, sin elementos activos',
    prohibidas.concat(manejadores).join(', ') || 'ninguno', prohibidas.length || manejadores.length ? `El sprite «${nombre}» contiene código o elementos no permitidos.` : ''));
  pruebas.push(prueba(`${id}_sin_externos`, externos.length === 0, true, 'sin href/src/url() fuera del propio SVG', externos.join(', ') || 'ninguno',
    externos.length ? `El sprite «${nombre}» apunta a recursos externos; el juego debe funcionar sin red.` : ''));
  if (!esSvg) return;
  const vb = String(raiz.attrs.viewBox || '').trim().split(/[\s,]+/).map(Number);
  const vbOk = vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0;
  pruebas.push(prueba(`${id}_viewbox`, vbOk, false, 'viewBox="minX minY ancho alto" con ancho y alto > 0', raiz.attrs.viewBox === undefined ? 'sin viewBox' : raiz.attrs.viewBox,
    vbOk ? '' : `El sprite «${nombre}» necesita un viewBox válido para poder escalarse.`));
  if (!vbOk) return;
  const tolX = vb[2] * 0.05, tolY = vb[3] * 0.05;
  const fuera = [];
  for (const el of x.elementos.slice(1)) {
    if (el.conTransform) continue;
    const c = cajaDe(el);
    if (!c || c.some((v) => !Number.isFinite(v))) continue;
    if (c[0] < vb[0] - tolX || c[1] < vb[1] - tolY || c[2] > vb[0] + vb[2] + tolX || c[3] > vb[1] + vb[3] + tolY) fuera.push(`<${el.nombre}> [${c.map((v) => Math.round(v * 10) / 10).join(', ')}]`);
  }
  pruebas.push(prueba(`${id}_cabe_en_viewbox`, fuera.length === 0, false, `formas dentro de [${vb.join(' ')}] (±5 %)`, fuera.length ? fuera.slice(0, 5).join('; ') : 'todas dentro',
    fuera.length ? `En el sprite «${nombre}» hay ${fuera.length} forma(s) que se salen del viewBox y saldrán recortadas.` : ''));
}

// ---------- Validador mínimo de JSON Schema (type/properties/required/minimum/maximum/enum/items/minItems/maxItems/minLength/maxLength) ----------
function tipoDe(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}
function validarEsquema(v, esq, ruta, errores) {
  if (!esq || typeof esq !== 'object' || errores.length >= 20) return;
  if (v === null && esq.nullable) return;
  const tipos = [].concat(esq.type || []).map((t) => String(t).toLowerCase());
  const t = tipoDe(v);
  if (tipos.length && !tipos.some((x) => x === t || (x === 'number' && t === 'integer'))) {
    errores.push(`${ruta || 'spec'}: se esperaba ${tipos.join('|')} y llegó ${t}`);
    return;
  }
  if (Array.isArray(esq.enum) && !esq.enum.some((e) => JSON.stringify(e) === JSON.stringify(v))) errores.push(`${ruta}: «${JSON.stringify(v)}» no está entre ${JSON.stringify(esq.enum)}`);
  if (typeof v === 'number') {
    if (typeof esq.minimum === 'number' && v < esq.minimum) errores.push(`${ruta}: ${v} es menor que el mínimo ${esq.minimum}`);
    if (typeof esq.maximum === 'number' && v > esq.maximum) errores.push(`${ruta}: ${v} es mayor que el máximo ${esq.maximum}`);
    if (typeof esq.exclusiveMinimum === 'number' && v <= esq.exclusiveMinimum) errores.push(`${ruta}: ${v} debe ser mayor que ${esq.exclusiveMinimum}`);
    if (typeof esq.exclusiveMaximum === 'number' && v >= esq.exclusiveMaximum) errores.push(`${ruta}: ${v} debe ser menor que ${esq.exclusiveMaximum}`);
  }
  if (typeof v === 'string') {
    if (typeof esq.minLength === 'number' && v.length < esq.minLength) errores.push(`${ruta}: texto de ${v.length} caracteres, mínimo ${esq.minLength}`);
    if (typeof esq.maxLength === 'number' && v.length > esq.maxLength) errores.push(`${ruta}: texto de ${v.length} caracteres, máximo ${esq.maxLength}`);
  }
  if (Array.isArray(v)) {
    if (typeof esq.minItems === 'number' && v.length < esq.minItems) errores.push(`${ruta}: ${v.length} elementos, mínimo ${esq.minItems}`);
    if (typeof esq.maxItems === 'number' && v.length > esq.maxItems) errores.push(`${ruta}: ${v.length} elementos, máximo ${esq.maxItems}`);
    if (esq.items && typeof esq.items === 'object') v.forEach((e, i) => validarEsquema(e, esq.items, `${ruta}[${i}]`, errores));
  }
  if (t === 'object') {
    for (const r of Array.isArray(esq.required) ? esq.required : []) if (v[r] === undefined) errores.push(`${ruta ? ruta + '.' : ''}${r}: falta (obligatorio)`);
    if (esq.properties && typeof esq.properties === 'object') {
      for (const [k, sub] of Object.entries(esq.properties)) if (v[k] !== undefined) validarEsquema(v[k], sub, `${ruta ? ruta + '.' : ''}${k}`, errores);
    }
  }
}

function validar_spec(spec, opciones) {
  const pruebas = [];
  const esObjeto = !!spec && typeof spec === 'object' && !Array.isArray(spec);
  pruebas.push(prueba('spec_es_objeto', esObjeto, true, 'objeto JSON', tipoDe(spec), esObjeto ? '' : 'La spec debe ser un objeto JSON.'));
  if (!esObjeto) return { pasa: false, pruebas };

  const reg = registroMecanicas(opciones);
  const M = typeof spec.mecanica === 'string' ? reg[spec.mecanica] : undefined;
  pruebas.push(prueba('mecanica_existe', !!M, true, Object.keys(reg).join(' | ') || '(ninguna mecánica registrada)', spec.mecanica === undefined ? 'sin campo mecanica' : spec.mecanica,
    M ? '' : 'La mecánica indicada no existe en el motor.'));

  for (const campo of ['titulo', 'grado', 'objetivo', 'instrucciones']) {
    pruebas.push(prueba(`texto_${campo}`, esTexto(spec[campo]), true, 'texto no vacío', esTexto(spec[campo]) ? `${spec[campo].trim().length} caracteres` : tipoDe(spec[campo]) === 'string' ? 'vacío' : tipoDe(spec[campo]),
      esTexto(spec[campo]) ? '' : `Falta el texto «${campo}».`));
  }
  if (esTexto(spec.titulo)) pruebas.push(prueba('titulo_corto', spec.titulo.trim().length <= 60, false, '≤ 60 caracteres', spec.titulo.trim().length, spec.titulo.trim().length <= 60 ? '' : 'El título es largo y puede no caber en pantalla.'));
  const mensajes = spec.mensajes && typeof spec.mensajes === 'object' ? spec.mensajes : {};
  for (const campo of ['victoria', 'derrota']) {
    pruebas.push(prueba(`texto_mensajes_${campo}`, esTexto(mensajes[campo]), true, 'texto no vacío', esTexto(mensajes[campo]) ? `${mensajes[campo].trim().length} caracteres` : 'falta o vacío',
      esTexto(mensajes[campo]) ? '' : `Falta mensajes.${campo}.`));
  }

  const arte = spec.arte && typeof spec.arte === 'object' ? spec.arte : {};
  const paleta = arte.paleta && typeof arte.paleta === 'object' ? arte.paleta : {};
  for (const campo of ['fondo', 'primario', 'acento', 'texto']) {
    pruebas.push(prueba(`color_${campo}`, esHex(paleta[campo]), true, 'color hex #rgb o #rrggbb', paleta[campo] === undefined ? 'falta' : paleta[campo], esHex(paleta[campo]) ? '' : `arte.paleta.${campo} debe ser un color hexadecimal.`));
  }
  if (esHex(paleta.fondo) && esHex(paleta.texto)) {
    const c = Math.round(contraste(paleta.fondo, paleta.texto) * 100) / 100;
    pruebas.push(prueba('contraste_texto_fondo', c >= 4.5, false, 'contraste ≥ 4.5', c, c >= 4.5 ? '' : 'El texto se lee con dificultad sobre el fondo; elige colores con más contraste.'));
  }

  if (arte.sprites !== undefined && arte.sprites !== null) {
    const spritesOk = typeof arte.sprites === 'object' && !Array.isArray(arte.sprites);
    pruebas.push(prueba('sprites_es_objeto', spritesOk, true, 'objeto { nombre: "<svg…>" }', tipoDe(arte.sprites), spritesOk ? '' : 'arte.sprites debe ser un objeto nombre → SVG.'));
    if (spritesOk) {
      let total = 0;
      for (const [nombre, svg] of Object.entries(arte.sprites)) {
        if (typeof svg === 'string') total += Buffer.byteLength(svg, 'utf8');
        validarSprite(nombre, svg, pruebas);
      }
      pruebas.push(prueba('sprites_tamano_total', total <= TAM_MAX_SPRITES, true, `≤ ${TAM_MAX_SPRITES} bytes`, total, total <= TAM_MAX_SPRITES ? '' : 'Los sprites pesan demasiado en conjunto.'));
    }
  }

  const fuentes = spec.fuentes;
  const fuentesOk = Array.isArray(fuentes) && fuentes.length > 0;
  pruebas.push(prueba('fuentes_presentes', fuentesOk, true, 'lista con al menos una fuente', Array.isArray(fuentes) ? `${fuentes.length} fuentes` : tipoDe(fuentes), fuentesOk ? '' : 'Todo dato del juego debe citar su fuente.'));
  if (fuentesOk) {
    const malas = [];
    fuentes.forEach((f, i) => {
      if (!f || typeof f !== 'object') return malas.push(`fuentes[${i}] no es un objeto`);
      for (const c of ['dato', 'fuente']) if (!esTexto(f[c])) malas.push(`fuentes[${i}].${c} vacío`);
      if (f.valor === undefined || f.valor === null || String(f.valor).trim() === '') malas.push(`fuentes[${i}].valor vacío`);
      if (f.url !== undefined && f.url !== null && f.url !== '' && !/^https?:\/\/\S+$/.test(String(f.url))) malas.push(`fuentes[${i}].url no es http(s)`);
    });
    pruebas.push(prueba('fuentes_completas', malas.length === 0, true, 'cada fuente con dato, valor y fuente; url http(s) si existe', malas.length ? malas.slice(0, 6).join('; ') : 'completas', malas.length ? 'Hay fuentes incompletas.' : ''));
  }

  if (M) {
    if (M.esquema && typeof M.esquema === 'object') {
      const errores = [];
      try { validarEsquema(spec, M.esquema, '', errores); } catch (e) { errores.push(`el esquema no se pudo aplicar: ${e.message}`); }
      pruebas.push(prueba('esquema_mecanica', errores.length === 0, true, `cumple el esquema de «${M.nombre}»`, errores.length ? errores.slice(0, 8).join('; ') : 'cumple', errores.length ? `La spec no cumple el esquema de la mecánica (${errores.length} problema(s)).` : ''));
    }
    if (typeof M.validar === 'function') {
      try {
        pruebas.push(...normalizarPruebas(M.validar(spec), 'mecanica'));
      } catch (e) {
        pruebas.push(prueba('validar_sin_excepciones', false, true, 'M.validar(spec) termina sin lanzar', String(e && e.message || e), 'La validación de la mecánica lanzó una excepción con esta spec.'));
      }
    }
  }
  return { pasa: !pruebas.some((p) => p.bloqueante && !p.pasa), pruebas };
}

module.exports = { validar_spec, analizarXml, normalizarPruebas, registroMecanicas };

if (require.main === module) {
  const ruta = process.argv[2];
  if (!ruta) { console.error('Uso: node src/herramientas/validar_spec.js <spec.json>'); process.exit(2); }
  let r;
  try { r = validar_spec(JSON.parse(fs.readFileSync(ruta, 'utf8'))); }
  catch (e) { r = { pasa: false, pruebas: [prueba('spec_se_lee', false, true, 'archivo JSON legible', String(e.message), 'No se pudo leer o analizar la spec.')] }; }
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.pasa ? 0 : 1);
}
