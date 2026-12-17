// Uso: node pruebas/demo.js https://tiza-karatekah.vercel.app
'use strict';
const assert = require('node:assert/strict');
const base = new URL(process.argv[2]).origin;

function enviar(pedido) {
  return fetch(base + '/api/pedidos', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pedido })
  });
}

async function probar(pedido, tema) {
  const respuesta = await enviar(pedido);
  assert.equal(respuesta.status, 200);
  assert.match(respuesta.headers.get('content-type'), /application\/x-ndjson/);
  const lineas = (await respuesta.text()).trim().split('\n').map(l => JSON.parse(l));
  const r = lineas.at(-1).resultado;
  assert.equal(r?.estado, 'listo', lineas.at(-1).error || r?.nota);
  assert.equal(r.id, respuesta.headers.get('x-pedido'));
  assert.ok(r.simulado && r.entrega_verificada);
  assert.equal(r.llamadas_a_modelo, 0);
  assert.equal(r.capturas.length, 3);
  assert.match(r.qr_data_url, /^data:image\/png;base64,/);
  assert.ok(r.informe.pruebas.some(p => p.id === 'llega_a_ganado' && p.pasa));
  assert.ok(r.informe.pruebas.some(p => p.id === 'url_mismo_contenido' && p.pasa));
  assert.deepEqual(r.informe.pruebas.filter(p => !p.pasa), []);
  assert.equal(new URL(r.url_jugar).origin, base);
  assert.equal(new URL(r.url_jugar).pathname, '/juegos/' + tema);
  assert.equal(new URL(r.url_descarga).origin, base);
  const [juego, archivo] = await Promise.all([fetch(r.url_jugar), fetch(r.url_descarga)]);
  assert.equal(juego.status, 200);
  assert.equal(archivo.status, 200);
  assert.match(archivo.headers.get('content-disposition'), /^attachment/);
  assert.ok(Buffer.from(await juego.arrayBuffer()).equals(Buffer.from(await archivo.arrayBuffer())));
  console.log(tema, r.informe.pruebas.length, 'pruebas en verde en', r.segundos, 's');
}

async function ejecutar() {
  const estado = await (await fetch(base + '/api/estado')).json();
  assert.ok(estado.demo && estado.simulado);
  assert.equal((await enviar('El ciclo de Krebs para 5.º')).status, 422);
  await probar('Quiero un juego para enseñar la gravedad a mis alumnos de 4.º', 'gravedad');
  await probar('El ciclo de vida del frijol para 3.º de primaria', 'frijol');
  assert.deepEqual(await (await fetch(base + '/api/pedidos')).json(), []);
}
ejecutar().catch(e => { console.error(e); process.exitCode = 1; });
