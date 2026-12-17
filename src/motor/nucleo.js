// Núcleo del motor: pantallas, bucle de paso fijo, entrada, sprites, sonido y window.__game.
// No contiene reglas de ningún juego: todo lo decide la mecánica (JUEGO_MECANICAS[spec.mecanica]) a partir de la spec.
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var DT = 1 / 60, ANCHO = 960, ALTO = 540;
  var $ = function (id) { return document.getElementById(id); };

  var spec = {};
  try { spec = JSON.parse($('spec').textContent); } catch (e) { console.error('No se pudo leer la spec del juego', e); }
  var M = (window.JUEGO_MECANICAS || {})[spec.mecanica];
  var deps = { planck: window.planck };
  var paleta = Object.assign({ fondo: '#e8f4ff', primario: '#2f5fd0', acento: '#ffc93c', texto: '#1d2433' }, (spec.arte && spec.arte.paleta) || {});

  var lienzo = $('lienzo'), ctx = lienzo.getContext('2d');
  var modo = 'inicio';        // 'inicio' | 'jugando' | 'final'
  var juego = null, pasos = 0, acum = 0, ultimo = null, pausado = false, esperaFinal = 0, escala = 1;
  var previo = { aciertos: 0, errores: 0, etapa: null };
  var vistaAncho = 0, vistaAlto = 0;

  // ── Paleta y textos de la spec ──
  var raizCss = document.documentElement.style;
  raizCss.setProperty('--fondo', paleta.fondo); raizCss.setProperty('--primario', paleta.primario);
  raizCss.setProperty('--acento', paleta.acento); raizCss.setProperty('--texto', paleta.texto);
  function poner(id, texto) { var el = $(id); if (el) el.textContent = texto == null ? '' : String(texto); }
  document.title = spec.titulo || 'Juego';
  poner('hud-titulo', spec.titulo); poner('inicio-titulo', spec.titulo); poner('inicio-grado', spec.grado);
  poner('inicio-objetivo', spec.objetivo); poner('inicio-instrucciones', spec.instrucciones);

  // Créditos y fuentes
  (function () {
    var lista = $('lista-fuentes'); if (!lista) return;
    var fuentes = Array.isArray(spec.fuentes) ? spec.fuentes : [];
    fuentes.forEach(function (f) {
      var li = document.createElement('li');
      var dato = document.createElement('strong'); dato.textContent = (f.dato || '') + (f.valor ? ': ' + f.valor : '');
      li.appendChild(dato); li.appendChild(document.createElement('br'));
      if (/^https?:\/\//.test(f.url || '')) {
        var a = document.createElement('a'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = f.fuente || f.url; li.appendChild(a);
        var u = document.createElement('span'); u.className = 'url'; u.textContent = ' ' + f.url; li.appendChild(u);
      } else { li.appendChild(document.createTextNode(f.fuente || '')); }
      lista.appendChild(li);
    });
    if (!fuentes.length) { var li = document.createElement('li'); li.textContent = 'Este juego no declara fuentes.'; lista.appendChild(li); }
  })();

  // ── Sprites SVG de la spec → Image por data URI (si falla, la mecánica dibuja su respaldo) ──
  var sprites = {};
  (function () {
    var s = (spec.arte && spec.arte.sprites) || {};
    Object.keys(s).forEach(function (nombre) {
      var svg = s[nombre];
      if (typeof svg !== 'string' || svg.indexOf('<svg') < 0) return;
      try {
        if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
        var vb = /viewBox=["']\s*([\d.+-]+)[ ,]+([\d.+-]+)[ ,]+([\d.+-]+)[ ,]+([\d.+-]+)/.exec(svg);
        var cab = svg.slice(svg.indexOf('<svg'), svg.indexOf('>', svg.indexOf('<svg')));
        if (vb && !/\swidth=/.test(cab)) svg = svg.replace('<svg', '<svg width="' + (vb[3] * 4) + '" height="' + (vb[4] * 4) + '"');
        var img = new Image();
        img.onload = function () { if (img.naturalWidth > 0) sprites[nombre] = img; };
        img.onerror = function () { delete sprites[nombre]; };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } catch (e) { /* sin sprite: respaldo */ }
    });
  })();

  // ── Utilidades que recibe la mecánica al dibujar ──
  function texto(c, str, x, y, anchoMax, alto) {
    // Escribe con salto de línea usando la fuente y alineación actuales. `alto`: interlineado en px
    // (si es mucho mayor que la letra se toma como alto máximo de la caja). Devuelve la «y» de la línea siguiente.
    var tam = parseFloat((/(\d+(?:\.\d+)?)px/.exec(c.font) || [])[1]) || 16;
    var inter = alto && alto <= tam * 2.2 ? alto : tam * 1.25;
    var maxLineas = alto && alto > tam * 2.2 ? Math.max(1, Math.floor(alto / inter)) : Infinity;
    var lineas = [];
    String(str == null ? '' : str).split('\n').forEach(function (parrafo) {
      var linea = '';
      parrafo.split(/\s+/).forEach(function (p) {
        var cand = linea ? linea + ' ' + p : p;
        if (anchoMax && c.measureText(cand).width > anchoMax && linea) { lineas.push(linea); linea = p; } else linea = cand;
      });
      lineas.push(linea);
    });
    if (lineas.length > maxLineas) { lineas = lineas.slice(0, maxLineas); lineas[maxLineas - 1] = lineas[maxLineas - 1].replace(/\s*\S*$/, '') + '…'; }
    lineas.forEach(function (l) { c.fillText(l, x, y); y += inter; });
    return y;
  }
  var util = { sprite: function (n) { return sprites[n] || null; }, paleta: paleta, texto: texto, t: 0 };

  // ── Sonido (WebAudio, solo tras pulsar Jugar) ──
  var audio = null, silencio = false;
  try { silencio = window.localStorage.getItem('juego_silencio') === '1'; } catch (e) { /* sin almacenamiento */ }
  function iniciarAudio() {
    if (audio) return;
    try { var C = window.AudioContext || window.webkitAudioContext; if (C) audio = new C(); if (audio && audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
  }
  function tono(frec, dur, cuando, tipo, vol) {
    if (!audio || silencio) return;
    try {
      var t0 = audio.currentTime + (cuando || 0), o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo || 'sine'; o.frequency.setValueAtTime(frec, t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.09, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(audio.destination); o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { /* sin sonido */ }
  }
  var sonidos = {
    toque: function () { tono(520, 0.07, 0, 'triangle', 0.05); },
    acierto: function () { tono(660, 0.12, 0, 'triangle'); tono(880, 0.18, 0.1, 'triangle'); },
    error: function () { tono(220, 0.2, 0, 'sawtooth', 0.05); tono(170, 0.25, 0.14, 'sawtooth', 0.05); },
    victoria: function () { [523, 659, 784, 1047].forEach(function (f, i) { tono(f, 0.22, i * 0.13, 'triangle'); }); },
    derrota: function () { [392, 330, 262].forEach(function (f, i) { tono(f, 0.28, i * 0.18, 'sine', 0.07); }); }
  };
  function pintarSonido() { var b = $('btn-sonido'); if (b) { b.textContent = silencio ? 'Sonido: no' : 'Sonido: sí'; b.setAttribute('aria-pressed', String(!silencio)); } }
  pintarSonido();

  // ── Estado público ──
  function estadoJuego() { try { return juego ? juego.estado() : null; } catch (e) { console.error(e); return null; } }
  function estadoPublico() {
    var e = estadoJuego() || { nivel: 0, niveles: 0, t: 0, paso: 0, aciertos: 0, errores: 0, mensaje: '', mediciones: {}, entidades: [] };
    if (modo === 'inicio') e.fase = 'inicio';
    return e;
  }
  var api = { version: VERSION, spec: spec, estado: estadoPublico, sugerencia: function () { if (modo !== 'jugando' || !M || !M.bot) return null; try { return M.bot(juego.estado(), spec) || null; } catch (e) { console.error(e); return null; } } };
  Object.defineProperty(api, 'pasos', { enumerable: true, get: function () { return pasos; } });
  window.__game = api;

  // ── Pantallas ──
  function mostrar(id, ver) { var el = $(id); if (el) el.hidden = !ver; }
  function nuevoJuego() { juego = M.crear(spec, deps); var e = juego.estado(); previo = { aciertos: e.aciertos || 0, errores: e.errores || 0, etapa: e.etapa }; }

  function empezar() {
    if (!M) return;
    iniciarAudio();
    try { nuevoJuego(); } catch (e) { console.error(e); poner('mensaje', 'No se pudo iniciar el juego.'); return; }
    modo = 'jugando'; acum = 0; ultimo = null; pausado = false;
    mostrar('pantalla-inicio', false); mostrar('pantalla-final', false); mostrar('pantalla-creditos', false);
    sonidos.toque();
    try { lienzo.focus({ preventScroll: true }); } catch (e) { lienzo.focus(); }
    actualizarHud(); dibujar();
  }

  function terminar(e) {
    modo = 'final'; esperaFinal = 0.9;
    var gano = e.fase === 'ganado';
    if (gano) sonidos.victoria(); else sonidos.derrota();
    poner('final-titulo', gano ? '¡Ganaste!' : '¡Casi!');
    poner('final-mensaje', (spec.mensajes && (gano ? spec.mensajes.victoria : spec.mensajes.derrota)) || e.mensaje || '');
    poner('final-marcador', 'Aciertos: ' + (e.aciertos || 0) + ' · Errores: ' + (e.errores || 0));
    var ul = $('final-resumen');
    if (ul) {
      ul.textContent = '';
      (Array.isArray(e.resumen) ? e.resumen : []).slice(0, 4).forEach(function (linea) { var li = document.createElement('li'); li.textContent = linea; ul.appendChild(li); });
      mostrar('final-resumen-caja', ul.children.length > 0);
    }
    $('pantalla-final').className = 'pantalla ' + (gano ? 'ganado' : 'perdido');
  }

  var creditosDesde = null;
  function abrirCreditos() { pausado = true; mostrar('pantalla-creditos', true); var b = $('btn-cerrar-creditos'); if (b) b.focus(); }
  function cerrarCreditos() {
    pausado = false; ultimo = null; mostrar('pantalla-creditos', false);
    if (modo === 'jugando') lienzo.focus(); else if (modo === 'inicio') $('btn-jugar').focus(); else $('btn-reintentar').focus();
  }

  function actualizarHud() {
    var e = estadoPublico();
    poner('hud-nivel', e.rotulo || (e.niveles ? 'Nivel ' + Math.max(1, e.nivel || 1) + ' de ' + e.niveles : ''));
    poner('hud-aciertos', 'Aciertos: ' + (e.aciertos || 0));
    poner('hud-errores', 'Errores: ' + (e.errores || 0));
    var m = $('mensaje'); var txt = modo === 'inicio' ? (spec.objetivo || '') : (e.mensaje || '');
    if (m && m.textContent !== txt) m.textContent = txt;
  }

  // ── Bucle: paso fijo 1/60 con acumulador ──
  function trasPaso() {
    var e = juego.estado();
    if ((e.aciertos || 0) > previo.aciertos) sonidos.acierto();
    if ((e.errores || 0) > previo.errores) sonidos.error();
    previo.aciertos = e.aciertos || 0; previo.errores = e.errores || 0; previo.etapa = e.etapa;
    if (e.fase === 'ganado' || e.fase === 'perdido') { terminar(e); return true; }
    return false;
  }

  function dibujar() {
    var e = estadoJuego();
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, ANCHO, ALTO);
    ctx.fillStyle = paleta.fondo; ctx.fillRect(0, 0, ANCHO, ALTO);
    if (!M || !e) return;
    util.t = e.t || 0;
    try { ctx.save(); M.dibujar(ctx, e, spec, util); ctx.restore(); }
    catch (err) { ctx.restore(); if (!dibujar.avisado) { dibujar.avisado = true; console.error('Error al dibujar', err); } }
  }

  function cuadro() {
    window.requestAnimationFrame(cuadro);
    if (window.innerWidth !== vistaAncho || window.innerHeight !== vistaAlto) ajustar(); // por si el navegador no avisa del cambio de tamaño
    var ahora = window.performance.now();
    if (ultimo == null) ultimo = ahora;
    var delta = (ahora - ultimo) / 1000; ultimo = ahora;
    if (delta < 0) delta = 0; if (delta > 0.25) delta = 0.25;
    if (modo === 'jugando' && !pausado && juego) {
      acum += delta;
      while (acum >= DT - 1e-9 && modo === 'jugando') {
        try { juego.paso(); } catch (err) { console.error('Error en el paso del juego', err); modo = 'final'; break; }
        pasos++; acum -= DT;
        if (trasPaso()) break;
      }
      actualizarHud();
    } else if (modo === 'final' && esperaFinal > 0) {
      esperaFinal -= delta;
      if (esperaFinal <= 0) { mostrar('pantalla-final', true); var b = $('btn-reintentar'); if (b) b.focus(); }
    }
    dibujar();
  }

  // ── Entrada: teclado y puntero/táctil → M.entrada ──
  var TECLAS_JUEGO = { Space: 1, Enter: 1, NumpadEnter: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };
  function enviar(evento) {
    if (modo !== 'jugando' || pausado || !juego || !M || !M.entrada) return;
    try { var antes = juego.estado().etapa; M.entrada(juego, evento); var e = juego.estado(); if (e.etapa !== antes) sonidos.toque(); actualizarHud(); dibujar(); }
    catch (err) { console.error('Error en la entrada', err); }
  }
  window.addEventListener('keydown', function (ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.code === 'Escape' && !$('pantalla-creditos').hidden) { cerrarCreditos(); return; }
    if (modo !== 'jugando' || pausado) return;
    var destino = ev.target && ev.target.tagName;
    if ((destino === 'BUTTON' || destino === 'A') && (ev.code === 'Space' || ev.code === 'Enter')) return; // el botón enfocado manda
    if (TECLAS_JUEGO[ev.code] || /^Digit|^Numpad/.test(ev.code)) ev.preventDefault();
    if (ev.repeat) return;
    enviar({ tipo: 'tecla', tecla: ev.code });
  });
  lienzo.addEventListener('pointerdown', function (ev) {
    var r = lienzo.getBoundingClientRect(); if (!r.width || !r.height) return;
    ev.preventDefault();
    enviar({ tipo: 'puntero', x: (ev.clientX - r.left) * ANCHO / r.width, y: (ev.clientY - r.top) * ALTO / r.height });
  });

  $('btn-jugar').addEventListener('click', empezar);
  $('btn-reintentar').addEventListener('click', empezar);
  $('btn-sonido').addEventListener('click', function () {
    silencio = !silencio; try { window.localStorage.setItem('juego_silencio', silencio ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
    pintarSonido(); this.blur(); if (modo === 'jugando') lienzo.focus();
  });
  ['btn-creditos', 'btn-creditos-inicio', 'btn-creditos-final'].forEach(function (id) { var b = $(id); if (b) b.addEventListener('click', abrirCreditos); });
  $('btn-cerrar-creditos').addEventListener('click', cerrarCreditos);

  // ── Tamaño responsivo: el escenario mantiene 16:9 y la letra de las pantallas escala con él ──
  function ajustar() {
    var hud = $('hud'), msj = $('mensaje'), esc = $('escenario');
    vistaAncho = window.innerWidth; vistaAlto = window.innerHeight;
    var bajo = vistaAlto < 480; // celular apaisado: el mensaje queda solo para lectores de pantalla (el lienzo ya lo muestra)
    var enLienzo = !!(M && M.mensaje_en_lienzo); // la mecánica ya dibuja su mensaje: la franja queda solo para lectores de pantalla
    document.body.className = (bajo ? 'bajo' : '') + (enLienzo ? ' msj-lienzo' : '');
    var libreAlto = vistaAlto - (hud ? hud.offsetHeight : 0) - (msj && !bajo && !enLienzo ? msj.offsetHeight : 0) - (bajo ? 8 : 20);
    var ancho = Math.max(280, Math.min(window.innerWidth - 12, libreAlto * ANCHO / ALTO, 1600));
    if (libreAlto < 160) ancho = Math.max(280, window.innerWidth - 12);
    ancho = Math.floor(ancho);
    $('juego').style.width = ancho + 'px';
    esc.style.height = Math.round(ancho * ALTO / ANCHO) + 'px';
    esc.style.fontSize = (ancho / ANCHO * 16).toFixed(2) + 'px';
    var k = Math.max(1, Math.min(2, (ancho * (window.devicePixelRatio || 1)) / ANCHO));
    k = Math.round(k * 4) / 4;
    if (lienzo.width !== ANCHO * k) { lienzo.width = ANCHO * k; lienzo.height = ALTO * k; }
    escala = k;
    dibujar();
  }
  window.addEventListener('resize', ajustar);
  window.addEventListener('orientationchange', ajustar);

  // ── Arranque ──
  if (!M) {
    console.error('Mecánica desconocida: ' + spec.mecanica);
    poner('inicio-instrucciones', 'Este juego no se pudo preparar (mecánica desconocida).');
    $('btn-jugar').disabled = true;
  } else {
    try { nuevoJuego(); } catch (e) { console.error('No se pudo crear el juego', e); $('btn-jugar').disabled = true; }
  }
  ajustar(); actualizarHud();
  try { $('btn-jugar').focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
  window.requestAnimationFrame(cuadro);
})();
