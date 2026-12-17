// Registro de mecánicas para Node. En el navegador cada archivo se registra solo en globalThis.JUEGO_MECANICAS.
const M = {};
for (const n of ['suelta_y_acierta', 'cuida_y_ordena']) {
  try { M[n] = require('./' + n + '.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
}
module.exports = M;
