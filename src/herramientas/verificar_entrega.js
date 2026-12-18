// verificar_entrega({rutaHtml, url}) → Promise<{ pasa, pruebas }>
// Simula «abrirlo por primera vez en otro dispositivo»: contexto de navegador nuevo y limpio.
//  (1) el archivo file:// con la red cortada (setOffline(true)): cero peticiones externas, cero errores, lienzo no vacío tras Jugar;
//  (2) si se pasa `url`, lo mismo contra la URL publicada (ya con red).
// CLI: node src/herramientas/verificar_entrega.js salidas/x.html [https://…/juegos/id/]
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { abrirNavegador } = require('./abrir_navegador');
const { muestrear, esExterna, escucharErrores } = require('./probar_juego');

function prueba(id, pasa, bloqueante, esperado, medido, detalle) {
  return { id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' };
}

async function revisar(navegador, destino, { sinRed, prefijo, nombre, contenidoLocal }) {
  const pruebas = [];
  const errores = [], externas = [];
  let contexto = null, etapa = 'abrir el contexto';
  try {
    contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: 'es-PE' });
    if (sinRed) await contexto.setOffline(true);
    const page = await contexto.newPage();
    page.setDefaultTimeout(6000);
    escucharErrores(page, errores);
    page.on('request', (r) => { if (esExterna(r.url(), destino)) externas.push(r.url()); });
    etapa = 'cargar';
    let estado = null, cargaOk = false, detalleCarga = '';
    try {
      const resp = await page.goto(destino, { waitUntil: 'load', timeout: sinRed ? 10000 : 20000 });
      estado = resp ? resp.status() : null;
      cargaOk = sinRed ? true : estado === 200;
      detalleCarga = sinRed ? 'cargado' : `HTTP ${estado}`;
      if (cargaOk && contenidoLocal && resp) {
        const remoto = await resp.body().catch(() => null);
        const igual = !!remoto && remoto.equals(contenidoLocal);
        pruebas.push(prueba(`${prefijo}_mismo_contenido`, igual, true, 'bytes idénticos',
          igual ? 'idénticos' : 'diferentes o ilegibles', igual ? '' : 'El enlace no sirve el archivo generado.'));
      }
    } catch (e) { detalleCarga = String((e && e.message) || e).split('\n')[0]; }
    pruebas.unshift(prueba(`${prefijo}_carga`, cargaOk, true, sinRed ? `${nombre} abre con la red cortada` : `${nombre} responde HTTP 200`, detalleCarga, cargaOk ? '' : `No se pudo abrir ${nombre}.`));
    if (cargaOk) {
      etapa = 'pulsar Jugar';
      let fase = null, detalle = '';
      try {
        await page.click('#btn-jugar', { timeout: 5000 });
        await page.waitForFunction(() => window.__game && window.__game.estado().fase === 'jugando', null, { timeout: 5000 });
        await page.waitForTimeout(400);
        fase = await page.evaluate(() => window.__game.estado().fase);
      } catch (e) {
        detalle = String((e && e.message) || e).split('\n')[0];
        fase = await page.evaluate(() => { try { return window.__game.estado().fase; } catch (x) { return null; } }).catch(() => null);
      }
      const jugando = fase === 'jugando' || fase === 'ganado' || fase === 'perdido';
      pruebas.push(prueba(`${prefijo}_jugar_funciona`, jugando, true, "tras pulsar #btn-jugar la partida empieza", fase || detalle || 'sin fase', jugando ? '' : `El botón Jugar no inicia la partida en ${nombre}. ${detalle}`));
      etapa = 'leer el lienzo';
      let m = null;
      try { m = await muestrear(page, 'entrega'); } catch (e) { m = { colores: 0, error: String((e && e.message) || e).split('\n')[0] }; }
      pruebas.push(prueba(`${prefijo}_lienzo_no_vacio`, m.colores >= 2, true, 'al menos 2 colores distintos en el lienzo', m.error ? m.error : `${m.colores}${m.colores >= 64 ? '+' : ''} colores`, m.colores >= 2 ? '' : `El lienzo queda vacío en ${nombre}.`));
    }
  } catch (e) {
    pruebas.push(prueba(`${prefijo}_revision_completada`, false, true, 'la revisión termina sin fallos', `${etapa}: ${String((e && e.message) || e).split('\n')[0]}`, `La revisión de ${nombre} se interrumpió.`));
  } finally {
    if (contexto) await contexto.close().catch(() => {});
  }
  pruebas.push(prueba(`${prefijo}_cero_peticiones_externas`, externas.length === 0, true, '0 peticiones a otros orígenes', externas.length ? `${externas.length}: ${externas.slice(0, 3).join(' | ').slice(0, 400)}` : 0, externas.length ? `${nombre} pide recursos externos.` : ''));
  pruebas.push(prueba(`${prefijo}_cero_errores`, errores.length === 0, true, '0 errores de consola', errores.length ? `${errores.length}: ${errores.slice(0, 3).join(' | ').slice(0, 400)}` : 0, errores.length ? `Hubo errores al abrir ${nombre}.` : ''));
  return pruebas;
}

async function verificar_entrega(args) {
  const t0 = Date.now();
  const { rutaHtml, url } = args || {};
  const pruebas = [];
  const aprobado = prefijo => {
    const ids = ['carga','jugar_funciona','lienzo_no_vacio','cero_peticiones_externas','cero_errores'];
    if (prefijo === 'url') ids.push('mismo_contenido');
    return ids.every(id => pruebas.some(p => p.id === prefijo + '_' + id && p.pasa)) &&
      !pruebas.some(p => p.id.startsWith(prefijo + '_') && p.bloqueante && !p.pasa);
  };
  const fin = () => {
    const archivo = aprobado('archivo');
    const publicacion = url ? aprobado('url') : null;
    return { pasa: archivo && publicacion !== false && !pruebas.some(p => p.bloqueante && !p.pasa),
      archivo, publicacion, pruebas, ms: Date.now() - t0 };
  };
  const ruta = rutaHtml ? path.resolve(String(rutaHtml)) : null;
  if (!ruta || !fs.existsSync(ruta)) {
    pruebas.push(prueba('archivo_existe', false, true, 'archivo HTML del juego', ruta || 'sin rutaHtml', 'No existe el archivo a verificar.'));
    if (!url) return fin();
  }
  let navegador = (args && args.navegador) || null;
  const propio = !navegador;
  try {
    if (propio) navegador = await abrirNavegador();
    let contenidoLocal = null;
    if (ruta && fs.existsSync(ruta)) {
      contenidoLocal = fs.readFileSync(ruta);
      const bytes = Buffer.byteLength(contenidoLocal);
      pruebas.push(prueba('archivo_tamano', bytes < 5 * 1024 * 1024, false, '< 5 MB para que se descargue rápido', `${Math.round(bytes / 1024)} KB`, bytes < 5 * 1024 * 1024 ? '' : 'El archivo es pesado para datos móviles.'));
      pruebas.push(...await revisar(navegador, pathToFileURL(ruta).href, { sinRed: true, prefijo: 'archivo', nombre: 'el archivo descargado' }));
    }
    if (url) pruebas.push(...await revisar(navegador, String(url), { sinRed: false, prefijo: 'url', nombre: 'la URL publicada', contenidoLocal }));
  } catch (e) {
    pruebas.push(prueba('verificacion_completada', false, true, 'la verificación termina sin fallos', String((e && e.message) || e).split('\n')[0], 'No se pudo abrir el navegador para verificar la entrega.'));
  } finally {
    if (propio && navegador) await navegador.close().catch(() => {});
  }
  return fin();
}

module.exports = { verificar_entrega };

if (require.main === module) {
  const [rutaHtml, url] = process.argv.slice(2);
  if (!rutaHtml) { console.error('Uso: node src/herramientas/verificar_entrega.js <juego.html> [url]'); process.exit(2); }
  verificar_entrega({ rutaHtml, url }).then((r) => {
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.pasa ? 0 : 1);
  });
}
