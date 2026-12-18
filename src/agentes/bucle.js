'use strict';
const fs=require('node:fs');
const path=require('node:path');
const R=require('./recursos');
const proveedor=require('./proveedor');
const {crearJuego,nuevoId,NOTA_RESPALDO}=require('../orquestador/workflow');

function cargarEnv(ruta) {
  let texto;
  try { texto = fs.readFileSync(ruta, 'utf8'); } catch (e) { return false; }
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || linea.trim().startsWith('#')) continue;
    let valor = m[2];
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) valor = valor.slice(1, -1);
    else valor = valor.replace(/\s+#.*$/, '');
    if (valor !== '' && process.env[m[1]] === undefined) process.env[m[1]] = valor; // el entorno real manda sobre .env
  }
  return true;
}

function imprimirEvento(e) {
  const linea = '[' + String(e.t.toFixed(1)).padStart(6) + ' s] ' + e.etapa.toUpperCase().padEnd(10) + ' ' + e.texto_docente;
  console.log(linea);
  const d = e.datos || {};
  if (e.tipo === 'informe' && Array.isArray(d.pruebas)) {
    const bien = d.pruebas.filter((p) => p.pasa);
    if (bien.length) console.log('  ✓ ' + bien.length + ' pasan: ' + bien.map((p) => p.id).join(', ').slice(0, 300) + (bien.map((p) => p.id).join(', ').length > 300 ? '…' : ''));
    for (const p of d.pruebas) {
      const marca = p.no_ejecutada ? '  ? ' : (p.bloqueante ? '  ✗ ' : '  ! ');
      if (!p.pasa) console.log(marca + p.id + (p.bloqueante ? ' [bloqueante]' : '') + ' esperado=' + JSON.stringify(p.esperado) + ' medido=' + JSON.stringify(p.medido) + (p.detalle ? ' — ' + p.detalle : ''));
    }
  }
  if (e.tipo === 'hallazgos' && Array.isArray(d.hallazgos)) for (const h of d.hallazgos) console.log('  · [' + h.gravedad + '/' + h.categoria + '] ' + h.id + ': ' + h.evidencia + ' → ' + h.sugerencia);
}

if (require.main === module) {
  cargarEnv(path.join(R.RAIZ, '.env'));
  const pedido = process.argv.slice(2).join(' ').trim();
  if (!pedido) {
    console.error('Uso: node src/agentes/bucle.js "Quiero un juego para enseñar la gravedad a mis alumnos de 4.º de primaria"');
    process.exit(2);
  }
  const info = proveedor.info();
  console.log('Proveedor: ' + info.proveedor + ' · modelo: ' + info.modelo + (info.simulado ? '  ← ' + proveedor.MARCA_SIMULADO.toUpperCase() : ''));
  crearJuego(pedido, { alEvento: imprimirEvento }).then((r) => {
    console.log('\nRESULTADO');
    const corto = Object.assign({}, r, { qr_data_url: r.qr_data_url ? '(data URL de ' + r.qr_data_url.length + ' caracteres)' : null });
    corto.informe = { pruebas: (r.informe.pruebas || []).length + ' pruebas, ' + (r.informe.pruebas || []).filter((p) => !p.pasa).length + ' sin pasar', no_ejecutadas: r.informe.no_ejecutadas };
    console.log(JSON.stringify(corto, null, 2));
    console.log('Carpeta: salidas/' + r.id + '/');
    process.exit(r.estado === 'listo' ? 0 : 1);
  });
}

module.exports = { crearJuego, cargarEnv, nuevoId, NOTA_RESPALDO };
