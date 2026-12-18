// probar_juego(rutaHtml, {dirCapturas}) → Promise<{ pasa, pruebas, capturas, erroresConsola, textoVisible, ms }>
// Abre el HTML empaquetado con Playwright y reloj falso instalado ANTES de cargar, pulsa #btn-jugar y juega:
// bucle de clock.runFor(…) + window.__game.sugerencia() ejecutada con teclado y ratón REALES.
// Con replay validado se agrupan cuadros de espera, manteniendo los pasos de física a 60 Hz.
// CLI: node src/herramientas/probar_juego.js salidas/x.html [dirCapturas]
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { abrirNavegador } = require('./abrir_navegador');

const ANCHO = 960, ALTO = 540;
const UMBRAL_MOVIMIENTO = 0.001; // fracción de píxeles muestreados que debe cambiar entre cuadros (0,1 %)
const UMBRAL_CONTROL = 0.0001; // fracción mínima que debe cambiar tras un control (0,01 %)
// En Windows o con Chromium sin GPU, dibujar la partida completa puede tardar más de 30 s.
const TOPE_MS = process.platform === 'win32' || process.env.VERCEL ? 60000 : 25000;
const TOPE_JUEGO_MS = 600000; // 10 minutos de tiempo de juego
const MS_ITERACION = 48; // 3 cuadros del reloj falso (requestAnimationFrame cada 16 ms)

function prueba(id, pasa, bloqueante, esperado, medido, detalle) {
  return { id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' };
}

// Una petición es «externa» si no es el propio documento ni un recurso incrustado (data:, blob:, about:).
function esExterna(u, propia) {
  if (/^(data|blob|about|chrome|devtools|chrome-extension):/i.test(u)) return false;
  if (u.split('#')[0] === propia.split('#')[0]) return false;
  try {
    const a = new URL(u), b = new URL(propia);
    if (/^https?:$/.test(b.protocol) && a.origin === b.origin) return false;
  } catch (e) { /* URL rara: se cuenta como externa */ }
  return true;
}

// Toma una muestra de píxeles del lienzo y la guarda dentro de la página con un nombre. Devuelve { total, colores }.
// Si el lienzo no deja leerse (contexto no 2D o lienzo «manchado»), usa una captura real del elemento.
async function muestrear(page, nombre) {
  const enPagina = async ({ nombre, b64 }) => {
    let datos, w, h;
    if (b64) {
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const c = document.createElement('canvas');
      c.width = w = bmp.width; c.height = h = bmp.height;
      const x = c.getContext('2d');
      x.drawImage(bmp, 0, 0);
      datos = x.getImageData(0, 0, w, h).data;
    } else {
      const c = document.getElementById('lienzo');
      if (!c) return { error: 'no existe #lienzo' };
      w = c.width; h = c.height;
      try {
        const x = c.getContext('2d');
        if (!x) return { error: 'el lienzo no usa contexto 2d' };
        datos = x.getImageData(0, 0, w, h).data;
      } catch (e) { return { error: String(e && e.message || e) }; }
    }
    const salto = Math.max(1, Math.round(Math.min(w / 480, h / 270)));
    const m = new Uint32Array(Math.ceil(w / salto) * Math.ceil(h / salto));
    const colores = new Set();
    let k = 0;
    for (let y = 0; y < h; y += salto) {
      for (let x = 0; x < w; x += salto) {
        const i = (y * w + x) * 4;
        const v = ((datos[i] << 24) | (datos[i + 1] << 16) | (datos[i + 2] << 8) | datos[i + 3]) >>> 0;
        m[k++] = v;
        if (colores.size < 64) colores.add(v);
      }
    }
    (window.__muestrasPrueba = window.__muestrasPrueba || {})[nombre] = m;
    return { total: k, colores: colores.size, ancho: w, alto: h };
  };
  let r = await page.evaluate(enPagina, { nombre });
  if (r && r.error) {
    const motivo = r.error;
    const png = await page.locator('#lienzo').screenshot({ timeout: 5000 });
    r = await page.evaluate(enPagina, { nombre, b64: png.toString('base64') });
    r.porCaptura = motivo;
  }
  return r;
}

// Fracción de píxeles muestreados que difieren entre dos muestras guardadas.
async function diferencia(page, a, b) {
  return page.evaluate(([a, b]) => {
    const M = window.__muestrasPrueba || {}, A = M[a], B = M[b];
    if (!A || !B) return { cambiados: 0, total: 0, fraccion: 0 };
    if (A.length !== B.length) return { cambiados: A.length, total: A.length, fraccion: 1 };
    let n = 0;
    for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++;
    return { cambiados: n, total: A.length, fraccion: A.length ? n / A.length : 0 };
  }, [a, b]);
}

// ¿Qué parte del rectángulo cae dentro del lienzo lógico? Acepta x,y como esquina o como centro (la más favorable).
function fraccionDentro(e) {
  const w = Math.max(1, Number(e.w) || 1), h = Math.max(1, Number(e.h) || 1);
  const dentro = (x0, y0) => {
    const ix = Math.max(0, Math.min(x0 + w, ANCHO) - Math.max(x0, 0));
    const iy = Math.max(0, Math.min(y0 + h, ALTO) - Math.max(y0, 0));
    return (ix * iy) / (w * h);
  };
  if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) return 0;
  return Math.max(dentro(e.x, e.y), dentro(e.x - w / 2, e.y - h / 2));
}
function fueraDelLienzo(entidades) {
  return (Array.isArray(entidades) ? entidades : []).filter((e) => e && fraccionDentro(e) < 0.5)
    .map((e) => `${e.id}(x=${Math.round(e.x)}, y=${Math.round(e.y)}, w=${Math.round(e.w)}, h=${Math.round(e.h)})`);
}

function textosDeSpec(spec) {
  const fuera = [];
  const ver = (v, clave) => {
    if (clave === 'sprites' || clave === 'paleta' || clave === 'url' || clave === 'mecanica') return;
    if (typeof v === 'string') { if (v.trim() && !/^#[0-9a-f]{3,8}$/i.test(v.trim())) fuera.push(v.trim()); }
    else if (Array.isArray(v)) v.forEach((x) => ver(x, clave));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) ver(x, k);
  };
  ver(spec, '');
  return [...new Set(fuera)];
}

// Aplana un estado a { ruta: valor } sin los relojes (t, paso), para saber QUÉ campos cambian.
function aplanar(v, ruta, fuera) {
  if (v && typeof v === 'object') {
    const claves = Object.keys(v);
    if (!claves.length) fuera[ruta] = Array.isArray(v) ? '[]' : '{}';
    for (const k of claves) { if (ruta === '' && (k === 't' || k === 'paso')) continue; aplanar(v[k], ruta ? ruta + '.' + k : k, fuera); }
  } else fuera[ruta] = JSON.stringify(v === undefined ? null : v);
  return fuera;
}
function rutasCambiadas(a, b) {
  const A = aplanar(a, '', {}), B = aplanar(b, '', {});
  const fuera = [];
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[k] !== B[k]) fuera.push(k);
  return fuera;
}

// Registra console.error y excepciones de la página (el favicon ausente de un servidor no cuenta como error del juego).
function escucharErrores(page, errores) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const u = (m.location() && m.location().url) || '';
    if (/\/favicon\.ico(\?|$)/.test(u)) return;
    errores.push(u && !m.text().includes(u) ? `${m.text()} (${u})` : m.text());
  });
  page.on('pageerror', (e) => errores.push('Excepción no capturada: ' + ((e && e.message) || e)));
}

async function probar_juego(rutaHtml, opciones) {
  const t0 = Date.now();
  const op = opciones || {};
  const topeMs = Math.min(op.topeMs || TOPE_MS, Math.max(TOPE_MS, 30000));
  const esUrl = /^https?:\/\//i.test(String(rutaHtml));
  const ruta = esUrl ? String(rutaHtml) : path.resolve(String(rutaHtml));
  const url = esUrl ? ruta : pathToFileURL(ruta).href;
  const dirCapturas = path.resolve(op.dirCapturas || path.join(esUrl ? process.cwd() : path.dirname(ruta), 'capturas'));
  const pruebas = [];
  const capturas = [];
  const erroresConsola = [];
  const peticionesExternas = [];
  const textos = [];
  const extra = { fase: null, segundosDeJuego: 0, entradas: 0, iteraciones: 0, peticionesExternas };
  const fin = () => ({
    pasa: !pruebas.some((p) => p.bloqueante && !p.pasa), pruebas, capturas, erroresConsola,
    textoVisible: textos.join('\n').trim(), ms: Date.now() - t0, ...extra
  });

  if (!esUrl && !fs.existsSync(ruta)) {
    pruebas.push(prueba('html_existe', false, true, 'archivo HTML empaquetado', ruta, 'No existe el archivo a probar.'));
    return fin();
  }

  let navegador = op.navegador || null;
  const propio = !navegador;
  let contexto = null, vigia = null, etapa = 'abrir el navegador';
  try {
    fs.mkdirSync(dirCapturas, { recursive: true });
    if (propio) navegador = await abrirNavegador();
    const ventana = op.ventana || { width: 1024, height: 640 };
    contexto = await navegador.newContext({ viewport: ventana, deviceScaleFactor: 1, locale: 'es-PE' });
    // Vigía: si algo se cuelga, se cierra el contexto y las llamadas pendientes fallan en vez de esperar para siempre.
    vigia = setTimeout(() => { contexto.close().catch(() => {}); }, topeMs + 4000);
    const page = await contexto.newPage();
    page.setDefaultTimeout(5000);
    escucharErrores(page, erroresConsola);
    page.on('request', (r) => { if (esExterna(r.url(), url)) peticionesExternas.push(r.url()); });

    etapa = 'instalar el reloj falso';
    const inicioReloj = new Date('2026-12-12T15:00:00Z');
    await page.clock.install({ time: inicioReloj });
    etapa = 'cargar la página';
    await page.goto(url, { waitUntil: 'load', timeout: 10000 });
    await page.clock.pauseAt(new Date(inicioReloj.getTime() + 60000));
    await page.clock.runFor(100);

    etapa = 'leer window.__game';
    const gancho = await page.evaluate(() => {
      const g = window.__game;
      let fase = null, error = null;
      try { fase = g && typeof g.estado === 'function' ? g.estado().fase : null; } catch (e) { error = String(e && e.message || e); }
      return {
        version:g?.version, game: !!g, estado: !!g && typeof g.estado === 'function', sugerencia: !!g && typeof g.sugerencia === 'function',
        boton: !!document.querySelector('#btn-jugar'), lienzo: !!document.querySelector('canvas#lienzo'), fase, error,
        spec: g && g.spec ? JSON.parse(JSON.stringify(g.spec)) : null, texto: document.body ? document.body.innerText : ''
      };
    });
    const faltan = ['game', 'estado', 'sugerencia', 'boton', 'lienzo'].filter((k) => !gancho[k]);
    pruebas.push(prueba('gancho_de_pruebas', faltan.length === 0 && !gancho.error, true, 'window.__game {estado(), sugerencia()}, #btn-jugar y canvas#lienzo',
      faltan.length ? `falta: ${faltan.join(', ')}` : gancho.error || 'presente', faltan.length || gancho.error ? 'El HTML no cumple el contrato mínimo para poder probarse.' : ''));
    textos.push('[Pantalla inicial]', gancho.texto || '');
    const cap = async (nombre) => {
      const destino = path.join(dirCapturas, `${nombre}.png`);
      await page.screenshot({ path: destino, timeout: 8000 });
      capturas.push(destino);
    };
    etapa = 'captura inicial';
    await cap('1-inicio');
    if (faltan.length || gancho.error) return fin();
    pruebas.push(prueba('fase_inicial', gancho.fase === 'inicio', false, "fase 'inicio' antes de pulsar Jugar", gancho.fase, gancho.fase === 'inicio' ? '' : 'El juego no espera al botón Jugar.'));

    let esperaAcelerada = false;
    if (op.trace) {
      const parity = await require('../motor/replay').compareInBrowser(page,gancho.spec,op.trace);
      esperaAcelerada = parity.deterministic && gancho.version === op.trace.engineVersion && !op.msPorIteracion;
      pruebas.push(prueba('replay_equivalente',parity.deterministic,true,'misma lógica Node y Chromium',parity));
    }
    etapa = 'pulsar Jugar';
    try { await page.click('#btn-jugar', { timeout: 3000 }); }
    catch (e) {
      const c = await page.locator('#btn-jugar').boundingBox();
      if (!c) throw new Error('el botón #btn-jugar no es visible');
      await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
    }
    await page.clock.runFor(64);
    const leer = () => page.evaluate(() => {
      const g = window.__game, e = g.estado();
      return { pasos: g.pasos, fase: e.fase, sug: g.sugerencia(), estado: JSON.parse(JSON.stringify(e)) };
    });
    let r = await leer();
    pruebas.push(prueba('jugar_inicia_partida', r.fase === 'jugando', true, "fase 'jugando' tras pulsar #btn-jugar", r.fase, r.fase === 'jugando' ? '' : 'Pulsar Jugar no inicia la partida.'));

    etapa = 'medir el lienzo';
    const caja = await page.locator('#lienzo').boundingBox();
    const cajaOk = !!caja && caja.width >= 200 && caja.height >= 100 && caja.x >= -1 && caja.y >= -1 && caja.x + caja.width <= ventana.width + 1;
    pruebas.push(prueba('lienzo_visible', cajaOk, true, `lienzo visible dentro de la ventana de ${ventana.width}×${ventana.height}`, caja ? `${Math.round(caja.width)}×${Math.round(caja.height)} en (${Math.round(caja.x)}, ${Math.round(caja.y)})` : 'sin caja (oculto)',
      cajaOk ? '' : 'El lienzo no se ve o se sale de la ventana.'));
    if (!caja) return fin();
    const m0 = await muestrear(page, 'm0');
    pruebas.push(prueba('lienzo_no_vacio', m0.colores >= 2, true, 'al menos 2 colores distintos en el lienzo', `${m0.colores}${m0.colores >= 64 ? '+' : ''} colores${m0.porCaptura ? ' (leído por captura: ' + m0.porCaptura + ')' : ''}`,
      m0.colores >= 2 ? '' : 'El lienzo está vacío o de un solo color tras pulsar Jugar.'));

    const fueraInicio = fueraDelLienzo(r.estado && r.estado.entidades);
    const nEntidades = r.estado && Array.isArray(r.estado.entidades) ? r.estado.entidades.length : 0;
    pruebas.push(prueba('entidades_visibles_al_empezar', nEntidades > 0 && fueraInicio.length === 0, true, `todas las entidades dentro de ${ANCHO}×${ALTO}`,
      nEntidades === 0 ? 'el estado no declara entidades' : fueraInicio.length ? fueraInicio.slice(0, 6).join('; ') : `${nEntidades} entidades dentro`,
      fueraInicio.length ? 'Hay elementos del juego fuera de la pantalla al empezar.' : nEntidades === 0 ? 'estado().entidades está vacío: no se puede comprobar que el juego se vea.' : ''));

    // ---------- Bucle de juego ----------
    etapa = 'jugar la partida';
    const control = { tecla: { intentos: 0, estado: false, pixeles: false, fraccion: 0 }, puntero: { intentos: 0, estado: false, pixeles: false, fraccion: 0 } };
    const fueraDurante = new Set();
    const invalidas = [];
    // Línea base: campos del estado que cambian SOLOS (sin entradas). Un control «tiene efecto» si cambia algún campo distinto
    // de esos, o si el estado cambia en el mismo instante de la entrada (sin que pase el tiempo).
    const cambianSolos = new Set();
    let muestrasBase = 0;
    if (r.fase === 'jugando') {
      await page.clock.runFor(MS_ITERACION);
      const r2 = await leer();
      for (const k of rutasCambiadas(r.estado, r2.estado)) cambianSolos.add(k);
      muestrasBase++;
      r = r2;
    }
    const intervalo = op.msPorIteracion || (process.env.VERCEL ? 144 : null);
    let tJuego = 64 + MS_ITERACION, iter = 0, entradas = 0, agotado = false, hayM1 = false, capJugando = false, chunk = intervalo || MS_ITERACION;
    let sinEntrada = false;
    const tBucle = Date.now();
    const presupuesto = Math.max(3000, topeMs - (tBucle - t0) - 2500);
    const aplicar = async (sug) => {
      if (typeof sug.tecla === 'string') { await page.keyboard.press(sug.tecla); return 'tecla'; }
      if (sug.clic && Number.isFinite(sug.clic.x) && Number.isFinite(sug.clic.y)) {
        // Del lienzo lógico 960×540 a coordenadas de página.
        await page.mouse.click(caja.x + (sug.clic.x / ANCHO) * caja.width, caja.y + (sug.clic.y / ALTO) * caja.height);
        return 'puntero';
      }
      throw new Error('sugerencia con formato desconocido: ' + JSON.stringify(sug));
    };
    while (true) {
      if (iter > 0) {
        const previo = r;
        r = await leer();
        if (sinEntrada && previo.estado && r.estado) { for (const k of rutasCambiadas(previo.estado, r.estado)) cambianSolos.add(k); muestrasBase++; }
      }
      sinEntrada = !r.sug;
      if (r.fase === 'ganado' || r.fase === 'perdido') break;
      if (r.estado) for (const f of fueraDelLienzo(r.estado.entidades)) fueraDurante.add(f.split('(')[0]);
      const gastado = Date.now() - tBucle;
      if (gastado > presupuesto || tJuego > TOPE_JUEGO_MS) { agotado = true; break; }
      if (!intervalo) chunk = gastado > presupuesto * 0.75 ? MS_ITERACION * 4 : gastado > presupuesto * 0.5 ? MS_ITERACION * 2 : MS_ITERACION;
      if (r.sug) {
        const tipo = typeof r.sug.tecla === 'string' ? 'tecla' : r.sug.clic ? 'puntero' : null;
        const c = tipo ? control[tipo] : null;
        const medir = c && c.intentos < 3 && !(c.estado && c.pixeles);
        let antes = null;
        if (medir) { antes = r.estado; await muestrear(page, 'c0'); }
        try { await aplicar(r.sug); entradas++; }
        catch (e) { if (invalidas.length < 5) invalidas.push(String((e && e.message) || e).split('\n')[0]); }
        if (medir) {
          c.intentos++;
          const alInstante = (await leer()).estado; // el reloj está en pausa: si cambia, lo cambió la entrada
          await page.clock.runFor(MS_ITERACION); tJuego += MS_ITERACION;
          const despues = (await leer()).estado;
          await muestrear(page, 'c1');
          const d = await diferencia(page, 'c0', 'c1');
          const inmediato = rutasCambiadas(antes, alInstante);
          const nuevos = rutasCambiadas(antes, despues).filter((k) => !cambianSolos.has(k));
          if (inmediato.length || nuevos.length) { c.estado = true; c.campos = (inmediato.length ? inmediato : nuevos).slice(0, 4); }
          if (d.fraccion >= UMBRAL_CONTROL) c.pixeles = true;
          c.fraccion = Math.max(c.fraccion, d.fraccion);
          iter++;
          continue;
        }
      }
      if (esperaAcelerada && !r.sug && Number.isInteger(r.pasos)) {
        // El bucle fijo acumula hasta 250 ms. El reloj avanza una vez y el motor
        // integra todos los pasos. El bot y los controles siguen siendo reales.
        const siguiente = op.trace.events[entradas]?.tick ?? op.trace.finalTick;
        const margenMs = (siguiente - r.pasos - 1) * 1000 / op.trace.tickRate;
        const espera = Math.max(MS_ITERACION, Math.min(192, Math.floor(margenMs / 16) * 16));
        await page.clock.fastForward(espera);
        tJuego += espera;
      } else {
        await page.clock.runFor(chunk);
        tJuego += chunk;
      }
      iter++;
      if (!hayM1 && tJuego >= 1000) { await muestrear(page, 'm1'); hayM1 = true; }
      if (!capJugando && tJuego >= 1500) { await cap('2-jugando'); capJugando = true; textos.push('[Durante la partida]', await page.evaluate(() => document.body.innerText)); }
    }
    if (!hayM1) await muestrear(page, 'm1');
    if (!capJugando) await cap('2-jugando');
    etapa = 'pantalla final';
    // La pantalla final puede tardar un poco en aparecer (transición del núcleo): se espera hasta 3 s de reloj falso.
    const hayReintentar = () => page.evaluate(() => { const b = document.querySelector('#btn-reintentar'); if (!b) return false; const c = b.getBoundingClientRect(); return c.width > 0 && c.height > 0; });
    // En la pantalla final sólo queda el temporizador de presentación.
    for (let i = 0; i < 12; i++) {
      if (esperaAcelerada) await page.clock.fastForward(250);
      else await page.clock.runFor(250);
      if (!['ganado','perdido'].includes(r.fase) || await hayReintentar()) break;
    }
    const final = await leer();
    await muestrear(page, 'm2');
    await cap('3-final');
    const textoFinal = { texto: await page.evaluate(() => document.body.innerText), reintentar: await hayReintentar() };
    textos.push('[Pantalla final]', textoFinal.texto || '');
    const deSpec = textosDeSpec(gancho.spec);
    if (deSpec.length) textos.push('[Textos de la spec]', ...deSpec);
    Object.assign(extra, { fase: final.fase, segundosDeJuego: Math.round(tJuego / 100) / 10, entradas, iteraciones: iter, msBucle: Date.now() - tBucle });

    pruebas.push(prueba('llega_a_ganado', final.fase === 'ganado', true, "el bot llega a 'ganado' con teclado y ratón reales",
      { fase: final.fase, segundosDeJuego: extra.segundosDeJuego, entradas, msDePared: extra.msBucle },
      final.fase === 'ganado' ? '' : agotado ? 'Se agotó el tiempo de la prueba sin ganar la partida.' : final.fase === 'perdido' ? 'El bot perdió la partida en el navegador.' : 'La partida no terminó.'));

    const usados = Object.entries(control).filter(([, c]) => c.intentos > 0);
    const medido = Object.fromEntries(usados.map(([k, c]) => [k, { cambiaEstado: c.estado, cambiaPixeles: c.pixeles, pixelesCambiados: Math.round(c.fraccion * 100000) / 1000 + ' %', intentos: c.intentos, campos: c.campos || [] }]));
    pruebas.push(prueba('control_cambia_estado', usados.length > 0 && usados.every(([, c]) => c.estado), true, 'cada control usado (teclado, puntero) cambia estado()',
      usados.length ? medido : 'el bot no sugirió ningún control', usados.length === 0 ? 'No se pudo probar ningún control: sugerencia() siempre devolvió null.' : usados.every(([, c]) => c.estado) ? '' : 'Un control real (tecla o clic) no cambia el estado del juego.'));
    pruebas.push(prueba('control_cambia_pixeles', usados.length > 0 && usados.every(([, c]) => c.pixeles), true, `cada control usado cambia ≥ ${UMBRAL_CONTROL * 100} % de los píxeles del lienzo`,
      usados.length ? medido : 'el bot no sugirió ningún control', usados.length === 0 ? 'No se pudo probar ningún control.' : usados.every(([, c]) => c.pixeles) ? '' : 'Tras un control real no cambia nada en pantalla.'));
    if (invalidas.length) pruebas.push(prueba('sugerencias_ejecutables', false, false, 'toda sugerencia se puede ejecutar con teclado o ratón', invalidas.join('; '), 'Hubo sugerencias del bot que no se pudieron ejecutar.'));

    const d01 = await diferencia(page, 'm0', 'm1'), d12 = await diferencia(page, 'm1', 'm2');
    const mayor = Math.max(d01.fraccion, d12.fraccion);
    pruebas.push(prueba('diferencia_entre_cuadros', mayor >= UMBRAL_MOVIMIENTO, true, `≥ ${UMBRAL_MOVIMIENTO * 100} % de píxeles distintos entre cuadros de la partida`,
      `${Math.round(mayor * 100000) / 1000} % (inicio→1 s: ${d01.cambiados}/${d01.total}; 1 s→final: ${d12.cambiados}/${d12.total})`, mayor >= UMBRAL_MOVIMIENTO ? '' : 'La imagen casi no cambia durante la partida: el juego parece congelado.'));

    for (const f of fueraDelLienzo(final.estado && final.estado.entidades)) fueraDurante.add(f.split('(')[0]);
    pruebas.push(prueba('entidades_dentro_durante_partida', fueraDurante.size === 0, false, `entidades dentro de ${ANCHO}×${ALTO} en todas las muestras`, fueraDurante.size ? [...fueraDurante].slice(0, 8).join(', ') : 'todas dentro',
      fueraDurante.size ? 'Durante la partida hubo entidades con más de la mitad fuera de la pantalla.' : ''));
    if (final.fase === 'ganado' || final.fase === 'perdido') pruebas.push(prueba('boton_reintentar', textoFinal.reintentar, false, '#btn-reintentar visible al terminar', textoFinal.reintentar ? 'visible' : 'no visible', textoFinal.reintentar ? '' : 'Al terminar no aparece el botón para volver a jugar.'));
  } catch (e) {
    pruebas.push(prueba('prueba_completada', false, true, 'la prueba en el navegador termina sin fallos', `${etapa}: ${String((e && e.message) || e).split('\n')[0]}`, `La prueba se interrumpió al ${etapa}.`));
  } finally {
    if (vigia) clearTimeout(vigia);
    if (contexto) await contexto.close().catch(() => {});
    if (propio && navegador) await navegador.close().catch(() => {});
  }
  pruebas.push(prueba('sin_errores_de_consola', erroresConsola.length === 0, true, '0 errores', erroresConsola.length ? `${erroresConsola.length}: ${erroresConsola.slice(0, 3).join(' | ').slice(0, 400)}` : 0, erroresConsola.length ? 'Hubo errores de consola o excepciones durante la partida.' : ''));
  pruebas.push(prueba('cero_peticiones_externas', peticionesExternas.length === 0, true, '0 peticiones fuera del propio archivo', peticionesExternas.length ? `${peticionesExternas.length}: ${peticionesExternas.slice(0, 3).join(' | ').slice(0, 400)}` : 0, peticionesExternas.length ? 'El juego pide recursos externos; debe funcionar sin red.' : ''));
  return fin();
}

module.exports = { probar_juego, muestrear, diferencia, esExterna, escucharErrores };

if (require.main === module) {
  const ruta = process.argv[2];
  if (!ruta) { console.error('Uso: node src/herramientas/probar_juego.js <juego.html> [dirCapturas]'); process.exit(2); }
  probar_juego(ruta, { dirCapturas: process.argv[3] }).then((r) => {
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.pasa ? 0 : 1);
  });
}
