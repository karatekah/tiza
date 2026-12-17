// node pruebas/portada.js — Ejercita la interfaz con respuestas locales de ambos modos.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { abrirNavegador } = require('../src/herramientas/abrir_navegador');
const { gradoDelPedido } = require('../src/agentes/proveedor');

async function probar(navegador, demo) {
  const pagina = await navegador.newPage({ reducedMotion: 'reduce' });
  const enviados = [], errores = [];
  let consultas = 0;
  const origen = 'https://tiza.test';
  const resultado = {
    titulo: 'El viaje del frijol', estado: 'listo', mecanica: 'cuida_y_ordena',
    url_jugar: origen + '/juegos/frijol', url_descarga: origen + '/descargas/frijol.html'
  };
  const evento = { etapa: 'planificar', texto_docente: 'Preparando el reto' };
  pagina.setDefaultTimeout(8000);
  pagina.on('pageerror', e => errores.push(e.message));
  await pagina.route('**/*', ruta => {
    const req = ruta.request();
    const url = new URL(req.url());
    if (url.origin !== origen) return ruta.abort();
    const recurso = url.pathname;
    if (recurso === '/api/estado') return ruta.fulfill({ json: { demo, simulado: true } });
    if (recurso === '/api/pedidos' && req.method() === 'POST') {
      const { pedido } = req.postDataJSON();
      enviados.push(pedido);
      if (demo && !pedido.includes('frijol')) return ruta.fulfill({ status: 422, json: { error: 'Elige otro tema.' } });
      if (!demo) return ruta.fulfill({ json: { id: 'aula' } });
      return ruta.fulfill({
        contentType: 'application/x-ndjson', headers: { 'X-Pedido': 'aula' },
        body: JSON.stringify({ evento }) + '\n' + JSON.stringify({ resultado }) + '\n'
      });
    }
    const datos = { id: 'aula', pedido: enviados.at(-1), eventos: [evento], estado: 'listo', resultado };
    if (recurso === '/api/pedidos') return ruta.fulfill({ json: enviados.length ? [datos] : [] });
    if (recurso === '/api/pedidos/aula') {
      assert.equal(demo, false);
      if (!consultas++) { datos.estado = 'en_curso'; delete datos.resultado; }
      return ruta.fulfill({ json: datos });
    }
    if (recurso === '/' || /^\/[\w-]+\.(js|css|webp|svg)$/.test(recurso)) {
      return ruta.fulfill({ path: path.join(__dirname, '../src/web', recurso === '/' ? 'index.html' : recurso) });
    }
    return ruta.fulfill({ status: 404 });
  });

  await pagina.goto(origen);
  await pagina.waitForSelector('#estado-servidor.simulado', { state: 'attached' });
  for (const [width, height] of [[320, 650], [390, 844], [768, 1024], [1440, 900]]) {
    await pagina.setViewportSize({ width, height });
    assert.ok(await pagina.evaluate(() => {
      const boton = document.querySelector('#btn-enviar').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && boton.bottom <= innerHeight &&
        [...document.querySelectorAll('#inicio img')].every(img => img.naturalWidth);
    }), 'Portada a ' + width + ' px');
  }

  const campo = pagina.locator('#pedido');
  await pagina.click('.ayuda');
  assert.equal(await pagina.locator('#otros-ejemplos').isVisible(), !demo);
  await pagina.keyboard.press('Escape');
  assert.equal(await pagina.evaluate(() => document.activeElement.className), 'ayuda');
  await pagina.click('#btn-enviar');
  assert.equal(await campo.getAttribute('aria-invalid'), 'true');
  await campo.fill('x'.repeat(600));
  await campo.press('Enter');
  assert.equal(enviados.length, 0);
  if (demo) {
    await campo.fill('El ciclo del agua');
    await campo.press('Enter');
    await pagina.getByText('Elige otro tema.').waitFor();
  }
  await pagina.click('[data-ejemplo="gravedad"]');
  assert.equal(await pagina.inputValue('#grado'), '4');
  await pagina.click('#frijol');
  assert.equal(await pagina.inputValue('#grado'), '3');
  await campo.fill('El ciclo del frijol para cuarto de primaria');
  assert.equal(await pagina.inputValue('#grado'), '4');
  await pagina.selectOption('#grado', '5');
  assert.equal(await campo.inputValue(), 'El ciclo del frijol para 5.º de primaria');
  await campo.press('Shift+Enter');
  assert.ok((await campo.inputValue()).includes('\n'));
  await campo.press('Enter');
  await pagina.waitForSelector('#resultado');
  assert.equal(gradoDelPedido(enviados.at(-1)), '5.º de primaria');
  assert.equal(enviados.length, demo ? 2 : 1);
  assert.equal(await pagina.locator('#btn-jugar-resultado').getAttribute('href'), resultado.url_jugar);
  assert.equal(await pagina.locator('#btn-descargar-resultado').getAttribute('href'), resultado.url_descarga);
  await pagina.click('#btn-nuevo');
  assert.equal(new URL(pagina.url()).hash, '');
  await pagina.click('.biblioteca');
  await pagina.click('.item-historial');
  await pagina.waitForSelector('#resultado');
  assert.equal(await pagina.locator('dialog[open]').count(), 0);
  assert.equal(new URL(pagina.url()).hash, '#pedido=aula');
  await pagina.reload();
  await pagina.waitForSelector('#resultado');
  assert.deepEqual(errores, []);
  await pagina.close();
  console.log(demo ? 'Demo con eventos en vivo: OK' : 'Servidor local con sondeo: OK');
}

(async () => {
  const navegador = await abrirNavegador();
  try {
    await probar(navegador, true);
    await probar(navegador, false);
  } finally {
    await navegador.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
