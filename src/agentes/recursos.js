// Recursos compartidos por los agentes: mecánicas, specs de ejemplo, hojas de datos y carga perezosa de herramientas.
// Todo se lee del disco en cada llamada (son archivos pequeños) para ver lo que otros módulos vayan dejando.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_SPECS = path.join(RAIZ, 'specs');
const DIR_DATOS = path.join(RAIZ, 'datos');
const DIR_SALIDAS = path.join(RAIZ, 'salidas');
const DIR_HERRAMIENTAS = path.join(RAIZ, 'src', 'herramientas');

function leerJson(ruta) {
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function clonar(x) {
  return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
}

// Registro de mecánicas disponibles: { nombre: M }. Si el registro no carga, devuelve {} y deja el motivo.
function mecanicas() {
  try {
    return require('../motor/mecanicas');
  } catch (e) {
    mecanicas.error = e.message;
    return {};
  }
}

// Lista [{archivo, tema, spec}] de specs/ejemplo-*.json que se pueden leer.
function ejemplos() {
  let archivos = [];
  try { archivos = fs.readdirSync(DIR_SPECS).filter((a) => /^ejemplo-.*\.json$/.test(a)).sort(); } catch (e) { return []; }
  const lista = [];
  for (const archivo of archivos) {
    try {
      const spec = leerJson(path.join(DIR_SPECS, archivo));
      lista.push({ archivo, tema: archivo.replace(/^ejemplo-/, '').replace(/\.json$/, ''), spec });
    } catch (e) { /* un ejemplo ilegible no sirve de ejemplo */ }
  }
  return lista;
}

// Spec de ejemplo cuya propiedad `mecanica` coincide. → {archivo, tema, spec} | null
function ejemploDe(nombreMecanica, tema) {
  return ejemplos().find((e) => e.spec && e.spec.mecanica === nombreMecanica && (!tema || e.tema === tema)) || null;
}

// Hojas de datos: [{archivo, tema, hoja}]
function hojas() {
  let archivos = [];
  try { archivos = fs.readdirSync(DIR_DATOS).filter((a) => /^hoja-.*\.json$/.test(a)).sort(); } catch (e) { return []; }
  const lista = [];
  for (const archivo of archivos) {
    try {
      lista.push({ archivo, tema: archivo.replace(/^hoja-/, '').replace(/\.json$/, ''), hoja: leerJson(path.join(DIR_DATOS, archivo)) });
    } catch (e) { /* se ignora la hoja ilegible */ }
  }
  return lista;
}

// Hoja de datos de una mecánica: la que declara esa mecánica o la que comparte tema con su spec de ejemplo.
function hojaDe(nombreMecanica, tema) {
  if (tema) return ejemploDe(nombreMecanica,tema) ? hojas().find(h=>h.tema===tema)||null : null;
  const todas = hojas();
  const porCampo = todas.find((h) => h.hoja && h.hoja.mecanica === nombreMecanica);
  if (porCampo) return porCampo;
  const ej = ejemploDe(nombreMecanica);
  if (ej) return todas.find((h) => h.tema === ej.tema) || null;
  return null;
}

// Saca de una hoja de datos (formato libre del dueño) la lista plana de hechos {dato, valor, fuente, url}.
function hechosDeHoja(entrada) {
  if (!entrada) return [];
  const hechos = [];
  const fuentePorDefecto = (entrada.hoja && typeof entrada.hoja.fuente === 'string') ? entrada.hoja.fuente : '';
  const urlPorDefecto = (entrada.hoja && typeof entrada.hoja.url === 'string') ? entrada.hoja.url : '';
  const visitar = (nodo, clave, prof) => {
    if (prof > 6 || nodo == null) return;
    if (Array.isArray(nodo)) { nodo.forEach((n, i) => visitar(n, clave, prof + 1)); return; }
    if (typeof nodo !== 'object') return;
    const tieneValor = Object.prototype.hasOwnProperty.call(nodo, 'valor');
    const tieneFuente = typeof nodo.fuente === 'string' || typeof nodo.url === 'string';
    if (tieneValor && (tieneFuente || typeof nodo.dato === 'string')) {
      const v = nodo.valor;
      hechos.push({
        dato: String(nodo.dato || nodo.nombre || nodo.id || clave || ''),
        valor: (typeof nodo.texto === 'string' && nodo.texto) ? nodo.texto : (typeof v === 'object' ? JSON.stringify(v) : String(v)) + (nodo.unidad ? ' ' + nodo.unidad : ''),
        fuente: String(nodo.fuente || fuentePorDefecto || ''),
        url: String(nodo.url || urlPorDefecto || '')
      });
      return;
    }
    for (const k of Object.keys(nodo)) visitar(nodo[k], k, prof + 1);
  };
  visitar(entrada.hoja, '', 0);
  return hechos;
}

// Carga perezosa de una herramienta. → {fn} o {error} (no lanza): así el bucle puede decir con honestidad que no existe.
function herramienta(nombre) {
  const ruta = path.join(DIR_HERRAMIENTAS, nombre + '.js');
  if (!fs.existsSync(ruta)) return { error: 'la herramienta ' + nombre + ' todavía no existe (' + path.relative(RAIZ, ruta) + ')' };
  try {
    const mod = require(ruta);
    const fn = mod && (mod[nombre] || (typeof mod === 'function' ? mod : null));
    if (typeof fn !== 'function') return { error: 'la herramienta ' + nombre + ' no exporta la función ' + nombre };
    return { fn };
  } catch (e) {
    return { error: 'la herramienta ' + nombre + ' no se pudo cargar: ' + e.message };
  }
}

// Todas las cadenas de texto visibles de una spec (sin SVG ni colores), para el evaluador cuando no hay navegador.
function textosDeSpec(spec) {
  const textos = [];
  const visitar = (nodo, clave) => {
    if (nodo == null) return;
    if (typeof nodo === 'string') {
      if (/^\s*<svg/i.test(nodo) || /^#[0-9a-f]{3,8}$/i.test(nodo) || /^https?:\/\//.test(nodo)) return;
      if (clave === 'mecanica') return;
      if (nodo.trim()) textos.push(nodo.trim());
      return;
    }
    if (Array.isArray(nodo)) { nodo.forEach((n) => visitar(n, clave)); return; }
    if (typeof nodo === 'object') for (const k of Object.keys(nodo)) visitar(nodo[k], k);
  };
  visitar(spec, '');
  return textos;
}

module.exports = {
  RAIZ, DIR_SPECS, DIR_DATOS, DIR_SALIDAS, DIR_HERRAMIENTAS,
  leerJson, clonar, mecanicas, ejemplos, ejemploDe, hojas, hojaDe, hechosDeHoja, herramienta, textosDeSpec
};
