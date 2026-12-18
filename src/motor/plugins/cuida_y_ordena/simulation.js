'use strict';
const { DT, PASOS_CRECER, PASOS_BLOQUEO, PASOS_VUELO, PASOS_SACUDIDA, suave, azar, preparar, opcionesDe, Z, rectOpcion, rectHueco, rectTarjeta } = require('./shared');

// ---------- lógica del juego ----------
function crear(spec, deps) {
  const P = preparar(spec);
  const N = P.ordenadas.length;
  const med = {
    orden_colocado: [], elegidas_por_etapa: {}, correctas_por_etapa: {}, intentos_orden: [],
    errores: 0, errores_cuidar: 0, errores_ordenar: 0, max_errores: P.max,
    etapas_completadas: 0, pasos_crecimiento: 0
  };
  P.orden.forEach((id) => { med.elegidas_por_etapa[id] = []; med.correctas_por_etapa[id] = []; });

  // Baraja determinista para la fase de ordenar (nunca queda ya ordenada)
  const baraja = P.orden.slice();
  const rnd = azar(Number.isFinite(spec && spec.semilla_azar) ? spec.semilla_azar : 20261212);
  for (let i = baraja.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = baraja[i]; baraja[i] = baraja[j]; baraja[j] = t; }
  if (N > 1 && baraja.every((id, i) => id === P.orden[i])) baraja.push(baraja.shift());

  const s = {
    fase: 'jugando', modo: 'cuidar', i: 0, elegidas: [], cursor: 0, t: 0, paso: 0, aciertos: 0, errores: 0,
    mensaje: '', tono: 'info', anim: null, vuelo: null, sacudida: null, bloqueo: 0, visual: 0, colocadas: [], ultima_retro: ''
  };
  const presentar = (e, prefijo) => { s.mensaje = (prefijo || '') + e.nombre + ': ' + e.descripcion; s.tono = 'info'; };
  if (N > 0) presentar(P.ordenadas[0]);

  const libre = () => s.fase === 'jugando' && !s.anim && !s.vuelo && s.bloqueo === 0;
  function fallar(texto, id) {
    s.errores++; med.errores = s.errores;
    s.mensaje = texto; s.ultima_retro = texto; s.tono = 'error';
    s.sacudida = { id, p: 0 }; s.bloqueo = PASOS_BLOQUEO;
    if (s.errores > P.max) { s.fase = 'perdido'; s.mensaje = P.derrota; }
  }
  function primeraLibre(desde, delta) {
    for (let k = 0; k < baraja.length; k++) {
      const i = ((desde + k * delta) % baraja.length + baraja.length) % baraja.length;
      if (s.colocadas.indexOf(baraja[i]) < 0) return i;
    }
    return 0;
  }
  function elegir(k) {
    if (!libre() || !Number.isInteger(k)) return false;
    if (s.modo === 'cuidar') {
      const e = P.ordenadas[s.i]; const ops = opcionesDe(e); const o = ops[k];
      if (!o) return false;
      s.cursor = k;
      if (s.elegidas.indexOf(o.id) >= 0) return false; // ya acertada
      med.elegidas_por_etapa[e.id].push(o.id);
      if (o.correcta === true) {
        s.elegidas.push(o.id); s.aciertos++; med.correctas_por_etapa[e.id].push(o.id);
        s.mensaje = o.retro || ''; s.tono = 'acierto';
        if (ops.every((x) => x.correcta !== true || s.elegidas.indexOf(x.id) >= 0)) s.anim = { desde: s.i, p: 0 };
      } else {
        med.errores_cuidar++;
        fallar(o.retro || '', 'opcion:' + o.id);
      }
      return true;
    }
    const id = baraja[k];
    if (id == null || s.colocadas.indexOf(id) >= 0) return false;
    s.cursor = k;
    const puesto = s.colocadas.length, esperada = P.orden[puesto];
    med.intentos_orden.push({ puesto: puesto + 1, elegida: id, esperada, acierto: id === esperada });
    if (id === esperada) {
      const e = P.porId[id];
      s.colocadas.push(id); med.orden_colocado = s.colocadas.slice(); s.aciertos++;
      s.mensaje = (puesto + 1) + '.º ' + e.nombre + ': ' + e.descripcion; s.tono = 'acierto';
      s.vuelo = { id, p: 0, indice: k, puesto };
      s.cursor = primeraLibre(k, 1);
    } else {
      med.errores_ordenar++;
      fallar(P.porId[esperada].pista_orden || P.textos.instruccion_ordenar, 'tarjeta:' + id);
    }
    return true;
  }
  function mover(delta) {
    if (s.fase !== 'jugando' || !Number.isInteger(delta) || delta === 0) return false;
    const antes = s.cursor;
    if (s.modo === 'cuidar') {
      const n = opcionesDe(P.ordenadas[s.i]).length; if (n === 0) return false;
      s.cursor = ((s.cursor + delta) % n + n) % n;
    } else {
      s.cursor = primeraLibre(s.cursor + (delta > 0 ? 1 : -1), delta > 0 ? 1 : -1);
    }
    return s.cursor !== antes;
  }
  function accion(a) {
    if (!a) return false;
    if (a.tipo === 'elegir') return elegir(a.indice);
    if (a.tipo === 'confirmar') return elegir(s.cursor);
    if (a.tipo === 'mover') return mover(a.delta);
    return false;
  }

  function paso() {
    s.paso++; s.t = s.paso * DT;
    if (s.bloqueo > 0) s.bloqueo--;
    if (s.sacudida) { s.sacudida.p++; if (s.sacudida.p >= PASOS_SACUDIDA) s.sacudida = null; }
    if (s.fase !== 'jugando') return;
    if (s.anim) {
      s.anim.p++; med.pasos_crecimiento++;
      s.visual = s.anim.desde + suave(s.anim.p / PASOS_CRECER);
      if (s.anim.p >= PASOS_CRECER) {
        s.visual = s.anim.desde + 1; s.anim = null; med.etapas_completadas++;
        if (s.i < N - 1) { s.i++; s.elegidas = []; s.cursor = 0; presentar(P.ordenadas[s.i], '¡Creció! '); }
        else { s.modo = 'ordenar'; s.cursor = primeraLibre(0, 1); s.mensaje = P.textos.instruccion_ordenar; s.tono = 'info'; }
      }
    }
    if (s.vuelo) {
      s.vuelo.p++;
      if (s.vuelo.p >= PASOS_VUELO) {
        s.vuelo = null;
        if (s.colocadas.length >= N) { s.fase = 'ganado'; s.mensaje = P.victoria; s.tono = 'acierto'; }
      }
    }
  }

  function resumen() {
    const lineas = ['Etapas cuidadas: ' + med.etapas_completadas + ' de ' + N];
    if (s.colocadas.length) lineas.push('Orden: ' + s.colocadas.map((id) => P.porId[id].nombre).join(' → '));
    if (s.ultima_retro) lineas.push('Recuerda: ' + s.ultima_retro);
    return lineas;
  }
  function estado() {
    const entidades = [];
    const e = P.ordenadas[s.i];
    const ops = opcionesDe(e);
    if (s.modo === 'cuidar') {
      entidades.push({ id: 'planta', tipo: 'escena', x: Z.escena.x, y: Z.escena.y, w: Z.escena.w, h: Z.escena.h });
      ops.forEach((o, k) => {
        const r = rectOpcion(ops.length, k);
        entidades.push({ id: 'opcion:' + o.id, tipo: 'boton', indice: k, activa: s.elegidas.indexOf(o.id) < 0, x: r.x, y: r.y, w: r.w, h: r.h });
      });
    } else {
      for (let k = 0; k < N; k++) {
        const r = rectHueco(N, k);
        entidades.push({ id: 'hueco:' + (k + 1), tipo: 'hueco', indice: k, x: r.x, y: r.y, w: r.w, h: r.h });
      }
      baraja.forEach((id, k) => {
        if (s.colocadas.indexOf(id) >= 0) return;
        const r = rectTarjeta(N, k);
        entidades.push({ id: 'tarjeta:' + id, tipo: 'boton', indice: k, activa: true, x: r.x, y: r.y, w: r.w, h: r.h });
      });
    }
    return {
      fase: s.fase, nivel: s.modo === 'cuidar' ? 1 : 2, niveles: 2, t: s.t, paso: s.paso,
      aciertos: s.aciertos, errores: s.errores, mensaje: s.mensaje,
      mediciones: JSON.parse(JSON.stringify(med)),
      entidades,
      // propio de la mecánica
      modo: s.modo, tono: s.tono, max_errores: P.max, vidas: Math.max(0, P.max + 1 - s.errores),
      etapa: s.i, etapas: N, etapa_id: e ? e.id : null,
      elegidas: s.elegidas.slice(), cursor: s.cursor,
      visual: s.visual, creciendo: !!s.anim, ocupado: !libre(),
      baraja: baraja.slice(), colocadas: s.colocadas.slice(),
      vuelo: s.vuelo ? { id: s.vuelo.id, indice: s.vuelo.indice, puesto: s.vuelo.puesto, avance: s.vuelo.p / PASOS_VUELO } : null,
      sacudida: s.sacudida ? { id: s.sacudida.id, avance: s.sacudida.p / PASOS_SACUDIDA } : null,
      ultima_retro: s.ultima_retro,
      // opcionales que aprovecha el núcleo: rótulo del HUD y resumen de la pantalla final
      rotulo: s.modo === 'cuidar' ? 'Etapa ' + Math.min(N, s.i + 1) + ' de ' + N : 'Ordenar: ' + s.colocadas.length + ' de ' + N,
      resumen: resumen()
    };
  }
  return { paso, estado, accion };
}

module.exports = { crear };
