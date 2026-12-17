// Ejecuta la cadena completa sobre cada specs/ejemplo-*.json: validar → simular → empaquetar → probar → verificar.
// Uso: node pruebas/todo.js [specs/otra.json …]   Imprime un resumen JSON y sale con código 1 si algo bloqueante falla.
'use strict';
const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const { validar_spec } = require('../src/herramientas/validar_spec');
const { simular_partida } = require('../src/herramientas/simular_partida');
const { abrirNavegador } = require('../src/herramientas/abrir_navegador');

const fallidas = (r) => (r.pruebas || []).filter((p) => !p.pasa).map((p) => ({ id: p.id, bloqueante: p.bloqueante, esperado: p.esperado, medido: p.medido, detalle: p.detalle }));
const resumen = (r, extra) => Object.assign({ pasa: !!r.pasa, pruebas: (r.pruebas || []).length, fallidas: fallidas(r) }, extra || {});

(async () => {
  const dirSpecs = path.join(RAIZ, 'specs');
  let rutas = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
  if (!rutas.length && fs.existsSync(dirSpecs)) rutas = fs.readdirSync(dirSpecs).filter((f) => /^ejemplo-.*\.json$/.test(f)).sort().map((f) => path.join(dirSpecs, f));
  const informe = { specs: rutas.length, pasa: true, juegos: [] };
  if (!rutas.length) { informe.pasa = false; informe.nota = 'No hay specs/ejemplo-*.json todavía.'; }

  let empaquetar = null, notaEmpaquetar = '';
  try { empaquetar = require('../src/herramientas/empaquetar.js').empaquetar; if (typeof empaquetar !== 'function') { empaquetar = null; notaEmpaquetar = 'empaquetar.js no exporta { empaquetar }'; } }
  catch (e) { notaEmpaquetar = `src/herramientas/empaquetar.js no disponible: ${e.message.split('\n')[0]}`; }

  let navegador = null;
  for (const ruta of rutas) {
    const nombre = path.basename(ruta, '.json');
    const j = { spec: path.relative(RAIZ, ruta), pasa: false };
    informe.juegos.push(j);
    try {
      const spec = JSON.parse(fs.readFileSync(ruta, 'utf8'));
      j.mecanica = spec.mecanica;
      const v = validar_spec(spec);
      j.validar = resumen(v);
      const s = simular_partida(spec);
      j.simular = resumen(s, { ms: s.ms, pasos: s.pasos, entradas: s.entradas, fase: s.estadoFinal && s.estadoFinal.fase, mediciones: s.mediciones });
      if (!empaquetar) { j.empaquetar = { pasa: false, nota: notaEmpaquetar }; continue; }
      const dir = path.join(RAIZ, 'salidas', 'pruebas', nombre);
      fs.mkdirSync(dir, { recursive: true });
      const html = path.join(dir, `${nombre}.html`);
      const t0 = Date.now();
      const e = await empaquetar(spec, html);
      j.empaquetar = { pasa: !!e && fs.existsSync(html), ruta: path.relative(RAIZ, html), bytes: e && e.bytes, ms: Date.now() - t0 };
      if (!j.empaquetar.pasa) continue;
      if (!navegador) navegador = await abrirNavegador();
      const { probar_juego } = require('../src/herramientas/probar_juego');
      const { verificar_entrega } = require('../src/herramientas/verificar_entrega');
      const p = await probar_juego(html, { dirCapturas: path.join(dir, 'capturas'), navegador });
      j.probar = resumen(p, { ms: p.ms, msBucle: p.msBucle, fase: p.fase, segundosDeJuego: p.segundosDeJuego, entradas: p.entradas, capturas: p.capturas.map((c) => path.relative(RAIZ, c)), erroresConsola: p.erroresConsola.slice(0, 5), caracteresDeTexto: p.textoVisible.length });
      const ve = await verificar_entrega({ rutaHtml: html, navegador });
      j.verificar = resumen(ve, { ms: ve.ms });
      j.pasa = v.pasa && s.pasa && p.pasa && ve.pasa;
    } catch (e) {
      j.error = String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ');
    }
  }
  if (navegador) await navegador.close().catch(() => {});
  if (informe.juegos.some((j) => !j.pasa)) informe.pasa = false;
  console.log(JSON.stringify(informe, null, 2));
  process.exit(informe.pasa ? 0 : 1);
})().catch((e) => { console.log(JSON.stringify({ pasa: false, error: String((e && e.stack) || e) })); process.exit(1); });
