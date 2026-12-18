'use strict';
const { ANCHO, ALTO_UTIL, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO, HOJA_RESPALDO, norm, num, esNum, tCaida, prueba } = require('./shared');

// Hoja de datos: en Node se lee datos/hoja-gravedad.json; en el navegador se usa la copia incrustada.
function cargarHoja() {
  const g = Object.assign({}, HOJA_RESPALDO);
  let origen = 'copia incrustada en la mecánica';
  try {
    if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
      const h = require('../../../../datos/hoja-gravedad.json');
      for (const x of h.hechos || []) if (x.mundo && esNum(x.valor) && x.unidad === 'm/s²') g[norm(x.mundo)] = x.valor;
      origen = 'datos/hoja-gravedad.json';
    }
  } catch (e) { /* sin hoja en disco: queda la copia incrustada */ }
  return { g, origen };
}
function validar(spec) {
  const r = [];
  const s = spec || {};
  const P = s.prediccion || {}, N = Array.isArray(s.niveles) ? s.niveles : [], R = s.retroalimentacion || {}, Mj = s.mensajes || {};
  const hoja = cargarHoja();
  r.push(prueba('mecanica', s.mecanica === 'suelta_y_acierta', true, 'suelta_y_acierta', s.mecanica));

  const textos = {
    titulo: s.titulo, objetivo: s.objetivo, instrucciones: s.instrucciones, 'mensajes.victoria': Mj.victoria, 'mensajes.derrota': Mj.derrota,
    'prediccion.pregunta': P.pregunta, 'prediccion.objeto_a_nombre': P.objeto_a_nombre, 'prediccion.objeto_b_nombre': P.objeto_b_nombre,
    'prediccion.explicacion_acierto': P.explicacion_acierto, 'prediccion.explicacion_error': P.explicacion_error,
    'retroalimentacion.acierto': R.acierto, 'retroalimentacion.pronto': R.pronto, 'retroalimentacion.tarde': R.tarde
  };
  N.forEach((n, i) => { textos['niveles[' + i + '].texto'] = n && n.texto; textos['niveles[' + i + '].pista'] = n && n.pista; textos['niveles[' + i + '].mundo'] = n && n.mundo; });
  const vacios = Object.keys(textos).filter((k) => typeof textos[k] !== 'string' || !textos[k].trim());
  r.push(prueba('textos_no_vacios', vacios.length === 0, true, 'todos los textos escritos', vacios.length ? 'faltan: ' + vacios.join(', ') : 'completos'));

  const ppm = s.px_por_metro;
  const ppmOk = esNum(ppm) && ppm >= 20 && ppm <= 60;
  r.push(prueba('escala_px_por_metro', ppmOk, true, 'entre 20 y 60 px por metro', ppm));
  const anchoM = ppmOk ? ANCHO / ppm : 24;

  const fuentes = Array.isArray(s.fuentes) ? s.fuentes : [];
  const fOk = fuentes.length > 0 && fuentes.every((f) => f && f.dato && f.fuente && /^https?:\/\//.test(f.url || ''));
  r.push(prueba('fuentes_con_url', fOk, true, 'al menos una fuente, todas con dato, nombre y URL', fuentes.length + ' fuente(s)'));

  // Predicción
  const mA = P.objeto_a_masa_kg, mB = P.objeto_b_masa_kg;
  r.push(prueba('prediccion_masas_distintas', esNum(mA) && esNum(mB) && mA > 0 && mB > 0 && mA !== mB, true, 'dos masas positivas y distintas', mA + ' kg y ' + mB + ' kg'));
  const hP = P.altura_m, gP = P.g;
  const pOk = esNum(hP) && esNum(gP) && gP >= 0.5 && gP <= 30 && hP >= 1 && ppmOk && (hP + OBJETO_LADO) * ppm <= ALTO_UTIL;
  r.push(prueba('prediccion_rangos', pOk, true, 'g entre 0,5 y 30; altura ≥ 1 m y (altura + 1,4) × px_por_metro ≤ ' + ALTO_UTIL, 'g=' + gP + ', altura=' + hP + ' m, px_por_metro=' + ppm));
  r.push(pruebaHoja('prediccion_g_hoja', P.mundo, gP, hoja));

  r.push(prueba('cantidad_niveles', N.length >= 1 && N.length <= 6, true, 'entre 1 y 6 niveles', N.length));
  N.forEach((n, i) => {
    const k = i + 1; n = n || {};
    const fallos = [];
    if (!(esNum(n.g) && n.g >= 0.5 && n.g <= 30)) fallos.push('g fuera de 0,5–30');
    if (!(esNum(n.altura_m) && n.altura_m >= 2)) fallos.push('altura menor que 2 m');
    else if (ppmOk && (n.altura_m + CARRITO_ALTO + CAJA_LADO) * ppm > ALTO_UTIL) fallos.push('la altura no cabe en pantalla (máx. ' + num(ALTO_UTIL / ppm - CARRITO_ALTO - CAJA_LADO, 2) + ' m)');
    if (!(esNum(n.carrito_velocidad_ms) && n.carrito_velocidad_ms >= 0.5 && n.carrito_velocidad_ms <= 8)) fallos.push('velocidad fuera de 0,5–8 m/s');
    if (!(esNum(n.carrito_x_inicial_m) && n.carrito_x_inicial_m >= CARRITO_ANCHO / 2)) fallos.push('el carrito empieza fuera de pantalla');
    if (!(esNum(n.caja_x_m) && n.caja_x_m <= anchoM - CARRITO_ANCHO / 2 - 0.5 && n.caja_x_m > (n.carrito_x_inicial_m || 0))) fallos.push('caja_x_m debe estar a la derecha del carrito y antes de ' + num(anchoM - CARRITO_ANCHO / 2 - 0.5, 1) + ' m');
    if (!(esNum(n.masa_caja_kg) && n.masa_caja_kg > 0)) fallos.push('masa de la caja no válida');
    if (!(Number.isInteger(n.intentos) && n.intentos >= 1 && n.intentos <= 10)) fallos.push('intentos fuera de 1–10');
    if (!(Number.isInteger(n.aciertos_necesarios) && n.aciertos_necesarios >= 1 && n.aciertos_necesarios <= n.intentos)) fallos.push('aciertos_necesarios debe estar entre 1 e intentos');
    r.push(prueba('rangos_nivel_' + k, fallos.length === 0, true, 'valores dentro de rango', fallos.length ? fallos.join('; ') : 'en rango'));

    if (esNum(n.g) && n.g > 0 && esNum(n.altura_m) && n.altura_m > 0 && esNum(n.carrito_velocidad_ms) && n.carrito_velocidad_ms > 0 && esNum(n.caja_x_m) && esNum(n.carrito_x_inicial_m)) {
      const tc = tCaida(n.altura_m, n.g), tl = (n.caja_x_m - n.carrito_x_inicial_m) / n.carrito_velocidad_ms;
      const ok = tl >= tc + 0.5 && tl <= 15;
      r.push(prueba('ganable_nivel_' + k, ok, true,
        'el carrito llega bajo la caja entre ' + num(tc + 0.5, 2) + ' s y 15 s después de salir',
        (tl >= tc + 0.5 ? 'alcanzable' : 'no alcanzable') + ': la caja tarda ' + num(tc, 2) + ' s y el carrito llega a los ' + num(tl, 2) + ' s',
        tl < tc + 0.5 ? 'Aleja el punto de partida del carrito o baja su velocidad.' : (tl > 15 ? 'La espera es demasiado larga para un niño.' : '')));
    } else {
      r.push(prueba('ganable_nivel_' + k, false, true, 'datos numéricos para calcular la caída', 'faltan g, altura, velocidad o posiciones'));
    }
    r.push(pruebaHoja('g_hoja_nivel_' + k, n.mundo, n.g, hoja));
  });
  return r;
}

function pruebaHoja(id, mundo, g, hoja) {
  const ref = hoja.g[norm(mundo)];
  if (ref == null) return prueba(id, false, false, 'mundo con dato en la hoja (' + Object.keys(hoja.g).join(', ') + ')', String(mundo) + ' con g=' + g, 'No hay dato con fuente para este mundo; solo se comprobó el rango. Fuente: ' + hoja.origen);
  return prueba(id, esNum(g) && Math.abs(g - ref) < 0.005, true, num(ref, 2) + ' m/s² (' + mundo + ')', esNum(g) ? num(g, 2) + ' m/s²' : String(g), 'Hoja: ' + hoja.origen);
}
function verificar(spec, ef) {
  const r = [];
  const med = (ef && ef.mediciones) || {}, hoja = cargarHoja();
  const mp = med.prediccion;
  if (mp) {
    const d = Math.abs(mp.pasos_a - mp.teorico_pasos);
    r.push(prueba('caida_prediccion', d <= 1.5, true, num(mp.teorico_pasos, 2) + ' pasos ± 1,5 (√(2h/g) = ' + num(mp.teorico_s, 3) + ' s)', mp.pasos_a + ' pasos (' + num(mp.tiempo_a_s, 3) + ' s)', 'h=' + mp.altura_m + ' m, g=' + mp.g + ' m/s², motor ' + med.motor_fisica));
    r.push(prueba('masas_prediccion', mp.diferencia_pasos === 0, true, '0 pasos de diferencia', mp.diferencia_pasos + ' pasos', 'masas ' + mp.masa_a_kg + ' kg y ' + mp.masa_b_kg + ' kg: ' + mp.pasos_a + ' y ' + mp.pasos_b + ' pasos'));
    r.push(pruebaMostrado('numeros_prediccion', mp.mundo, mp.g_mostrado, hoja));
  } else r.push(prueba('caida_prediccion', false, true, 'predicción medida', 'sin medición'));

  const niveles = (med.niveles || []).filter(Boolean);
  const total = (spec.niveles || []).length;
  r.push(prueba('niveles_medidos', niveles.length === total && niveles.every((m) => m.pasos_caida != null), true, total + ' niveles con caída medida', niveles.filter((m) => m.pasos_caida != null).length + ' niveles medidos'));
  for (const m of niveles) {
    if (m.pasos_caida == null) continue;
    const d = Math.abs(m.pasos_caida - m.teorico_pasos);
    r.push(prueba('caida_nivel_' + m.nivel, d <= 1.5, true, num(m.teorico_pasos, 2) + ' pasos ± 1,5 (√(2h/g) = ' + num(m.teorico_s, 3) + ' s)', m.pasos_caida + ' pasos (' + num(m.tiempo_caida_s, 3) + ' s)', m.mundo + ': h=' + m.altura_m + ' m, g=' + m.g + ' m/s², diferencia ' + num(d, 2) + ' pasos'));
    r.push(prueba('masas_nivel_' + m.nivel, m.diferencia_pasos_masas === 0, true, '0 pasos de diferencia', m.diferencia_pasos_masas + ' pasos', 'masas ' + m.masa_caja_kg + ' kg y ' + m.masa_testigo_kg + ' kg: ' + m.pasos_caida + ' y ' + m.pasos_testigo + ' pasos'));
    r.push(pruebaMostrado('numeros_nivel_' + m.nivel, m.mundo, m.g_mostrado, hoja));
  }
  // Razón Luna/Tierra a igual altura
  const tierra = niveles.filter((m) => norm(m.mundo) === 'tierra' && m.pasos_caida != null);
  const luna = niveles.filter((m) => norm(m.mundo) === 'luna' && m.pasos_caida != null);
  let par = null;
  for (const a of tierra) for (const b of luna) if (!par && Math.abs(a.altura_m - b.altura_m) < 1e-9) par = [a, b];
  if (par) {
    const razon = par[1].pasos_caida / par[0].pasos_caida;
    r.push(prueba('razon_luna_tierra', razon >= 2.41 && razon <= 2.51, true, 'entre 2,41 y 2,51 (teórico ' + num(Math.sqrt(par[0].g / par[1].g), 3) + ')', num(razon, 3), 'Luna ' + par[1].pasos_caida + ' pasos / Tierra ' + par[0].pasos_caida + ' pasos a ' + par[0].altura_m + ' m'));
  } else {
    r.push(prueba('razon_luna_tierra', true, false, 'se mide solo si hay Tierra y Luna a igual altura', 'no aplica', tierra.length && luna.length ? 'Hay ambos mundos pero con alturas distintas.' : 'Falta uno de los dos mundos.'));
  }
  return r;
}

function pruebaMostrado(id, mundo, mostrado, hoja) {
  const ref = hoja.g[norm(mundo)];
  if (ref == null) return prueba(id, false, false, 'mundo con dato en la hoja', mundo + ': g = ' + mostrado + ' m/s²', 'Sin dato con fuente para este mundo.');
  return prueba(id, mostrado === num(ref, 2), true, 'g = ' + num(ref, 2) + ' m/s² (hoja de datos, ' + mundo + ')', 'g = ' + mostrado + ' m/s² (texto en pantalla)', 'Hoja: ' + hoja.origen);
}

module.exports = { validar, verificar };
