'use strict';

module.exports = function estado(req, res) {
  res.json({ proveedor: 'simulado', simulado: true, publicacion: 'vercel', demo: true });
};
