'use strict';
const ANCHO = 960, ALTO = 540, DT = 1 / 60;
const PASOS_CRECER = 96;    // duración de la animación de crecimiento entre etapas
const PASOS_BLOQUEO = 20;   // pausa breve tras un error (evita dobles toques)
const PASOS_VUELO = 28;     // tarjeta que viaja a su hueco
const PASOS_SACUDIDA = 24;  // sacudida del botón equivocado
const FUENTE = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// ---------- utilidades puras ----------
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (p) => { p = limitar(p, 0, 1); return p * p * (3 - 2 * p); };
const norm = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const lleno = (s) => typeof s === 'string' && s.trim().length > 0;
const R = (v) => Math.round(v);
function prueba(id, pasa, bloqueante, esperado, medido, detalle) {
  return { id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' };
}
// PRNG con semilla fija (mulberry32)
function azar(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEXTOS_DEF = {
  titulo_cuidar: 'Cuida y haz crecer',
  titulo_ordenar: 'Ordena las etapas',
  instruccion_ordenar: 'Toca la etapa que va ahora, de la primera a la última.'
};

// Normaliza la spec: etapas en el orden correcto, máximo de errores y textos con valores por defecto.
function preparar(spec) {
  spec = spec || {};
  const etapas = Array.isArray(spec.etapas) ? spec.etapas.filter((e) => e && e.id != null) : [];
  const porId = {};
  etapas.forEach((e) => { porId[e.id] = e; });
  let orden = Array.isArray(spec.orden_correcto) ? spec.orden_correcto.filter((id, i, a) => porId[id] && a.indexOf(id) === i) : [];
  if (orden.length === 0) orden = etapas.map((e) => e.id);
  const max = Number.isFinite(spec.max_errores) ? Math.max(0, Math.floor(spec.max_errores)) : 5;
  const tx = spec.textos || {};
  const textos = {};
  Object.keys(TEXTOS_DEF).forEach((k) => { textos[k] = lleno(tx[k]) ? tx[k] : TEXTOS_DEF[k]; });
  const mensajes = spec.mensajes || {};
  return {
    orden, porId, max, textos,
    ordenadas: orden.map((id) => porId[id]),
    victoria: lleno(mensajes.victoria) ? mensajes.victoria : '¡Lo lograste!',
    derrota: lleno(mensajes.derrota) ? mensajes.derrota : 'Se acabaron los intentos. ¡Prueba otra vez!'
  };
}
const opcionesDe = (e) => (e && Array.isArray(e.opciones) ? e.opciones.filter((o) => o && o.id != null) : []);

// ---------- disposición en el lienzo (compartida por lógica y dibujo) ----------
const Z = {
  barra: 54,
  escena: { x: 20, y: 64, w: 400, h: 346 },
  panel: { x: 440, y: 64, w: 500, h: 346 },
  mensaje: { x: 20, y: 420, w: 920, h: 104 }
};
function columnasOpciones(n) { return n > 3 ? 2 : 1; }
function rectOpcion(n, i) {
  const cols = columnasOpciones(n), filas = Math.ceil(n / cols), sep = 10, y0 = 136;
  const h = Math.min(88, (410 - y0 - (filas - 1) * sep) / filas);
  const w = (Z.panel.w - (cols - 1) * 12) / cols;
  return { x: R(Z.panel.x + (i % cols) * (w + 12)), y: R(y0 + Math.floor(i / cols) * (h + sep)), w: R(w), h: R(h) };
}
function rectFila(n, i, y, h) {
  const sep = 10, w = Math.min(150, (920 - (n - 1) * sep) / n);
  const x0 = (ANCHO - (n * w + (n - 1) * sep)) / 2;
  return { x: R(x0 + i * (w + sep)), y, w: R(w), h };
}
const rectHueco = (n, i) => rectFila(n, i, 92, 136);
const rectTarjeta = (n, i) => rectFila(n, i, 264, 140);
module.exports = { ANCHO, ALTO, DT, PASOS_CRECER, PASOS_BLOQUEO, PASOS_VUELO, PASOS_SACUDIDA, FUENTE, limitar, suave, norm, lleno, R, prueba, azar, TEXTOS_DEF, preparar, opcionesDe, Z, columnasOpciones, rectOpcion, rectFila, rectHueco, rectTarjeta };
