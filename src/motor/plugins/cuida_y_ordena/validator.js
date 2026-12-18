'use strict';
const { PASOS_CRECER, norm, lleno, prueba, TEXTOS_DEF, preparar, opcionesDe } = require('./shared');

// ---------- hoja de datos (solo en Node; en el navegador no hace falta) ----------
let hojaFrijolCache;
function hojaFrijol() {
  if (hojaFrijolCache !== undefined) return hojaFrijolCache;
  hojaFrijolCache = null;
  try {
    if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
      hojaFrijolCache = require('../../../../datos/hoja-frijol.json');
    }
  } catch (e) { hojaFrijolCache = null; }
  return hojaFrijolCache;
}
function esFrijol(spec) {
  const t = norm(spec && spec.tema);
  if (t) return /frijol|frejol|poroto|judia|habichuela/.test(t);
  return /frijol|frejol/.test(norm(spec && spec.titulo));
}
// Clasifica una opción en un factor de la hoja (agua, aire, luz, exceso_agua…) por id exacto o por palabras clave.
function factorDe(opcion, hoja) {
  const factores = (hoja && hoja.factores) || {};
  const id = norm(opcion.id);
  if (factores[id]) return id;
  const texto = ' ' + id.replace(/_/g, ' ') + ' ' + norm(opcion.texto) + ' ';
  const claves = (hoja && hoja.prioridad_factores) || Object.keys(factores);
  for (const f of claves) {
    for (const palabra of factores[f] || []) { if (texto.indexOf(norm(palabra)) >= 0) return f; }
  }
  return null;
}
// Pruebas de exactitud educativa del frijol contra datos/hoja-frijol.json (estáticas: solo miran la spec).
function pruebasFrijol(spec) {
  const hoja = hojaFrijol();
  const out = [];
  if (!hoja) {
    out.push(prueba('hoja_frijol_disponible', true, false, 'datos/hoja-frijol.json', 'no disponible en este entorno', 'Sin hoja de datos no se comparan los hechos (solo ocurre en el navegador).'));
    return out;
  }
  const P = preparar(spec);
  const hojaPorId = {};
  (hoja.etapas || []).forEach((e) => { hojaPorId[e.id] = e; });
  const desconocidas = P.orden.filter((id) => !hojaPorId[id]);
  out.push(prueba('frijol_etapas_conocidas', desconocidas.length === 0, true, 'ids dentro de: ' + (hoja.orden || []).join(', '), desconocidas.length ? 'desconocidas: ' + desconocidas.join(', ') : 'todas conocidas',
    'Con tema frijol, cada etapa debe usar un id de la hoja de datos.'));
  // El orden de la spec respeta el orden de la hoja (V0→R9 simplificado)
  const posiciones = P.orden.filter((id) => hojaPorId[id]).map((id) => hoja.orden.indexOf(id));
  const creciente = posiciones.every((p, i) => i === 0 || p > posiciones[i - 1]);
  out.push(prueba('frijol_orden_coincide_hoja', creciente && posiciones.length >= 3, true, (hoja.orden || []).join(' → '), P.orden.join(' → '),
    'El orden correcto debe seguir la escala del CIAT simplificada.'));
  const iR = P.orden.indexOf('raiz'), iB = P.orden.indexOf('brote');
  out.push(prueba('frijol_raiz_antes_que_brote', iR >= 0 && iB >= 0 && iR < iB, true, 'raiz antes que brote', 'raiz en ' + (iR + 1) + ', brote en ' + (iB + 1),
    'Lo primero que sale de la semilla es la raíz.'));
  // Condiciones por etapa
  const malCorrectas = [], malIncorrectas = [], luzGerminar = [], excesoCorrecto = [];
  let luzAlEmerger = false, germinacionCompleta = null;
  P.ordenadas.forEach((e) => {
    const h = hojaPorId[e.id]; if (!h) return;
    const factoresCorrectos = [];
    opcionesDe(e).forEach((o) => {
      const f = factorDe(o, hoja);
      if (!f) return;
      if (o.correcta) factoresCorrectos.push(f);
      if (o.correcta && (h.no_necesita || []).indexOf(f) >= 0) malCorrectas.push(e.id + '/' + o.id + ' (' + f + ')');
      if (!o.correcta && (h.necesita || []).indexOf(f) >= 0) malIncorrectas.push(e.id + '/' + o.id + ' (' + f + ')');
      if (o.correcta && f === 'luz' && h.germinacion) luzGerminar.push(e.id + '/' + o.id);
      if (o.correcta && f === 'exceso_agua') excesoCorrecto.push(e.id + '/' + o.id);
      if (o.correcta && f === 'luz' && h.emergida) luzAlEmerger = true;
    });
    if (e.id === hoja.etapa_germinacion) {
      germinacionCompleta = (hoja.requisitos_germinacion || []).filter((f) => factoresCorrectos.indexOf(f) < 0);
    }
  });
  out.push(prueba('frijol_germinacion_sin_luz', luzGerminar.length === 0, true, 'luz/sol NO figura como necesaria para germinar', luzGerminar.length ? luzGerminar.join(', ') : 'no figura',
    'Germinar exige agua, aire y temperatura adecuada; la luz actúa después, al emerger.'));
  out.push(prueba('frijol_germinacion_agua_aire_temperatura', germinacionCompleta !== null && germinacionCompleta.length === 0, true, (hoja.requisitos_germinacion || []).join(', '),
    germinacionCompleta === null ? 'sin etapa «' + hoja.etapa_germinacion + '»' : (germinacionCompleta.length ? 'faltan: ' + germinacionCompleta.join(', ') : 'completos'),
    'La etapa de germinación debe pedir como correctas las tres condiciones de la hoja.'));
  out.push(prueba('frijol_exceso_riego_nunca_correcto', excesoCorrecto.length === 0, true, 'regar de más siempre es incorrecto', excesoCorrecto.length ? excesoCorrecto.join(', ') : 'nunca correcto',
    'Con demasiada agua falta aire en el suelo y la semilla o la raíz se pudren.'));
  out.push(prueba('frijol_luz_al_emerger', luzAlEmerger, true, 'la luz es correcta en alguna etapa ya emergida (brote, hojas…)', luzAlEmerger ? 'sí' : 'no',
    'La luz importa cuando el brote sale de la tierra.'));
  out.push(prueba('frijol_condiciones_coherentes_con_hoja', malCorrectas.length === 0 && malIncorrectas.length === 0, true, 'ninguna contradicción con la hoja',
    (malCorrectas.length ? 'marcadas correctas y no lo son: ' + malCorrectas.join(', ') + '. ' : '') + (malIncorrectas.length ? 'marcadas incorrectas y sí hacen falta: ' + malIncorrectas.join(', ') : '') || 'sin contradicciones',
    'Cada opción reconocida se compara con «necesita» y «no_necesita» de su etapa.'));
  return out;
}

// ---------- validación estática ----------
function validar(spec) {
  const out = [];
  spec = spec || {};
  out.push(prueba('mecanica', spec.mecanica === 'cuida_y_ordena', true, 'cuida_y_ordena', spec.mecanica));
  const vacios = [];
  ['titulo', 'grado', 'objetivo', 'instrucciones'].forEach((k) => { if (!lleno(spec[k])) vacios.push(k); });
  if (!spec.mensajes || !lleno(spec.mensajes.victoria)) vacios.push('mensajes.victoria');
  if (!spec.mensajes || !lleno(spec.mensajes.derrota)) vacios.push('mensajes.derrota');
  Object.keys(TEXTOS_DEF).forEach((k) => { if (!spec.textos || !lleno(spec.textos[k])) vacios.push('textos.' + k); });
  out.push(prueba('textos_no_vacios', vacios.length === 0, true, 'todos los textos con contenido', vacios.length ? 'vacíos: ' + vacios.join(', ') : 'completos'));

  const etapas = Array.isArray(spec.etapas) ? spec.etapas : [];
  out.push(prueba('etapas_cantidad', etapas.length >= 3 && etapas.length <= 8, true, 'entre 3 y 8 etapas', etapas.length));
  const ids = etapas.map((e) => e && e.id);
  const repetidos = ids.filter((id, i) => !lleno(id) || ids.indexOf(id) !== i);
  out.push(prueba('etapas_ids_unicos', repetidos.length === 0, true, 'ids no vacíos y sin repetir', repetidos.length ? 'problemas: ' + repetidos.join(', ') : ids.join(', ')));

  const sinTexto = [], malOpciones = [], largos = [];
  etapas.forEach((e, i) => {
    const nombreE = (e && e.id) || 'etapa ' + (i + 1);
    ['nombre', 'descripcion', 'pregunta', 'pista_orden'].forEach((k) => { if (!e || !lleno(e[k])) sinTexto.push(nombreE + '.' + k); });
    const ops = e && Array.isArray(e.opciones) ? e.opciones : [];
    const bien = ops.filter((o) => o && o.correcta === true).length;
    const mal = ops.filter((o) => o && o.correcta === false).length;
    const idsO = ops.map((o) => o && o.id);
    if (ops.length < 2 || ops.length > 6) malOpciones.push(nombreE + ': ' + ops.length + ' opciones (2 a 6)');
    if (bien < 1) malOpciones.push(nombreE + ': sin opción correcta');
    if (mal < 1) malOpciones.push(nombreE + ': sin opción incorrecta');
    if (bien + mal !== ops.length) malOpciones.push(nombreE + ': «correcta» debe ser true o false');
    if (idsO.some((id, j) => !lleno(id) || idsO.indexOf(id) !== j)) malOpciones.push(nombreE + ': ids de opción vacíos o repetidos');
    ops.forEach((o) => {
      if (!o || !lleno(o.texto)) sinTexto.push(nombreE + '/' + (o && o.id) + '.texto');
      if (!o || !lleno(o.retro)) sinTexto.push(nombreE + '/' + (o && o.id) + '.retro');
      if (o && lleno(o.texto) && o.texto.length > 30) largos.push(nombreE + '/' + o.id + '.texto (' + o.texto.length + ' > 30)');
      if (o && lleno(o.retro) && o.retro.length > 190) largos.push(nombreE + '/' + o.id + '.retro (' + o.retro.length + ' > 190)');
    });
    if (e && lleno(e.nombre) && e.nombre.length > 22) largos.push(nombreE + '.nombre (' + e.nombre.length + ' > 22)');
    if (e && lleno(e.pregunta) && e.pregunta.length > 100) largos.push(nombreE + '.pregunta (' + e.pregunta.length + ' > 100)');
    if (e && lleno(e.descripcion) && e.descripcion.length > 170) largos.push(nombreE + '.descripcion (' + e.descripcion.length + ' > 170)');
    if (e && lleno(e.pista_orden) && e.pista_orden.length > 190) largos.push(nombreE + '.pista_orden (' + e.pista_orden.length + ' > 190)');
  });
  out.push(prueba('etapas_textos', sinTexto.length === 0, true, 'nombre, descripción, pregunta, pista y textos de opción con contenido', sinTexto.length ? 'faltan: ' + sinTexto.join(', ') : 'completos'));
  out.push(prueba('opciones_por_etapa', malOpciones.length === 0 && etapas.length > 0, true, 'cada etapa: 2 a 6 opciones, al menos una correcta y una incorrecta', malOpciones.length ? malOpciones.join('; ') : 'correcto'));
  out.push(prueba('textos_caben', largos.length === 0, false, 'textos dentro de los largos recomendados', largos.length ? largos.join('; ') : 'caben',
    'Los textos muy largos se achican para caber y cuestan más de leer en primaria.'));

  const orden = Array.isArray(spec.orden_correcto) ? spec.orden_correcto : [];
  const mismaLista = orden.length === ids.length && orden.every((id, i) => ids.indexOf(id) >= 0 && orden.indexOf(id) === i);
  out.push(prueba('orden_coherente', mismaLista && orden.length > 0, true, 'orden_correcto contiene cada id de etapa exactamente una vez', orden.join(' → ') || 'vacío'));

  const max = spec.max_errores;
  out.push(prueba('max_errores_rango', Number.isInteger(max) && max >= 1 && max <= 10, true, 'entero entre 1 y 10', max));

  const sprites = (spec.arte && spec.arte.sprites) || {};
  const sinSprite = etapas.filter((e) => e && lleno(e.sprite) && !lleno(sprites[e.sprite])).map((e) => e.sprite);
  out.push(prueba('sprites_declarados', sinSprite.length === 0, false, 'cada sprite de etapa existe en arte.sprites', sinSprite.length ? 'sin SVG (se usa el dibujo de respaldo): ' + sinSprite.join(', ') : 'todos presentes'));
  const fuentes = Array.isArray(spec.fuentes) ? spec.fuentes : [];
  const fuentesOk = fuentes.length > 0 && fuentes.every((f) => f && lleno(f.dato) && lleno(f.fuente) && /^https?:\/\//.test(f.url || ''));
  out.push(prueba('fuentes_con_url', fuentesOk, false, 'al menos una fuente, todas con dato, fuente y URL', fuentes.length + ' fuentes'));

  if (esFrijol(spec)) pruebasFrijol(spec).forEach((p) => out.push(p));
  return out;
}
// ---------- verificación de exactitud educativa ----------
function verificar(spec, estadoFinal) {
  const out = [];
  const P = preparar(spec);
  const med = estadoFinal && estadoFinal.mediciones;
  if (med) {
    const colocado = med.orden_colocado || [];
    out.push(prueba('orden_final_correcto', JSON.stringify(colocado) === JSON.stringify(P.orden), true, P.orden.join(' → '), colocado.join(' → ') || 'nada colocado',
      'El orden que queda en pantalla al ganar es el orden correcto de la spec.'));
    const dif = [];
    P.ordenadas.forEach((e) => {
      const deben = opcionesDe(e).filter((o) => o.correcta === true).map((o) => o.id).sort();
      const hechas = ((med.correctas_por_etapa || {})[e.id] || []).slice().sort();
      if (JSON.stringify(deben) !== JSON.stringify(hechas)) dif.push(e.id + ': esperado [' + deben + '], elegido [' + hechas + ']');
    });
    out.push(prueba('condiciones_completas_por_etapa', dif.length === 0, true, 'para avanzar se eligieron todas las condiciones correctas de cada etapa', dif.length ? dif.join('; ') : 'completas',
      'Ninguna etapa avanza sin todas sus condiciones.'));
    out.push(prueba('errores_dentro_del_maximo', med.errores <= P.max, true, '≤ ' + P.max, med.errores, 'Una partida ganada no supera el máximo de errores.'));
    out.push(prueba('crecimiento_animado_por_pasos', med.pasos_crecimiento >= P.ordenadas.length * PASOS_CRECER, false, '≥ ' + P.ordenadas.length * PASOS_CRECER + ' pasos de crecimiento', med.pasos_crecimiento,
      'El crecimiento se interpola desde paso(), no con CSS.'));
  } else {
    out.push(prueba('mediciones_presentes', false, true, 'estado final con mediciones', 'sin mediciones'));
  }
  if (esFrijol(spec)) pruebasFrijol(spec).forEach((p) => out.push(p));
  return out;
}

module.exports = { validar, verificar };
