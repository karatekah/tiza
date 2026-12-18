'use strict';
const { DT, ANCHO, SUELO_Y, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO, PASOS_RESULTADO, PASOS_BLOQUEO, BOTONES_PRED, ELECCIONES, num, tCaida, tolerancia } = require('./shared');
const {crearFisica} = require('../../physics/planck-adapter');

function crear(spec, deps) {
  let pl = (deps && deps.planck) || globalThis.planck || null;
  if (!pl && typeof module !== 'undefined' && module.exports && typeof require === 'function') { try { pl = require('planck'); } catch (e) { pl = null; } }
  const ppm = spec.px_por_metro, anchoM = ANCHO / ppm;
  const P = spec.prediccion, N = spec.niveles, R = spec.retroalimentacion || {};
  const tol = tolerancia();

  let fase = 'jugando', etapa = 'predecir', nivelIdx = -1, paso = 0, aciertos = 0, errores = 0, mensaje = P.pregunta;
  let bloqueo = PASOS_BLOQUEO, fisica = null, temporizador = 0, pasosCaida = 0, enCaida = false;
  let seleccion = 1, eleccion = null, prediccionCorrecta = null, intentosPrediccion = 0;
  let objA = null, objB = null; // {cuerpo, y, pasos}
  let carrito = null, carritoX = 0, caja = null, testigo = null, cajaEstado = 'colgada', cajaX = 0, cajaY = 0, desfaseCaja = 0;
  let aciertosNivel = 0, intentosUsados = 0, fallosNivel = 0, ultimo = null;
  const mediciones = { dt: DT, px_por_metro: ppm, motor_fisica: null, prediccion: null, niveles: [] };

  const xA = anchoM / 3, xB = anchoM * 2 / 3;

  function cambiar(nueva, msj) { etapa = nueva; bloqueo = PASOS_BLOQUEO; if (msj != null) mensaje = msj; }

  function prepararPrediccion() {
    fisica = crearFisica(pl, P.g); mediciones.motor_fisica = fisica.motor;
    objA = { cuerpo: null, y: P.altura_m, pasos: null }; objB = { cuerpo: null, y: P.altura_m, pasos: null };
    eleccion = null; enCaida = false; pasosCaida = 0;
  }
  prepararPrediccion();

  function elegir(i) {
    seleccion = i; eleccion = ELECCIONES[i];
    const nombre = i === 0 ? P.objeto_a_nombre : i === 2 ? P.objeto_b_nombre : 'Los dos a la vez';
    cambiar('listo_soltar', 'Tu predicción: ' + nombre + '. Ahora suéltalos para comprobarlo.');
  }

  function soltarPrediccion() {
    const yc = P.altura_m + OBJETO_LADO / 2;
    objA.cuerpo = fisica.dinamico(xA, yc, P.objeto_a_masa_kg, OBJETO_LADO);
    objB.cuerpo = fisica.dinamico(xB, yc, P.objeto_b_masa_kg, OBJETO_LADO);
    pasosCaida = 0; enCaida = true; intentosPrediccion++;
    cambiar('cayendo_prediccion', 'Cayendo…');
  }

  function terminarPrediccion() {
    enCaida = false;
    const teo = tCaida(P.altura_m, P.g);
    const real = objA.pasos === objB.pasos ? 'a_la_vez' : (objA.pasos < objB.pasos ? 'a' : 'b');
    prediccionCorrecta = eleccion === real;
    mediciones.prediccion = {
      mundo: P.mundo, g: P.g, g_mostrado: num(P.g, 2), altura_m: P.altura_m,
      masa_a_kg: P.objeto_a_masa_kg, masa_b_kg: P.objeto_b_masa_kg,
      pasos_a: objA.pasos, pasos_b: objB.pasos, diferencia_pasos: Math.abs(objA.pasos - objB.pasos),
      tiempo_a_s: objA.pasos * DT, tiempo_b_s: objB.pasos * DT,
      teorico_s: teo, teorico_pasos: teo / DT,
      eleccion, resultado_real: real, correcta: prediccionCorrecta, intentos: intentosPrediccion
    };
    if (prediccionCorrecta) aciertos++; else errores++;
    const tiempos = ' ' + P.objeto_a_nombre + ': ' + num(objA.pasos * DT, 2) + ' s. ' + P.objeto_b_nombre + ': ' + num(objB.pasos * DT, 2) + ' s.';
    cambiar('resultado_prediccion', (prediccionCorrecta ? P.explicacion_acierto : P.explicacion_error) + tiempos);
  }

  function iniciarNivel(i) {
    nivelIdx = i; const n = N[i];
    fisica = crearFisica(pl, n.g);
    carrito = fisica.cinematico(n.carrito_x_inicial_m, CARRITO_ALTO / 2, 0); carritoX = n.carrito_x_inicial_m;
    caja = null; testigo = null; cajaEstado = 'colgada'; cajaX = n.caja_x_m; cajaY = CARRITO_ALTO + n.altura_m;
    aciertosNivel = 0; intentosUsados = 0; fallosNivel = 0; ultimo = null; enCaida = false; pasosCaida = 0;
    const teo = tCaida(n.altura_m, n.g);
    mediciones.niveles[i] = {
      nivel: i + 1, mundo: n.mundo, g: n.g, g_mostrado: num(n.g, 2), altura_m: n.altura_m, altura_mostrada: num(n.altura_m, 1),
      masa_caja_kg: n.masa_caja_kg, masa_testigo_kg: masaTestigo(n),
      teorico_s: teo, teorico_pasos: teo / DT,
      pasos_caida: null, tiempo_caida_s: null, pasos_testigo: null, diferencia_pasos_masas: null,
      caidas: 0, aciertos: 0, fallos: 0, carrito_velocidad_ms: n.carrito_velocidad_ms
    };
    cambiar('intro_nivel', n.texto);
  }

  // Segunda masa que cae junto a la caja (invisible) para medir que la masa no cambia el tiempo.
  function masaTestigo(n) {
    const pesada = Math.max(P.objeto_a_masa_kg, P.objeto_b_masa_kg), ligera = Math.min(P.objeto_a_masa_kg, P.objeto_b_masa_kg);
    if (pesada !== n.masa_caja_kg && pesada >= n.masa_caja_kg) return pesada * (pesada < n.masa_caja_kg * 2 ? 10 : 1);
    if (ligera !== n.masa_caja_kg) return ligera;
    return n.masa_caja_kg * 10;
  }

  function prepararIntento() {
    const n = N[nivelIdx];
    carrito.mover(n.carrito_x_inicial_m); carrito.velocidad(n.carrito_velocidad_ms); carritoX = n.carrito_x_inicial_m;
    cajaEstado = 'colgada'; cajaX = n.caja_x_m; cajaY = CARRITO_ALTO + n.altura_m; caja = null; testigo = null; enCaida = false; pasosCaida = 0;
    cambiar('apuntando', 'Suelta la caja para que caiga en el carrito. Intento ' + (intentosUsados + 1) + ' de ' + n.intentos + '.');
  }

  function soltarCaja() {
    const n = N[nivelIdx], yc = CARRITO_ALTO + n.altura_m + CAJA_LADO / 2;
    caja = { cuerpo: fisica.dinamico(n.caja_x_m, yc, n.masa_caja_kg, CAJA_LADO), pasos: null };
    testigo = { cuerpo: fisica.dinamico(n.caja_x_m, yc, mediciones.niveles[nivelIdx].masa_testigo_kg, CAJA_LADO), pasos: null };
    cajaEstado = 'cayendo'; pasosCaida = 0; enCaida = true; intentosUsados++;
    cambiar('cayendo', 'Cayendo…');
  }

  function resolverIntento(acierto) {
    const n = N[nivelIdx], m = mediciones.niveles[nivelIdx];
    enCaida = false;
    if (acierto) {
      aciertos++; aciertosNivel++; m.aciertos++; ultimo = { resultado: 'acierto' };
      cambiar('resultado_intento', R.acierto + ' La caja tardó ' + num(caja.pasos * DT, 2) + ' s en caer.');
    } else {
      errores++; fallosNivel++; m.fallos++;
      const pronto = carritoX < cajaX;
      ultimo = { resultado: pronto ? 'pronto' : 'tarde' };
      cambiar('resultado_intento', (pronto ? R.pronto : R.tarde) + ' ' + n.pista);
    }
    temporizador = PASOS_RESULTADO;
  }

  function trasResultado() {
    const n = N[nivelIdx];
    if (aciertosNivel >= n.aciertos_necesarios) {
      if (nivelIdx + 1 < N.length) iniciarNivel(nivelIdx + 1);
      else { fase = 'ganado'; etapa = 'fin'; mensaje = spec.mensajes.victoria; }
    } else if (n.intentos - intentosUsados < n.aciertos_necesarios - aciertosNivel) {
      fase = 'perdido'; etapa = 'fin'; mensaje = spec.mensajes.derrota;
    } else prepararIntento();
  }

  function continuar() {
    if (etapa === 'listo_soltar') soltarPrediccion();
    else if (etapa === 'resultado_prediccion') {
      if (prediccionCorrecta) iniciarNivel(0);
      else { prepararPrediccion(); cambiar('predecir', P.pregunta); }
    } else if (etapa === 'intro_nivel') prepararIntento();
    else if (etapa === 'apuntando') soltarCaja();
    else return false;
    return true;
  }

  function tecla(c) {
    if (fase !== 'jugando' || bloqueo > 0) return false;
    const confirma = c === 'Space' || c === 'Enter' || c === 'NumpadEnter';
    if (etapa === 'predecir') {
      if (c === 'Digit1' || c === 'Numpad1') { elegir(0); return true; }
      if (c === 'Digit2' || c === 'Numpad2') { elegir(1); return true; }
      if (c === 'Digit3' || c === 'Numpad3') { elegir(2); return true; }
      if (c === 'ArrowLeft') { seleccion = Math.max(0, seleccion - 1); return true; }
      if (c === 'ArrowRight') { seleccion = Math.min(2, seleccion + 1); return true; }
      if (confirma) { elegir(seleccion); return true; }
      return false;
    }
    if (confirma || (etapa === 'apuntando' && c === 'ArrowDown')) return continuar();
    return false;
  }

  function puntero(x, y) {
    if (fase !== 'jugando' || bloqueo > 0) return false;
    if (etapa === 'predecir') {
      for (let i = 0; i < 3; i++) { const b = BOTONES_PRED[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6) { elegir(i); return true; } }
      return false;
    }
    return continuar(); // en el resto de etapas basta tocar cualquier parte del lienzo
  }

  function avanzar() {
    if (fase !== 'jugando') return;
    paso++;
    if (bloqueo > 0) bloqueo--;
    if (etapa === 'cayendo_prediccion') {
      fisica.paso(); pasosCaida++;
      for (const o of [objA, objB]) {
        if (o.pasos != null) continue;
        const base = o.cuerpo.y() - OBJETO_LADO / 2;
        if (base <= 0) { o.pasos = pasosCaida; o.y = 0; o.cuerpo.quitar(); } else o.y = base;
      }
      if (objA.pasos != null && objB.pasos != null) terminarPrediccion();
    } else if (etapa === 'apuntando') {
      fisica.paso(); carritoX = carrito.x();
      if (carritoX > anchoM - CARRITO_ANCHO / 2) { carrito.mover(N[nivelIdx].carrito_x_inicial_m); carritoX = N[nivelIdx].carrito_x_inicial_m; } // vuelve a pasar, sin castigo
    } else if (etapa === 'cayendo') {
      const m = mediciones.niveles[nivelIdx];
      fisica.paso(); pasosCaida++; carritoX = carrito.x();
      if (carritoX >= anchoM - CARRITO_ANCHO / 2) { carrito.velocidad(0); }
      if (testigo.pasos == null && testigo.cuerpo.y() - CAJA_LADO / 2 <= CARRITO_ALTO) { testigo.pasos = pasosCaida; testigo.cuerpo.quitar(); }
      if (cajaEstado === 'cayendo') {
        const base = caja.cuerpo.y() - CAJA_LADO / 2;
        cajaY = base;
        if (caja.pasos == null && base <= CARRITO_ALTO) {
          caja.pasos = pasosCaida;
          if (Math.abs(cajaX - carritoX) <= tol) { cajaEstado = 'en_carrito'; cajaY = CARRITO_ALTO; desfaseCaja = cajaX - carritoX; caja.cuerpo.quitar(); }
          else cajaEstado = 'pasando';
        }
      } else if (cajaEstado === 'pasando') {
        const base = caja.cuerpo.y() - CAJA_LADO / 2;
        if (base <= 0) { cajaY = 0; cajaEstado = 'suelo'; caja.cuerpo.quitar(); } else cajaY = base;
      }
      if (caja.pasos != null && testigo.pasos != null) {
        m.pasos_caida = caja.pasos; m.tiempo_caida_s = caja.pasos * DT; m.pasos_testigo = testigo.pasos;
        m.diferencia_pasos_masas = Math.abs(caja.pasos - testigo.pasos);
        if (cajaEstado === 'en_carrito') { m.caidas++; cajaX = carritoX + desfaseCaja; resolverIntento(true); }
        else if (cajaEstado === 'suelo') { m.caidas++; resolverIntento(false); }
      }
    } else if (etapa === 'resultado_intento') {
      fisica.paso(); carritoX = carrito.x();
      if (carritoX >= anchoM - CARRITO_ANCHO / 2) carrito.velocidad(0);
      if (cajaEstado === 'en_carrito') cajaX = carritoX + desfaseCaja;
      if (--temporizador <= 0) trasResultado();
    }
  }

  function entidades() {
    const X = (m) => m * ppm, Y = (m) => SUELO_Y - m * ppm, e = [];
    if (nivelIdx < 0) {
      const l = OBJETO_LADO * ppm;
      e.push({ id: 'objeto_a', x: X(xA) - l / 2, y: Y(objA.y) - l, w: l, h: l });
      e.push({ id: 'objeto_b', x: X(xB) - l / 2, y: Y(objB.y) - l, w: l, h: l });
    } else {
      const l = CAJA_LADO * ppm;
      e.push({ id: 'carrito', x: X(carritoX - CARRITO_ANCHO / 2), y: Y(CARRITO_ALTO), w: CARRITO_ANCHO * ppm, h: CARRITO_ALTO * ppm });
      e.push({ id: 'caja', x: X(cajaX) - l / 2, y: Y(cajaY) - l, w: l, h: l });
    }
    return e;
  }

  function resumen() {
    const r = [];
    const mp = mediciones.prediccion;
    if (mp) r.push(P.objeto_a_nombre + ' (' + num(mp.masa_a_kg, 2) + ' kg) y ' + String(P.objeto_b_nombre).replace(/^./, (c) => c.toLowerCase()) + ' (' + num(mp.masa_b_kg, 2) + ' kg) cayeron en ' + num(mp.tiempo_a_s, 2) + ' s y ' + num(mp.tiempo_b_s, 2) + ' s: sin aire, el peso no cambia la caída.');
    for (const m of mediciones.niveles) if (m && m.tiempo_caida_s != null) r.push(m.mundo + ' (g = ' + m.g_mostrado + ' m/s²): la caja cayó ' + m.altura_mostrada + ' m en ' + num(m.tiempo_caida_s, 2) + ' s.');
    return r;
  }

  function estado() {
    const n = nivelIdx >= 0 ? N[nivelIdx] : null;
    const g = n ? n.g : P.g, h = n ? n.altura_m : P.altura_m, mundo = n ? n.mundo : P.mundo;
    return JSON.parse(JSON.stringify({
      fase, nivel: nivelIdx + 1, niveles: N.length, t: paso * DT, paso, aciertos, errores, mensaje,
      mediciones, entidades: entidades(),
      etapa, rotulo: n ? 'Nivel ' + (nivelIdx + 1) + ' de ' + N.length + ' · ' + mundo : 'Predicción · ' + mundo,
      mundo, g, g_mostrado: num(g, 2), altura_m: h, px_por_metro: ppm, bloqueo_entrada: bloqueo,
      seleccion, eleccion, prediccion_correcta: prediccionCorrecta,
      objetos: [{ id: 'a', x_m: xA, y_m: objA.y, pasos: objA.pasos }, { id: 'b', x_m: xB, y_m: objB.y, pasos: objB.pasos }],
      carrito: n ? { x_m: carritoX, v_ms: n.carrito_velocidad_ms, ancho_m: CARRITO_ANCHO, alto_m: CARRITO_ALTO } : null,
      caja: n ? { x_m: cajaX, y_m: cajaY, estado: cajaEstado, lado_m: CAJA_LADO, masa_kg: n.masa_caja_kg } : null,
      tolerancia_m: tol, aciertos_nivel: aciertosNivel, aciertos_necesarios: n ? n.aciertos_necesarios : 0,
      intentos: n ? n.intentos : 0, intentos_usados: intentosUsados, fallos_nivel: fallosNivel,
      cronometro_s: (enCaida ? pasosCaida : (caja && caja.pasos) || (objA.pasos || 0)) * DT, en_caida: enCaida,
      ultimo, temporizador, resumen: resumen()
    }));
  }

  return { paso: avanzar, estado, tecla, puntero };
}

module.exports = { crear };
