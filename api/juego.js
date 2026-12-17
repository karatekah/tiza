'use strict';
const { generarHtml } = require('../src/herramientas/empaquetar');

// El proveedor simulado solo personaliza el grado. El enlace reproduce ese mismo
// HTML sin depender del disco temporal de la función que atendió al docente.
const ejemplos = {
  gravedad: require('../specs/ejemplo-gravedad.json'),
  frijol: require('../specs/ejemplo-frijol.json')
};

module.exports = function juego(req, res) {
  const { tema, grado, descargar } = req.query;
  if (typeof tema !== 'string' || !Object.hasOwn(ejemplos, tema)) return res.status(404).end();
  const spec = { ...ejemplos[tema] };
  if (grado !== undefined) {
    if (typeof grado !== 'string' || !/^\d\.º de (primaria|secundaria)$/.test(grado)) return res.status(400).end();
    spec.grado = grado;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (descargar === '1') res.setHeader('Content-Disposition', 'attachment; filename="tiza-' + tema + '.html"');
  res.end(generarHtml(spec));
};
