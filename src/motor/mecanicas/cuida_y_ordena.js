// Mecánica «Cuida y ordena»: secuencia y condiciones.
// Fase 1 (cuidar): en cada etapa el alumno elige TODO lo que hace falta entre varias opciones; al completarlas la planta crece.
// Fase 2 (ordenar): coloca las etapas en su orden tocando cuál va ahora.
// Lógica pura y determinista (sin DOM, sin reloj, sin azar libre). El dibujo solo se usa en el navegador.
(function (raiz) {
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

  // ---------- hoja de datos (solo en Node; en el navegador no hace falta) ----------
  let hojaFrijolCache;
  function hojaFrijol() {
    if (hojaFrijolCache !== undefined) return hojaFrijolCache;
    hojaFrijolCache = null;
    try {
      if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
        hojaFrijolCache = require('../../../datos/hoja-frijol.json');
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

  function acciones(estado) {
    if (!estado || estado.fase !== 'jugando' || estado.ocupado) return [];
    return (estado.entidades || []).filter((e) => e.tipo === 'boton' && e.activa)
      .map((e) => ({ tipo: 'elegir', indice: e.indice, id: e.id }));
  }

  // Jugador ideal: en «cuidar» usa el teclado (Digit1..N); en «ordenar» usa el puntero. Así se prueban los dos controles.
  function bot(estado, spec) {
    if (!estado || estado.fase !== 'jugando' || estado.ocupado) return null;
    const P = preparar(spec);
    if (estado.modo === 'cuidar') {
      const ops = opcionesDe(P.porId[estado.etapa_id]);
      const k = ops.findIndex((o) => o.correcta === true && (estado.elegidas || []).indexOf(o.id) < 0);
      return k >= 0 ? { tecla: 'Digit' + (k + 1) } : null;
    }
    const esperada = P.orden[(estado.colocadas || []).length];
    const ent = (estado.entidades || []).find((e) => e.id === 'tarjeta:' + esperada);
    return ent ? { clic: { x: R(ent.x + ent.w / 2), y: R(ent.y + ent.h / 2) } } : null;
  }

  function entrada(juego, evento) {
    if (!juego || !evento) return false;
    const est = juego.estado();
    if (est.fase !== 'jugando') return false;
    if (evento.tipo === 'tecla') {
      const tecla = String(evento.tecla || '');
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(tecla);
      if (m) return juego.accion({ tipo: 'elegir', indice: Number(m[1]) - 1 });
      if (tecla === 'Enter' || tecla === 'Space' || tecla === 'NumpadEnter') return juego.accion({ tipo: 'confirmar' });
      const cols = est.modo === 'cuidar' ? columnasOpciones((est.entidades || []).filter((e) => e.tipo === 'boton').length) : 1;
      if (tecla === 'ArrowRight') return juego.accion({ tipo: 'mover', delta: 1 });
      if (tecla === 'ArrowLeft') return juego.accion({ tipo: 'mover', delta: -1 });
      if (tecla === 'ArrowDown') return juego.accion({ tipo: 'mover', delta: cols });
      if (tecla === 'ArrowUp') return juego.accion({ tipo: 'mover', delta: -cols });
      return false;
    }
    if (evento.tipo === 'puntero') {
      const x = Number(evento.x), y = Number(evento.y);
      const ent = (est.entidades || []).find((e) => e.tipo === 'boton' && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);
      return ent ? juego.accion({ tipo: 'elegir', indice: ent.indice }) : false;
    }
    return false;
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

  // =====================================================================
  //  DIBUJO (solo navegador). Lienzo lógico 960×540.
  // =====================================================================
  function trazoRedondo(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function lineasDe(ctx, str, anchoMax) {
    const lineas = [];
    String(str || '').split('\n').forEach((parrafo) => {
      let linea = '';
      parrafo.split(/\s+/).filter(Boolean).forEach((palabra) => {
        const prueba = linea ? linea + ' ' + palabra : palabra;
        if (linea && ctx.measureText(prueba).width > anchoMax) { lineas.push(linea); linea = palabra; } else linea = prueba;
      });
      if (linea) lineas.push(linea);
    });
    return lineas;
  }
  // Escribe texto con salto de línea y lo achica hasta que quepa en la caja. alinear: 'left' | 'center'.
  function textoEnCaja(ctx, str, x, y, w, h, tam, color, o) {
    o = o || {};
    const peso = o.peso || '600', minimo = o.minimo || 12;
    let lineas = [], alto = 0;
    for (; tam >= minimo; tam -= 1) {
      ctx.font = peso + ' ' + tam + 'px ' + FUENTE;
      lineas = lineasDe(ctx, str, w); alto = tam * 1.22;
      if (lineas.length * alto <= h && lineas.every((l) => ctx.measureText(l).width <= w)) break;
    }
    ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = o.alinear === 'center' ? 'center' : 'left';
    const x0 = o.alinear === 'center' ? x + w / 2 : x;
    const y0 = o.arriba ? y + alto / 2 : y + (h - lineas.length * alto) / 2 + alto / 2;
    lineas.forEach((l, i) => ctx.fillText(l, x0, y0 + i * alto));
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function mezclar(a, b, p) {
    const h = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const A = h(a), B = h(b);
    return 'rgb(' + A.map((v, i) => R(v + (B[i] - v) * limitar(p, 0, 1))).join(',') + ')';
  }
  function imagen(util, nombre) {
    try {
      const im = util && typeof util.sprite === 'function' && nombre ? util.sprite(nombre) : null;
      if (im && im.complete !== false && im.naturalWidth !== 0) return im;
    } catch (e) { /* se usa el respaldo */ }
    return null;
  }

  // ----- formas de respaldo: planta de frijol continua, g de 0 (semilla) a 6 (vaina abierta con semillas nuevas) -----
  const FORMAS = [['semilla', 0], ['raiz', 1], ['brote', 2], ['germin', 2], ['hoja', 3], ['planta', 3], ['flor', 4], ['vaina', 5], ['fruto', 5]];
  function formaDe(etapa) {
    const txt = norm((etapa && etapa.sprite) || '') + ' ' + norm(etapa && etapa.id);
    for (const [clave, g] of FORMAS) if (txt.indexOf(clave) >= 0) return g;
    return null;
  }
  function frijolito(ctx, x, y, r, ang, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = color || '#9b3b2f';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.4, r * 0.5, r * 0.22, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function hoja(ctx, x, y, ang, largo, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(largo * 0.45, -largo * 0.48, largo, 0);
    ctx.quadraticCurveTo(largo * 0.45, largo * 0.48, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = Math.max(1, largo * 0.04);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(largo * 0.85, 0); ctx.stroke();
    ctx.restore();
  }
  function florcita(ctx, x, y, r) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = i % 2 ? '#f3e5f5' : '#ffffff';
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ce93d8'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdd835'; ctx.beginPath(); ctx.arc(x, y, r * 0.26, 0, Math.PI * 2); ctx.fill();
  }
  function vaina(ctx, x, y, largo, ang, madurez) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = mezclar('#7cb342', '#d4a94e', madurez);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(largo * 0.18, largo * 0.5, 0, largo);
    ctx.quadraticCurveTo(-largo * 0.24, largo * 0.5, 0, 0); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(-largo * 0.02, largo * (0.2 + i * 0.17), largo * 0.055, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // cx: centro; sy: línea del suelo; u: unidad (lado/12); g: crecimiento continuo; t: segundos del juego (vaivén).
  function plantaFrijol(ctx, cx, sy, u, g, t) {
    const seg = (a, b) => limitar((g - a) / (b - a), 0, 1);
    const ySem = sy + 1.25 * u;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // raíz: lo primero que sale
    const r1 = seg(0.1, 1), r2 = seg(1, 3);
    if (r1 > 0) {
      const largo = u * (1.1 * r1 + 1.25 * r2), y0 = ySem + 0.45 * u;
      ctx.strokeStyle = '#f7ecd0'; ctx.lineWidth = Math.max(1.5, u * 0.26);
      ctx.beginPath(); ctx.moveTo(cx, y0); ctx.quadraticCurveTo(cx - 0.35 * u, y0 + largo * 0.5, cx + 0.1 * u, y0 + largo); ctx.stroke();
      if (r2 > 0) {
        ctx.lineWidth = Math.max(1, u * 0.15);
        [[0.35, -1, 0.9], [0.55, 1, 1.0], [0.8, -1, 0.6]].forEach(([f, lado, l]) => {
          const yy = y0 + largo * f;
          ctx.beginPath(); ctx.moveTo(cx - 0.1 * u, yy); ctx.quadraticCurveTo(cx + lado * l * u * 0.6 * r2, yy + 0.1 * u, cx + lado * l * u * r2, yy + 0.45 * u * r2); ctx.stroke();
        });
      }
    }
    // tallo
    const H = u * (2.65 * seg(1, 2) + 3.4 * seg(2, 3) + 1.5 * seg(3, 4));
    const vaiven = Math.sin(t * 1.5) * 0.045 * u * (H / u);
    const cima = { x: cx + vaiven, y: ySem - H };
    const ctrl = { x: cx - 0.5 * u, y: ySem - H * 0.5 };
    const pt = (q) => ({
      x: (1 - q) * (1 - q) * cx + 2 * (1 - q) * q * ctrl.x + q * q * cima.x,
      y: (1 - q) * (1 - q) * ySem + 2 * (1 - q) * q * ctrl.y + q * q * cima.y
    });
    const seco = seg(4.7, 5.6);
    const verde = mezclar('#43a047', '#b9b24a', seco), verdeOsc = mezclar('#2e7d32', '#8d8a3a', seco);
    if (H > 0.05 * u) {
      ctx.strokeStyle = verdeOsc; ctx.lineWidth = Math.max(2, u * (0.3 + 0.12 * seg(2, 4)));
      ctx.beginPath(); ctx.moveTo(cx, ySem); ctx.quadraticCurveTo(ctrl.x, ctrl.y, cima.x, cima.y); ctx.stroke();
    }
    const enAltura = (alt) => pt(H > 0 ? limitar((alt * u) / H, 0, 1) : 0);
    // semilla y cotiledones (el frijol los saca de la tierra)
    if (g < 1.15) {
      frijolito(ctx, cx, ySem, u * 0.72, -0.25, '#9b3b2f');
    } else {
      const c = enAltura(2.65), abre = seg(1.6, 2.3), encoge = 1 - seg(2.4, 3.2);
      if (encoge > 0.02) {
        const rc = u * 0.62 * (0.55 + 0.45 * encoge);
        const tono = mezclar('#9b3b2f', '#c5d86d', seg(1.5, 2.2));
        [-1, 1].forEach((lado) => {
          ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(lado * (0.15 + abre * 0.95));
          ctx.fillStyle = tono; ctx.beginPath(); ctx.ellipse(lado * rc * 0.5, -rc * 0.2, rc * 0.62, rc * 1.05, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
      }
    }
    // hojas
    const h1 = seg(2.05, 3);
    if (h1 > 0) {
      const p = enAltura(4.4);
      hoja(ctx, p.x, p.y, -0.35, 2.3 * u * h1, verde);
      hoja(ctx, p.x, p.y, Math.PI + 0.35, 2.3 * u * h1, verde);
    }
    const h2 = seg(2.6, 3.6);
    if (h2 > 0) {
      [-Math.PI / 2 - 0.75, -Math.PI / 2, -Math.PI / 2 + 0.75].forEach((a) => hoja(ctx, cima.x, cima.y, a, 1.7 * u * h2, mezclar('#66bb6a', '#c2bb55', seco)));
    }
    const h3 = seg(3, 4);
    if (h3 > 0) {
      const p = enAltura(5.9), q = enAltura(3.2);
      hoja(ctx, p.x, p.y, -0.15, 2.0 * u * h3, verde);
      hoja(ctx, p.x, p.y, Math.PI + 0.15, 2.0 * u * h3, verde);
      hoja(ctx, q.x, q.y, Math.PI - 0.2, 1.5 * u * h3, verde);
    }
    // flores → vainas
    const puntos = [[6.6, 1.25, -0.15], [5.2, -1.3, 0.2], [3.9, 1.35, -0.1]];
    const fl = seg(3.3, 4) * (1 - seg(4.15, 4.7)), va = seg(4.2, 5);
    puntos.forEach(([alt, lado, ang], i) => {
      const p = enAltura(alt), x = p.x + lado * u, y = p.y - 0.2 * u;
      if (fl > 0 || va > 0) {
        ctx.strokeStyle = verdeOsc; ctx.lineWidth = Math.max(1, u * 0.14);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x, y); ctx.stroke();
      }
      if (va > 0) vaina(ctx, x, y, 2.5 * u * va * (i === 0 ? 1 : 0.85), ang, seg(4.6, 5));
      if (fl > 0) florcita(ctx, x, y, 0.62 * u * fl);
    });
    // vaina madura que se abre: semillas nuevas
    const ab = seg(5.05, 6);
    if (ab > 0) {
      const p = enAltura(6.6), x = p.x + 1.25 * u, y = p.y - 0.2 * u;
      for (let i = 0; i < 4; i++) {
        const caida = suave(limitar(ab * 1.4 - i * 0.12, 0, 1));
        frijolito(ctx, x + (0.5 + i * 0.75) * u * caida, y + (0.6 + i * 0.5) * u + caida * (1.2 + i * 0.25) * u, u * 0.36 * (0.5 + 0.5 * caida), 0.4 * i, '#9b3b2f');
      }
    }
  }
  function medalla(ctx, x, y, w, h, numero, pal) {
    const r = Math.min(w, h) * 0.3;
    ctx.fillStyle = pal.primario; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '800 ' + R(r * 1.1) + 'px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(numero), x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  // Marco de una etapa: cielo y tierra (escenario «maceta») o panel liso. Devuelve la caja cuadrada del sprite y la línea del suelo.
  function marco(ctx, pal, escenario, x, y, w, h, radio, margenSup) {
    const lado = Math.min(w, h - (margenSup || 0)), sx = x + (w - lado) / 2, sy = y + h - lado, suelo = sy + lado * (2 / 3);
    ctx.save(); trazoRedondo(ctx, x, y, w, h, radio); ctx.clip();
    if (escenario === 'liso') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
    } else {
      const cielo = ctx.createLinearGradient(0, y, 0, suelo);
      cielo.addColorStop(0, '#bfe6ff'); cielo.addColorStop(1, '#eaf7ff');
      ctx.fillStyle = cielo; ctx.fillRect(x, y, w, suelo - y);
      ctx.fillStyle = '#8d6748'; ctx.fillRect(x, suelo, w, y + h - suelo);
      ctx.fillStyle = '#6fbf4a'; ctx.fillRect(x, suelo - lado * 0.012, w, lado * 0.03);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(x + ((i * 97 + 31) % 100) / 100 * w, suelo + (((i * 53 + 17) % 100) / 100) * (y + h - suelo - 6) + 6, lado * 0.012 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    return { lado, sx, sy, suelo, cx: x + w / 2 };
  }
  // Dibuja una vista (sprite SVG de la spec o forma de respaldo) dentro de la caja de un marco.
  function vista(ctx, util, v, m, t, alfa, pal) {
    if (!v || alfa <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= limitar(alfa, 0, 1);
    const im = imagen(util, v.sprite);
    if (im) {
      const e = 0.9 + 0.1 * limitar(alfa, 0, 1); // crece un poco al aparecer, anclada al suelo
      const lado = m.lado * e;
      try { ctx.drawImage(im, m.cx - lado / 2, m.suelo - lado * (2 / 3), lado, lado); } catch (err) { /* imagen no dibujable */ }
    } else if (v.forma != null) {
      plantaFrijol(ctx, m.cx, m.suelo, m.lado / 12, v.forma, t);
    } else {
      medalla(ctx, m.sx, m.sy, m.lado, m.lado, v.numero, pal);
    }
    ctx.restore();
  }
  const cacheVistas = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function vistasDe(spec) {
    if (cacheVistas && spec && cacheVistas.has(spec)) return cacheVistas.get(spec);
    const P = preparar(spec);
    const lista = P.ordenadas.map((e, i) => ({ id: e.id, sprite: e.sprite, forma: formaDe(e), numero: i + 1, nombre: e.nombre }));
    const ultima = lista[lista.length - 1];
    if (ultima) {
      const hayFinal = lleno(spec.sprite_final) && spec.arte && spec.arte.sprites && lleno(spec.arte.sprites[spec.sprite_final]);
      lista.push(hayFinal ? { id: '__final', sprite: spec.sprite_final, forma: ultima.forma != null ? ultima.forma + 1 : null, numero: ultima.numero, nombre: ultima.nombre }
        : { id: '__final', sprite: ultima.sprite, forma: ultima.forma != null ? ultima.forma + 1 : null, numero: ultima.numero, nombre: ultima.nombre });
    }
    const res = { P, lista };
    if (cacheVistas && spec) cacheVistas.set(spec, res);
    return res;
  }

  // ----- iconos de respaldo para las opciones -----
  function gota(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath(); c.moveTo(x, y - r);
    c.bezierCurveTo(x + r * 0.95, y - r * 0.1, x + r * 0.8, y + r, x, y + r);
    c.bezierCurveTo(x - r * 0.8, y + r, x - r * 0.95, y - r * 0.1, x, y - r); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(x - r * 0.28, y + r * 0.25, r * 0.14, r * 0.3, 0.4, 0, Math.PI * 2); c.fill();
  }
  function sol(c, x, y, r, t) {
    c.strokeStyle = '#ffb300'; c.lineWidth = Math.max(2, r * 0.16); c.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (t || 0) * 0.3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
    c.fillStyle = '#ffca28'; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fill();
  }
  function tachar(c, x, y, r) {
    c.strokeStyle = '#e53935'; c.lineWidth = Math.max(3, r * 0.22); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - r * 0.8, y - r * 0.8); c.lineTo(x + r * 0.8, y + r * 0.8); c.stroke();
  }
  const ICONOS = {
    agua(c, x, y, r) { gota(c, x, y, r * 0.9, '#29b6f6'); },
    exceso_agua(c, x, y, r) {
      c.fillStyle = '#81d4fa'; c.beginPath(); c.ellipse(x, y + r * 0.75, r, r * 0.28, 0, 0, Math.PI * 2); c.fill();
      gota(c, x - r * 0.55, y - r * 0.25, r * 0.5, '#29b6f6'); gota(c, x + r * 0.55, y - r * 0.25, r * 0.5, '#29b6f6'); gota(c, x, y + r * 0.05, r * 0.55, '#0288d1');
    },
    sin_agua(c, x, y, r) { gota(c, x, y, r * 0.85, '#b3e5fc'); tachar(c, x, y, r); },
    aire(c, x, y, r) {
      c.strokeStyle = '#78909c'; c.lineWidth = Math.max(2.5, r * 0.18); c.lineCap = 'round';
      [-0.5, 0, 0.5].forEach((d, i) => {
        const yy = y + d * r, x1 = x - r * 0.9, x2 = x + r * (i === 1 ? 0.75 : 0.45);
        c.beginPath(); c.moveTo(x1, yy); c.lineTo(x2, yy); c.arc(x2, yy - r * 0.2, r * 0.2, Math.PI / 2, -Math.PI * 0.75, true); c.stroke();
      });
    },
    temperatura(c, x, y, r) {
      c.fillStyle = '#eceff1'; trazoRedondo(c, x - r * 0.2, y - r, r * 0.4, r * 1.5, r * 0.2); c.fill();
      c.strokeStyle = '#90a4ae'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#fb8c00'; c.fillRect(x - r * 0.08, y - r * 0.3, r * 0.16, r * 0.8);
      c.beginPath(); c.arc(x, y + r * 0.62, r * 0.36, 0, Math.PI * 2); c.fill();
    },
    frio(c, x, y, r) {
      c.strokeStyle = '#4fc3f7'; c.lineWidth = Math.max(2.5, r * 0.16); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.9, y - Math.sin(a) * r * 0.9); c.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); c.stroke(); }
    },
    luz(c, x, y, r, t) { sol(c, x, y, r, t); },
    oscuridad(c, x, y, r) {
      c.fillStyle = '#37474f'; trazoRedondo(c, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.3); c.fill();
      c.fillStyle = '#fff59d'; c.beginPath(); c.arc(x, y, r * 0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#37474f'; c.beginPath(); c.arc(x + r * 0.25, y - r * 0.15, r * 0.45, 0, Math.PI * 2); c.fill();
    },
    semillas(c, x, y, r) { frijolito(c, x - r * 0.4, y - r * 0.3, r * 0.34, -0.4); frijolito(c, x + r * 0.45, y - r * 0.05, r * 0.34, 0.5); frijolito(c, x - r * 0.15, y + r * 0.5, r * 0.34, 0.1); },
    flor(c, x, y, r) { florcita(c, x, y, r * 0.85); },
    raiz(c, x, y, r) {
      c.strokeStyle = '#a1887f'; c.lineWidth = Math.max(2.5, r * 0.18); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y - r * 0.9); c.lineTo(x, y + r * 0.9); c.moveTo(x, y - r * 0.2); c.lineTo(x - r * 0.6, y + r * 0.4); c.moveTo(x, y + r * 0.1); c.lineTo(x + r * 0.6, y + r * 0.7); c.stroke();
    },
    cortar(c, x, y, r) { florcita(c, x, y, r * 0.7); tachar(c, x, y, r); },
    nada(c, x, y, r) { c.strokeStyle = '#b0bec5'; c.lineWidth = Math.max(3, r * 0.2); c.setLineDash([r * 0.3, r * 0.3]); c.beginPath(); c.arc(x, y, r * 0.7, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
  };
  const ALIAS_ICONO = [['exceso', 'exceso_agua'], ['encharc', 'exceso_agua'], ['sin_agua', 'sin_agua'], ['sequ', 'sin_agua'], ['agua', 'agua'], ['riego', 'agua'], ['humed', 'agua'],
    ['aire', 'aire'], ['viento', 'aire'], ['oxigen', 'aire'], ['frio', 'frio'], ['hielo', 'frio'], ['temp', 'temperatura'], ['calor', 'temperatura'],
    ['oscur', 'oscuridad'], ['noche', 'oscuridad'], ['sombra', 'oscuridad'], ['sol', 'luz'], ['luz', 'luz'], ['semilla', 'semillas'], ['flor', 'flor'], ['raiz', 'raiz'],
    ['cort', 'cortar'], ['arranc', 'cortar'], ['nada', 'nada'], ['vacio', 'nada']];
  function icono(ctx, util, nombre, x, y, r, t) {
    // Orden: icono propio con ese nombre exacto → sprite de la spec con ese nombre → icono propio por parecido.
    const n = norm(nombre);
    if (!n) return false;
    let f = ICONOS[n];
    if (!f) {
      const im = imagen(util, nombre);
      if (im) { try { ctx.drawImage(im, x - r, y - r, r * 2, r * 2); return true; } catch (e) { /* respaldo */ } }
      const a = ALIAS_ICONO.find(([clave]) => n.indexOf(clave) >= 0); f = a && ICONOS[a[1]];
    }
    if (!f) return false;
    ctx.save(); f(ctx, x, y, r, t); ctx.restore();
    return true;
  }
  function corazon(ctx, x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.9); ctx.fill();
  }
  function insignia(ctx, x, y, r, numero, fondo, color) {
    ctx.fillStyle = fondo; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.font = '800 ' + R(r * 1.25) + 'px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(numero), x, y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function palomita(ctx, x, y, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, r * 0.3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y); ctx.lineTo(x - r * 0.15, y + r * 0.5); ctx.lineTo(x + r * 0.7, y - r * 0.5); ctx.stroke();
  }

  function dibujar(ctx, estado, spec, util) {
    if (!ctx || !estado) return;
    spec = spec || {};
    const pal = Object.assign({ fondo: '#eef7ee', primario: '#2e7d32', acento: '#fb8c00', texto: '#22313f' },
      (spec.arte && spec.arte.paleta) || {}, (util && util.paleta) || {});
    const { P, lista } = vistasDe(spec);
    const escenario = spec.escenario === 'liso' ? 'liso' : 'maceta';
    const t = estado.t || 0, N = P.ordenadas.length;
    const ents = estado.entidades || [];
    const sacudir = (id) => (estado.sacudida && estado.sacudida.id === id ? Math.sin(estado.sacudida.avance * Math.PI * 6) * 7 * (1 - estado.sacudida.avance) : 0);

    ctx.save();
    ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.fondo; ctx.fillRect(0, 0, ANCHO, ALTO);

    // ----- barra superior: fase, etapa y vidas -----
    ctx.fillStyle = pal.primario; ctx.fillRect(0, 0, ANCHO, Z.barra);
    const enCuidar = estado.modo === 'cuidar';
    const etapaAct = P.ordenadas[estado.etapa] || {};
    const tituloBarra = enCuidar ? P.textos.titulo_cuidar + '  ·  ' + (estado.etapa + 1) + ' de ' + N + ': ' + (etapaAct.nombre || '') : P.textos.titulo_ordenar;
    const vidasMax = P.max + 1, anchoVidas = vidasMax * 26 + 10;
    textoEnCaja(ctx, tituloBarra, 20, 0, ANCHO - 50 - anchoVidas, Z.barra, 24, '#ffffff', { peso: '800', minimo: 14 });
    for (let i = 0; i < vidasMax; i++) {
      const viva = i < estado.vidas;
      const late = viva && i === estado.vidas - 1 && estado.sacudida ? 1 + 0.25 * Math.sin(estado.sacudida.avance * Math.PI) : 1;
      corazon(ctx, ANCHO - 24 - (vidasMax - 1 - i) * 26, Z.barra / 2, 10 * late, viva ? '#ff5252' : 'rgba(255,255,255,0.28)');
    }

    if (enCuidar) {
      // ----- escena de la planta -----
      const E = Z.escena;
      ctx.fillStyle = 'rgba(0,0,0,0.10)'; trazoRedondo(ctx, E.x + 3, E.y + 5, E.w, E.h, 22); ctx.fill();
      const m = marco(ctx, pal, escenario, E.x, E.y, E.w, E.h, 22, 46); // margen para la cinta del nombre
      ctx.save(); trazoRedondo(ctx, E.x, E.y, E.w, E.h, 22); ctx.clip();
      if (escenario === 'maceta') {
        // sol y nubes que se mueven con el tiempo del juego
        sol(ctx, E.x + E.w - 52, E.y + 50, 30, t);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        [[0, 44, 1], [210, 84, 0.7]].forEach(([dx, yy, e]) => {
          const x = E.x - 70 + ((t * 9 * e + dx) % (E.w + 140));
          ctx.beginPath(); ctx.arc(x, E.y + yy, 16 * e, 0, Math.PI * 2); ctx.arc(x + 20 * e, E.y + yy - 8 * e, 20 * e, 0, Math.PI * 2); ctx.arc(x + 42 * e, E.y + yy, 15 * e, 0, Math.PI * 2); ctx.fill();
        });
      }
      const v = limitar(estado.visual || 0, 0, lista.length - 1);
      const a = lista[Math.floor(v)], b = lista[Math.min(lista.length - 1, Math.floor(v) + 1)], f = v - Math.floor(v);
      const conImg = (x) => !!imagen(util, x && x.sprite);
      if (f > 0 && a && b && !conImg(a) && !conImg(b) && a.forma != null && b.forma != null) {
        plantaFrijol(ctx, m.cx, m.suelo, m.lado / 12, a.forma + (b.forma - a.forma) * f, t); // crecimiento continuo
      } else {
        vista(ctx, util, a, m, t, 1 - f, pal);
        if (f > 0) vista(ctx, util, b, m, t, f, pal);
      }
      if (estado.creciendo) { // destellos durante el crecimiento
        ctx.fillStyle = 'rgba(255,241,118,0.9)';
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.05 + t * 2, rad = 60 + 50 * f + (i % 2) * 22;
          ctx.beginPath(); ctx.arc(m.cx + Math.cos(ang) * rad, m.suelo - 50 + Math.sin(ang) * rad * 0.7, 4 + (i % 3), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
      ctx.strokeStyle = pal.primario; ctx.lineWidth = 4; trazoRedondo(ctx, E.x, E.y, E.w, E.h, 22); ctx.stroke();
      // cinta con el nombre de la etapa y avance
      const nombreVista = (lista[Math.round(v)] || a || {}).nombre || '';
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; trazoRedondo(ctx, E.x + 12, E.y + 12, 190, 38, 19); ctx.fill();
      textoEnCaja(ctx, nombreVista, E.x + 24, E.y + 12, 166, 38, 22, pal.texto, { peso: '800', minimo: 13 });
      for (let i = 0; i < N; i++) {
        const hecho = i < estado.etapa || (estado.modo !== 'cuidar');
        ctx.fillStyle = i === estado.etapa ? pal.acento : hecho ? '#ffffff' : 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.arc(E.x + E.w / 2 - (N - 1) * 11 + i * 22, E.y + E.h - 16, i === estado.etapa ? 7 : 5, 0, Math.PI * 2); ctx.fill();
      }

      // ----- pregunta y opciones -----
      textoEnCaja(ctx, etapaAct.pregunta || '', Z.panel.x + 4, Z.panel.y, Z.panel.w - 8, 64, 25, pal.texto, { peso: '800', minimo: 15 });
      const ops = opcionesDe(etapaAct);
      ents.filter((e) => e.tipo === 'boton').forEach((e) => {
        const o = ops[e.indice]; if (!o) return;
        const hecha = !e.activa, enCursor = estado.cursor === e.indice && estado.fase === 'jugando';
        const x = e.x + sacudir(e.id), y = e.y;
        const mal = estado.sacudida && estado.sacudida.id === e.id;
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; trazoRedondo(ctx, x + 2, y + 4, e.w, e.h, 16); ctx.fill();
        ctx.fillStyle = hecha ? '#dff3df' : mal ? '#ffe3e0' : '#ffffff'; trazoRedondo(ctx, x, y, e.w, e.h, 16); ctx.fill();
        ctx.lineWidth = enCursor ? 5 + Math.sin(t * 5) : 3;
        ctx.strokeStyle = hecha ? '#43a047' : mal ? '#e53935' : enCursor ? pal.acento : '#b9c4cc';
        trazoRedondo(ctx, x, y, e.w, e.h, 16); ctx.stroke();
        insignia(ctx, x + 22, y + e.h / 2, 13, e.indice + 1, hecha ? '#43a047' : pal.primario, '#ffffff');
        const rIcono = Math.min(24, e.h * 0.3);
        const hayIcono = icono(ctx, util, o.icono || o.id, x + 42 + rIcono, y + e.h / 2, rIcono, t);
        const xt = x + 42 + (hayIcono ? rIcono * 2 + 10 : 4);
        textoEnCaja(ctx, o.texto || '', xt, y + 6, e.x + e.w - 38 - (xt - sacudir(e.id)), e.h - 12, 21, pal.texto, { peso: '700', minimo: 12 });
        if (hecha) palomita(ctx, x + e.w - 22, y + e.h / 2, 11, '#2e7d32');
      });
    } else {
      // ----- fase de ordenar -----
      const siguiente = estado.colocadas.length;
      textoEnCaja(ctx, '1 → ' + N, 20, 62, 160, 26, 17, pal.texto, { peso: '700' });
      const dibujarTarjeta = (r, v, numero, resaltado, color) => {
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; trazoRedondo(ctx, r.x + 2, r.y + 4, r.w, r.h, 14); ctx.fill();
        ctx.fillStyle = '#ffffff'; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
        const altoImg = r.h - 34;
        const m = marco(ctx, pal, escenario, r.x + 5, r.y + 5, r.w - 10, altoImg - 5, 10);
        ctx.save(); trazoRedondo(ctx, r.x + 5, r.y + 5, r.w - 10, altoImg - 5, 10); ctx.clip();
        vista(ctx, util, v, m, 0, 1, pal); ctx.restore();
        textoEnCaja(ctx, v.nombre || '', r.x + 6, r.y + altoImg, r.w - 12, 32, 17, pal.texto, { peso: '800', alinear: 'center', minimo: 10 });
        ctx.lineWidth = resaltado ? 5 + Math.sin(t * 5) : 3; ctx.strokeStyle = color;
        trazoRedondo(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
        if (numero != null) insignia(ctx, r.x + 17, r.y + 17, 12, numero, color === '#b9c4cc' ? pal.primario : color, '#ffffff');
      };
      const vistaPorId = {}; lista.forEach((v) => { vistaPorId[v.id] = v; });
      // huecos
      ents.filter((e) => e.tipo === 'hueco').forEach((e) => {
        const idPuesto = estado.colocadas[e.indice];
        const enVuelo = estado.vuelo && estado.vuelo.puesto === e.indice;
        if (idPuesto != null && !enVuelo) {
          dibujarTarjeta(e, vistaPorId[idPuesto], e.indice + 1, false, '#43a047');
        } else {
          const toca = e.indice === siguiente && estado.fase === 'jugando';
          ctx.fillStyle = toca ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)'; trazoRedondo(ctx, e.x, e.y, e.w, e.h, 14); ctx.fill();
          ctx.setLineDash([9, 7]); ctx.lineWidth = toca ? 4 : 2.5; ctx.strokeStyle = toca ? pal.acento : '#9fb0bb';
          trazoRedondo(ctx, e.x, e.y, e.w, e.h, 14); ctx.stroke(); ctx.setLineDash([]);
          insignia(ctx, e.x + e.w / 2, e.y + e.h / 2, toca ? 24 + Math.sin(t * 4) * 2 : 20, e.indice + 1, toca ? pal.acento : '#c3ced6', '#ffffff');
        }
        if (e.indice < N - 1) { // flecha entre huecos
          ctx.fillStyle = pal.primario; const xf = e.x + e.w + 5, yf = e.y + e.h / 2;
          ctx.beginPath(); ctx.moveTo(xf - 4, yf - 7); ctx.lineTo(xf + 4, yf); ctx.lineTo(xf - 4, yf + 7); ctx.fill();
        }
      });
      // tarjetas por colocar
      if (estado.fase !== 'ganado' && siguiente < N) {
        textoEnCaja(ctx, P.textos.instruccion_ordenar, 20, 232, 920, 28, 19, pal.texto, { peso: '700', alinear: 'center', minimo: 12 });
      }
      ents.filter((e) => e.tipo === 'boton').forEach((e) => {
        const id = e.id.slice('tarjeta:'.length);
        const r = { x: e.x + sacudir(e.id), y: e.y, w: e.w, h: e.h };
        const mal = estado.sacudida && estado.sacudida.id === e.id;
        const enCursor = estado.cursor === e.indice && estado.fase === 'jugando';
        dibujarTarjeta(r, vistaPorId[id], e.indice + 1, enCursor, mal ? '#e53935' : enCursor ? pal.acento : '#b9c4cc');
      });
      // tarjeta en vuelo hacia su hueco (interpolada con el avance que publica el estado)
      if (estado.vuelo) {
        const de = rectTarjeta(N, estado.vuelo.indice), a = rectHueco(N, estado.vuelo.puesto), p = suave(estado.vuelo.avance);
        const r = { x: de.x + (a.x - de.x) * p, y: de.y + (a.y - de.y) * p - Math.sin(p * Math.PI) * 18, w: de.w + (a.w - de.w) * p, h: de.h + (a.h - de.h) * p };
        dibujarTarjeta(r, vistaPorId[estado.vuelo.id], estado.vuelo.puesto + 1, false, '#43a047');
      }
      // al terminar: la vista final (semillas nuevas) en el centro
      if (siguiente >= N && !estado.vuelo && lista.length) {
        const r = { x: ANCHO / 2 - 75, y: 256, w: 150, h: 150 };
        ctx.fillStyle = '#ffffff'; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
        const m = marco(ctx, pal, escenario, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 12);
        ctx.save(); trazoRedondo(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 12); ctx.clip();
        vista(ctx, util, lista[lista.length - 1], m, t, 1, pal); ctx.restore();
        ctx.lineWidth = 4 + Math.sin(t * 4); ctx.strokeStyle = pal.acento; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
      }
    }

    // ----- panel de mensaje (retroalimentación) -----
    const Mz = Z.mensaje;
    const tono = estado.fase === 'perdido' ? 'error' : estado.tono;
    const colores = tono === 'error' ? ['#fff1ee', '#e53935'] : tono === 'acierto' ? ['#eefbea', '#43a047'] : ['#ffffff', pal.primario];
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; trazoRedondo(ctx, Mz.x + 2, Mz.y + 4, Mz.w, Mz.h, 18); ctx.fill();
    ctx.fillStyle = colores[0]; trazoRedondo(ctx, Mz.x, Mz.y, Mz.w, Mz.h, 18); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = colores[1]; trazoRedondo(ctx, Mz.x, Mz.y, Mz.w, Mz.h, 18); ctx.stroke();
    const cxI = Mz.x + 46, cyI = Mz.y + Mz.h / 2;
    ctx.fillStyle = colores[1]; ctx.beginPath(); ctx.arc(cxI, cyI, 24, 0, Math.PI * 2); ctx.fill();
    if (tono === 'acierto') palomita(ctx, cxI, cyI, 15, '#ffffff');
    else if (tono === 'error') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cxI - 9, cyI - 9); ctx.lineTo(cxI + 9, cyI + 9); ctx.moveTo(cxI + 9, cyI - 9); ctx.lineTo(cxI - 9, cyI + 9); ctx.stroke(); }
    else { ctx.fillStyle = '#ffffff'; ctx.font = '800 30px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('i', cxI, cyI + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
    let mensaje = estado.mensaje || '';
    if (estado.fase === 'perdido' && estado.ultima_retro) mensaje = estado.ultima_retro + ' ' + mensaje;
    textoEnCaja(ctx, mensaje, Mz.x + 86, Mz.y + 8, Mz.w - 104, Mz.h - 16, 23, pal.texto, { peso: '700', minimo: 13 });
    ctx.restore();
  }

  // ---------- esquema de la spec (plano, sin $ref ni oneOf) ----------
  const cadena = (description, extra) => Object.assign({ type: 'string', description }, extra || {});
  const esquema = {
    type: 'object',
    properties: {
      mecanica: { type: 'string', enum: ['cuida_y_ordena'] },
      tema: cadena('Tema en una palabra en minúsculas, p. ej. "frijol", "mariposa", "ciclo_del_agua". Con "frijol" se comprueba contra datos/hoja-frijol.json.'),
      titulo: cadena('Título corto del juego.'),
      grado: cadena('Grado escolar, p. ej. "3.º de primaria".'),
      objetivo: cadena('Qué aprende el alumno, en una oración.'),
      instrucciones: cadena('Cómo se juega, en una o dos oraciones para el alumno.'),
      mensajes: {
        type: 'object',
        properties: { victoria: cadena('Mensaje al ganar.'), derrota: cadena('Mensaje al perder, amable y que invite a reintentar.') },
        required: ['victoria', 'derrota']
      },
      arte: {
        type: 'object',
        properties: {
          paleta: {
            type: 'object',
            properties: { fondo: cadena('Color #rrggbb.'), primario: cadena('Color #rrggbb.'), acento: cadena('Color #rrggbb.'), texto: cadena('Color #rrggbb.') },
            required: ['fondo', 'primario', 'acento', 'texto']
          },
          sprites: {
            type: 'object',
            description: 'Opcional. Mapa nombre → SVG completo (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">…</svg>), formas geométricas, pocos trazos, fondo transparente y línea del suelo en y=80 (lo de abajo queda enterrado). Un sprite por etapa y, si se quiere, uno para sprite_final.',
            additionalProperties: { type: 'string' }
          }
        },
        required: ['paleta']
      },
      fuentes: {
        type: 'array', minItems: 1, maxItems: 8,
        items: {
          type: 'object',
          properties: { dato: cadena('Hecho que respalda.'), valor: cadena('Valor o resumen del hecho.'), fuente: cadena('Nombre de la fuente.'), url: cadena('URL de la fuente.') },
          required: ['dato', 'valor', 'fuente', 'url']
        }
      },
      escenario: { type: 'string', enum: ['maceta', 'liso'], description: '"maceta": cielo y tierra (plantas). "liso": panel blanco para otros temas.' },
      max_errores: { type: 'integer', minimum: 1, maximum: 10, description: 'Errores permitidos. Se pierde al superar este número.' },
      etapas: {
        type: 'array', minItems: 3, maxItems: 8,
        description: 'Etapas de la secuencia. En cada una el alumno debe elegir TODAS las opciones correctas para avanzar a la siguiente.',
        items: {
          type: 'object',
          properties: {
            id: cadena('Identificador sin espacios. Para frijol usar: semilla, raiz, brote, hojas, flor, vaina.'),
            nombre: cadena('Nombre visible, máximo 22 caracteres.'),
            descripcion: cadena('Qué pasa en esta etapa, una oración sencilla (máx. 170 caracteres).'),
            sprite: cadena('Nombre del sprite en arte.sprites; si falta se usa un dibujo de respaldo.'),
            pregunta: cadena('Pregunta de la etapa, p. ej. "¿Qué necesita la semilla para germinar?" (máx. 100 caracteres).'),
            pista_orden: cadena('Se muestra cuando el alumno debía colocar ESTA etapa y eligió otra; explica por qué va aquí (máx. 190 caracteres).'),
            opciones: {
              type: 'array', minItems: 2, maxItems: 6,
              description: 'Al menos una correcta y una incorrecta (distractor que ataque una idea errónea).',
              items: {
                type: 'object',
                properties: {
                  id: cadena('Identificador sin espacios, único en la etapa. Para frijol preferir: agua, aire, temperatura, luz, exceso_agua, sin_agua, oscuridad, frio.'),
                  texto: cadena('Texto del botón, máximo 30 caracteres.'),
                  icono: cadena('Opcional. Icono: agua, exceso_agua, sin_agua, aire, temperatura, frio, luz, oscuridad, semillas, flor, raiz, cortar, nada, o un nombre de arte.sprites.'),
                  correcta: { type: 'boolean', description: 'true si hace falta en esta etapa.' },
                  retro: cadena('Retroalimentación al elegirla: si es incorrecta explica la idea errónea; si es correcta, por qué hace falta (máx. 190 caracteres).')
                },
                required: ['id', 'texto', 'correcta', 'retro']
              }
            }
          },
          required: ['id', 'nombre', 'descripcion', 'sprite', 'pregunta', 'pista_orden', 'opciones']
        }
      },
      orden_correcto: { type: 'array', minItems: 3, maxItems: 8, items: { type: 'string' }, description: 'Los id de TODAS las etapas, cada uno una vez, en el orden correcto.' },
      sprite_final: cadena('Opcional. Sprite que se muestra al completar la última etapa (p. ej. la vaina abierta con semillas nuevas).'),
      semilla_azar: { type: 'integer', minimum: 1, maximum: 999999, description: 'Opcional. Semilla fija para barajar las tarjetas de la fase de ordenar.' },
      textos: {
        type: 'object',
        properties: {
          titulo_cuidar: cadena('Título de la fase de elegir condiciones, p. ej. "Cuida tu frijol".'),
          titulo_ordenar: cadena('Título de la fase de ordenar.'),
          instruccion_ordenar: cadena('Instrucción de la fase de ordenar, una oración.')
        },
        required: ['titulo_cuidar', 'titulo_ordenar', 'instruccion_ordenar']
      }
    },
    required: ['mecanica', 'tema', 'titulo', 'grado', 'objetivo', 'instrucciones', 'mensajes', 'arte', 'fuentes', 'max_errores', 'etapas', 'orden_correcto', 'textos']
  };

  const M = {
    nombre: 'cuida_y_ordena',
    mensaje_en_lienzo: true,
    descripcion: 'Secuencia y condiciones, sin física. Elegir cuando el tema es un proceso por etapas con requisitos en cada una (ciclo de vida de una planta o un animal, ciclo del agua, pasos de un procedimiento) o una clasificación por turnos. El alumno elige qué hace falta en cada etapa entre opciones con distractores que atacan ideas erróneas y luego coloca las etapas en orden; pierde si supera el máximo de errores.',
    esquema, validar, crear, acciones, bot, entrada, dibujar, verificar
  };
  raiz.JUEGO_MECANICAS = raiz.JUEGO_MECANICAS || {}; raiz.JUEGO_MECANICAS[M.nombre] = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
