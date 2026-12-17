// Empaquetador FALSO: genera un HTML mínimo que cumple el contrato (window.__game, #btn-jugar, #lienzo, #btn-reintentar)
// con la mecánica falsa y un mini-núcleo de paso fijo. Solo para probar las herramientas.
// opciones: { peticionExterna, errorConsola, lienzoVacio, sinControl } provocan fallos a propósito.
'use strict';
const fs = require('fs');
const path = require('path');

function empaquetar_falso(spec, rutaSalida, opciones) {
  const op = opciones || {};
  const mecanica = fs.readFileSync(path.join(__dirname, 'mecanica_falsa.js'), 'utf8');
  const json = JSON.stringify(spec).replace(/</g, '\\u003c');
  const esc = (s) => String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.titulo)}</title>
<style>body{margin:0;background:#111;color:#eee;font-family:sans-serif;text-align:center}
#lienzo{display:block;width:100%;max-width:960px;aspect-ratio:16/9;margin:0 auto;background:#000}</style></head>
<body>
<div id="inicio"><h1>${esc(spec.titulo)}</h1><p>${esc(spec.instrucciones)}</p><button id="btn-jugar">Jugar</button></div>
<canvas id="lienzo" width="960" height="540"></canvas>
<div id="final" hidden><p id="mensaje-final"></p><button id="btn-reintentar">Jugar otra vez</button></div>
${op.peticionExterna ? '<img alt="" src="http://127.0.0.1:9/externo.png">' : ''}
<script id="spec" type="application/json">${json}</script>
<script>${mecanica}</script>
<script>
(function () {
  var spec = JSON.parse(document.getElementById('spec').textContent);
  var M = globalThis.JUEGO_MECANICAS[spec.mecanica];
  var lienzo = document.getElementById('lienzo'), ctx = lienzo.getContext('2d');
  var juego = null, fase = 'inicio', pasos = 0, acum = 0, previo = null, PASO = 1000 / 60;
  var OPC = ${JSON.stringify({ lienzoVacio: !!op.lienzoVacio, sinControl: !!op.sinControl, errorConsola: !!op.errorConsola })};
  function estado() { return juego ? juego.estado() : { fase: 'inicio', nivel: 0, niveles: 1, t: 0, paso: 0, aciertos: 0, errores: 0, mensaje: '', mediciones: {}, entidades: [] }; }
  function empezar() {
    juego = M.crear(spec, { planck: globalThis.planck });
    document.getElementById('inicio').hidden = true; document.getElementById('final').hidden = true;
    if (OPC.errorConsola) console.error('error provocado para la prueba');
  }
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    if (previo === null) previo = ahora;
    acum += Math.min(250, ahora - previo); previo = ahora;
    while (acum >= PASO) { acum -= PASO; if (juego && juego.estado().fase === 'jugando') { juego.paso(); pasos++; } }
    var e = estado();
    if (juego && !OPC.lienzoVacio) M.dibujar(ctx, e, spec, { sprite: function () { return null; }, paleta: spec.arte.paleta, t: e.t });
    if (juego && e.fase !== 'jugando' && document.getElementById('final').hidden) {
      document.getElementById('mensaje-final').textContent = e.fase === 'ganado' ? spec.mensajes.victoria : spec.mensajes.derrota;
      document.getElementById('final').hidden = false;
    }
  }
  document.getElementById('btn-jugar').addEventListener('click', empezar);
  document.getElementById('btn-reintentar').addEventListener('click', empezar);
  window.addEventListener('keydown', function (ev) {
    if (!juego || OPC.sinControl) return;
    if (ev.code === 'Space') ev.preventDefault();
    M.entrada(juego, { tipo: 'tecla', tecla: ev.code });
  });
  lienzo.addEventListener('pointerdown', function (ev) {
    if (!juego || OPC.sinControl) return;
    var c = lienzo.getBoundingClientRect();
    M.entrada(juego, { tipo: 'puntero', x: (ev.clientX - c.left) * 960 / c.width, y: (ev.clientY - c.top) * 540 / c.height });
  });
  window.__game = { version: 'falso-1', spec: spec, estado: estado, sugerencia: function () { return juego ? M.bot(juego.estado(), spec) : null; }, get pasos() { return pasos; } };
  requestAnimationFrame(cuadro);
})();
</script>
</body></html>
`;
  fs.mkdirSync(path.dirname(path.resolve(rutaSalida)), { recursive: true });
  fs.writeFileSync(rutaSalida, html);
  return { ruta: path.resolve(rutaSalida), bytes: Buffer.byteLength(html) };
}

module.exports = { empaquetar_falso };
