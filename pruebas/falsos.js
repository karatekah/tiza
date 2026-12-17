// Prueba las herramientas contra la mecánica falsa y el HTML falso (sin depender de los demás módulos).
// Incluye casos negativos: cada herramienta debe DETECTAR el fallo provocado.
// Uso: node pruebas/falsos.js   (sale con código 1 si alguna comprobación falla)
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('./falsos/mecanica_falsa.js');
const { empaquetar_falso } = require('./falsos/empaquetar_falso.js');
const { validar_spec, analizarXml } = require('../src/herramientas/validar_spec');
const { simular_partida } = require('../src/herramientas/simular_partida');

const mecanicas = { [M.nombre]: M };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'falsos', 'spec_falsa.json'), 'utf8'));
const con = (cambios) => Object.assign(JSON.parse(JSON.stringify(base)), cambios);
const dir = path.join(__dirname, '..', 'salidas', 'pruebas-falsos');
const resultados = [];
function comprobar(nombre, ok, dato) {
  resultados.push({ nombre, ok: !!ok, dato });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${dato !== undefined ? ' → ' + (typeof dato === 'string' ? dato : JSON.stringify(dato)) : ''}`);
}
const falla = (r, id) => r.pruebas.some((p) => p.id === id && !p.pasa);
const fallidas = (r) => r.pruebas.filter((p) => !p.pasa).map((p) => p.id);

(async () => {
  // ---------- validar_spec ----------
  let r = validar_spec(base, { mecanicas });
  comprobar('validar: spec buena pasa', r.pasa && fallidas(r).length === 0, fallidas(r));
  r = validar_spec(con({ mecanica: 'no_existe' }), { mecanicas });
  comprobar('validar: mecánica inexistente', !r.pasa && falla(r, 'mecanica_existe'));
  r = validar_spec(con({ titulo: '  ' }), { mecanicas });
  comprobar('validar: título vacío', !r.pasa && falla(r, 'texto_titulo'));
  const mala = con({}); mala.arte.paleta.fondo = 'azul';
  r = validar_spec(mala, { mecanicas });
  comprobar('validar: color no hex', !r.pasa && falla(r, 'color_fondo'));
  r = validar_spec(con({ metas: 99 }), { mecanicas });
  comprobar('validar: fuera de rango (esquema + M.validar)', !r.pasa && falla(r, 'esquema_mecanica') && falla(r, 'falsa_metas_en_rango'));
  const sprite = (svg) => { const s = con({}); s.arte.sprites = { x: svg }; return validar_spec(s, { mecanicas }); };
  r = sprite('<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>');
  comprobar('validar: sprite con <script>', !r.pasa && falla(r, 'sprite_x_sin_script'));
  r = sprite('<svg viewBox="0 0 10 10"><rect onclick="x()" width="5" height="5"/></svg>');
  comprobar('validar: sprite con onclick', !r.pasa && falla(r, 'sprite_x_sin_script'));
  r = sprite('<svg viewBox="0 0 10 10"><image href="https://example.org/a.png" width="5" height="5"/></svg>');
  comprobar('validar: sprite con href externo', !r.pasa && falla(r, 'sprite_x_sin_externos'));
  r = sprite('<svg viewBox="0 0 10 10"><use href="#a"/><g id="a"><circle cx="5" cy="5" r="3"/></g></svg>');
  comprobar('validar: href interno (#a) se admite', r.pasa && fallidas(r).length === 0, fallidas(r));
  r = sprite('<svg viewBox="0 0 10 10"><g><rect width="5" height="5"></svg>');
  comprobar('validar: sprite mal formado (aviso, no bloquea)', r.pasa && falla(r, 'sprite_x_xml'));
  r = sprite('<svg><rect width="5" height="5"/></svg>');
  comprobar('validar: sprite sin viewBox (aviso)', falla(r, 'sprite_x_viewbox'));
  r = sprite('<svg viewBox="0 0 10 10"><rect x="8" y="8" width="50" height="5"/></svg>');
  comprobar('validar: sprite que se sale del viewBox (aviso)', falla(r, 'sprite_x_cabe_en_viewbox'));
  r = sprite('<svg viewBox="0 0 10 10">' + '<rect width="1" height="1"/>'.repeat(1000) + '</svg>');
  comprobar('validar: sprite demasiado grande', !r.pasa && falla(r, 'sprite_x_tamano'));
  comprobar('xml: atributo con «>» y comentario', analizarXml('<a b="x>y"><!-- c --><d/></a>').ok);
  comprobar('xml: cierre cruzado se rechaza', !analizarXml('<a><b></a></b>').ok);
  comprobar('xml: DOCTYPE se rechaza', !analizarXml('<!DOCTYPE svg><svg/>').ok);
  r = validar_spec(con({ fuentes: [] }), { mecanicas });
  comprobar('validar: sin fuentes', !r.pasa && falla(r, 'fuentes_presentes'));
  r = validar_spec(null, { mecanicas });
  comprobar('validar: spec nula no revienta', !r.pasa);

  // ---------- simular_partida ----------
  r = simular_partida(base, { mecanicas });
  comprobar('simular: spec buena gana', r.pasa && r.estadoFinal.fase === 'ganado' && r.mediciones.pulsaciones === 5 && r.mediciones.usaPlanck === true, { ms: r.ms, pasos: r.pasos, entradas: r.entradas, fallidas: fallidas(r) });
  const msSim = r.ms;
  r = simular_partida(con({ imposible: true }), { mecanicas, topePasos: 3600 });
  comprobar('simular: imposible → ganable falla', !r.pasa && falla(r, 'ganable'), fallidas(r));
  r = simular_partida(con({ ganaSolo: true, metas: 20, enfriamiento: 100 }), { mecanicas });
  comprobar('simular: se gana solo → no_gana_sin_jugar falla', !r.pasa && falla(r, 'no_gana_sin_jugar'), fallidas(r));
  r = simular_partida(con({ revienta: true }), { mecanicas });
  comprobar('simular: excepción de la mecánica → prueba bloqueante, sin reventar', !r.pasa && falla(r, 'sin_excepciones'), fallidas(r));
  r = simular_partida(con({ mecanica: 'no_existe' }), { mecanicas });
  comprobar('simular: mecánica inexistente', !r.pasa && falla(r, 'mecanica_existe'));

  if (process.argv.includes('--sin-navegador')) return terminar(msSim, null);

  // ---------- probar_juego ----------
  const { probar_juego } = require('../src/herramientas/probar_juego');
  const { verificar_entrega } = require('../src/herramientas/verificar_entrega');
  const { publicar } = require('../src/herramientas/publicar');
  const bueno = empaquetar_falso(base, path.join(dir, 'bueno.html')).ruta;
  r = await probar_juego(bueno, { dirCapturas: path.join(dir, 'capturas-bueno') });
  const msNav = r.ms;
  comprobar('probar: HTML bueno pasa', r.pasa && fallidas(r).length === 0, { ms: r.ms, msBucle: r.msBucle, segundosDeJuego: r.segundosDeJuego, entradas: r.entradas, fallidas: fallidas(r) });
  comprobar('probar: 3 capturas PNG', r.capturas.length === 3 && r.capturas.every((c) => fs.existsSync(c) && fs.statSync(c).size > 1000), r.capturas.map((c) => path.basename(c)));
  comprobar('probar: textoVisible trae pantalla y spec', /Jugar/.test(r.textoVisible) && /Lo lograste/.test(r.textoVisible) && /Comprobar que las herramientas/.test(r.textoVisible));
  comprobar('probar: teclado y puntero probados', (() => { const p = r.pruebas.find((x) => x.id === 'control_cambia_estado'); return p && p.medido.tecla && p.medido.puntero; })(), r.pruebas.find((x) => x.id === 'control_cambia_estado').medido);

  const casos = [
    ['peticionExterna', {}, ['cero_peticiones_externas']],
    ['errorConsola', {}, ['sin_errores_de_consola']],
    ['lienzoVacio', {}, ['lienzo_no_vacio', 'control_cambia_pixeles', 'diferencia_entre_cuadros']],
    ['sinControl', {}, ['control_cambia_estado', 'llega_a_ganado']]
  ];
  for (const [opcion, , esperadas] of casos) {
    const ruta = empaquetar_falso(base, path.join(dir, `${opcion}.html`), { [opcion]: true }).ruta;
    r = await probar_juego(ruta, { dirCapturas: path.join(dir, `capturas-${opcion}`), topeMs: opcion === 'sinControl' ? 8000 : undefined });
    comprobar(`probar: detecta ${opcion}`, !r.pasa && esperadas.every((id) => falla(r, id)), { ms: r.ms, fallidas: fallidas(r) });
  }
  r = await probar_juego(path.join(dir, 'no-existe.html'), {});
  comprobar('probar: archivo inexistente no revienta', !r.pasa && falla(r, 'html_existe'));
  const roto = path.join(dir, 'roto.html');
  fs.writeFileSync(roto, '<!doctype html><html><body><p>sin juego</p></body></html>');
  r = await probar_juego(roto, { dirCapturas: path.join(dir, 'capturas-roto') });
  comprobar('probar: HTML sin contrato', !r.pasa && falla(r, 'gancho_de_pruebas'), { ms: r.ms });

  // ---------- verificar_entrega ----------
  r = await verificar_entrega({ rutaHtml: bueno });
  comprobar('verificar: archivo bueno sin red', r.pasa && fallidas(r).length === 0, { ms: r.ms, fallidas: fallidas(r) });
  r = await verificar_entrega({ rutaHtml: path.join(dir, 'peticionExterna.html') });
  comprobar('verificar: detecta petición externa', !r.pasa && falla(r, 'archivo_cero_peticiones_externas'), fallidas(r));
  r = await verificar_entrega({ rutaHtml: path.join(dir, 'lienzoVacio.html') });
  comprobar('verificar: detecta lienzo vacío', !r.pasa && falla(r, 'archivo_lienzo_no_vacio'), fallidas(r));

  // ---------- publicar (modo local) + verificar con URL ----------
  const entorno = {};
  for (const k of ['FIREBASE_PROJECT', 'BASE_URL']) { entorno[k] = process.env[k]; delete process.env[k]; }
  const http = require('http');
  const raizPublica = path.join(__dirname, '..', 'public');
  const servidor = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(raizPublica, p);
    if (!f.startsWith(raizPublica) || !fs.existsSync(f)) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(f));
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  process.env.BASE_URL = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const [p1, p2] = await Promise.all([
      publicar({ id: 'prueba-falsa', rutaHtml: bueno, slug: 'Caída de Ñandú Básico' }),
      publicar({ id: 'prueba-falsa-2', rutaHtml: bueno })
    ]);
    comprobar('publicar: modo local y URL', p1.modo === 'local' && p1.url === `${process.env.BASE_URL}/juegos/prueba-falsa/`, { url: p1.url, url_descarga: p1.url_descarga, ms: p1.ms });
    comprobar('publicar: slug sin espacios ni tildes', /\/juego-caida-de-nandu-basico\.html/.test(p1.url_descarga), p1.url_descarga);
    comprobar('publicar: copia index.html y juego-<slug>.html', fs.existsSync(path.join(raizPublica, 'juegos', 'prueba-falsa', 'index.html')) && fs.existsSync(path.join(raizPublica, 'juegos', 'prueba-falsa', 'juego-caida-de-nandu-basico.html')));
    comprobar('publicar: QR como data URL', /^data:image\/png;base64,/.test(p1.qr_data_url) && p1.qr_data_url.length > 500, `${p1.qr_data_url.length} caracteres`);
    comprobar('publicar: segunda publicación en cola', p2.modo === 'local' && /prueba-falsa-2/.test(p2.url), p2.url_descarga);
    r = await verificar_entrega({ rutaHtml: bueno, url: p1.url });
    comprobar('verificar: archivo + URL publicada', r.pasa && r.pruebas.some((p) => p.id === 'url_carga' && p.pasa), { ms: r.ms, fallidas: fallidas(r) });
    r = await verificar_entrega({ rutaHtml: bueno, url: `${process.env.BASE_URL}/juegos/no-existe/` });
    comprobar('verificar: URL 404 se detecta', !r.pasa && falla(r, 'url_carga'), fallidas(r));
  } finally {
    servidor.close();
    for (const k of Object.keys(entorno)) { if (entorno[k] === undefined) delete process.env[k]; else process.env[k] = entorno[k]; }
    for (const id of ['prueba-falsa', 'prueba-falsa-2']) fs.rmSync(path.join(raizPublica, 'juegos', id), { recursive: true, force: true });
  }
  terminar(msSim, msNav);
})().catch((e) => { console.error('Las pruebas reventaron:', e); process.exit(1); });

function terminar(msSim, msNav) {
  const malas = resultados.filter((x) => !x.ok);
  console.log(JSON.stringify({ total: resultados.length, pasan: resultados.length - malas.length, fallan: malas.map((x) => x.nombre), msSimulacion: msSim, msNavegador: msNav }, null, 2));
  process.exit(malas.length ? 1 : 0);
}
