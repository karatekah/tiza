'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { verificar_entrega } = require('../../src/herramientas/verificar_entrega');
const { generarHtml } = require('../../src/herramientas/empaquetar');

test('una URL que sirve otro juego falla sin invalidar el archivo local', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiza-url-'));
  const rutaHtml = path.join(dir, 'test.html');
  fs.writeFileSync(rutaHtml, generarHtml(require('../../specs/ejemplo-frijol.json')));
  const otro = generarHtml(require('../../specs/ejemplo-gravedad.json'));
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(otro);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(() => { server.close(); fs.rmSync(dir, {recursive:true}); });
  const r = await verificar_entrega({rutaHtml, url:'http://127.0.0.1:' + server.address().port});
  assert.equal(r.pasa, false);
  assert.equal(r.archivo, true);
  assert.equal(r.publicacion, false);
});
