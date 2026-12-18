// Empaqueta un juego en UN solo HTML autocontenido: planck.min.js + mecánicas + núcleo + spec incrustados.
// Sin peticiones de red; funciona con doble clic (file://).
// Uso: node src/herramientas/empaquetar.js specs/x.json salidas/x.html
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_MOTOR = path.join(RAIZ, 'src', 'motor');

// Dentro de <script> clásico: «</script» cerraría la etiqueta y «<!--» cambia el modo de análisis.
const escaparJs = (codigo) => codigo.replace(/\r\n/g,'\n').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
// En JSON, «<» escapado como \\u003c sigue siendo JSON válido y nunca forma «</script>» ni «<!--».
const escaparJson = (json) => json.replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));
const escaparHtml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function leerPlanck() {
  const candidatos = [path.join(RAIZ, 'node_modules', 'planck', 'dist', 'planck.min.js')];
  try { candidatos.push(path.join(path.dirname(require.resolve('planck/package.json')), 'dist', 'planck.min.js')); } catch (e) { /* se usa la ruta directa */ }
  for (const c of candidatos) if (fs.existsSync(c)) return fs.readFileSync(c, 'utf8').replace(/\n?\/\/# sourceMappingURL=.*$/m, '');
  throw new Error('No se encontró planck.min.js en node_modules/planck/dist');
}

const {bundle}=require('../motor/core/bundle');

function generarHtml(spec,options={}) {
  if(!options.build){
    const ready=require('../demo/prebuilt').prebuilt(spec);
    if(ready)return ready;
  }
  if (!spec || typeof spec !== 'object') throw new Error('empaquetar: la spec debe ser un objeto');
  const plantilla = fs.readFileSync(path.join(DIR_MOTOR, 'plantilla.html'), 'utf8').replace(/\r\n/g,'\n');
  const M=require('../motor/mecanicas')[spec.mecanica];
  if(!M) throw Error('Plugin desconocido');
  const partes = {
    '__TITULO__': escaparHtml(spec.titulo || 'Juego educativo'),
    '/*__PLANCK__*/': M.manifest.dependencies.includes('planck') ? escaparJs(leerPlanck()) : '',
    '__SPEC__': escaparJson(JSON.stringify(spec)),
    '/*__MECANICAS__*/': escaparJs(bundle(M.manifest)),
    '/*__NUCLEO__*/': escaparJs(require('../motor/nucleo').runtime())
  };
  // Una sola pasada sobre la plantilla original, con función: ni patrones «$» ni marcas dentro de la spec pueden colarse.
  const marcas = /__TITULO__|\/\*__PLANCK__\*\/|__SPEC__|\/\*__MECANICAS__\*\/|\/\*__NUCLEO__\*\//g;
  const vistas = new Set();
  const html = plantilla.replace(marcas, (m) => { vistas.add(m); return partes[m]; });
  for (const marca of Object.keys(partes)) if (!vistas.has(marca)) throw new Error('empaquetar: la plantilla no tiene la marca ' + marca);
  return html;
}

function empaquetar(spec, rutaSalida) {
  if (!rutaSalida) throw new Error('empaquetar: falta la ruta de salida');
  if (typeof spec === 'string') spec = JSON.parse(fs.readFileSync(spec, 'utf8'));
  const html = generarHtml(spec);
  const ruta = path.resolve(rutaSalida);
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, html, 'utf8');
  return { ruta, bytes: Buffer.byteLength(html, 'utf8') };
}

module.exports = { empaquetar, generarHtml };

if (require.main === module) {
  const [rutaSpec, rutaSalida] = process.argv.slice(2);
  if (!rutaSpec || !rutaSalida) {
    console.error('Uso: node src/herramientas/empaquetar.js specs/x.json salidas/x.html');
    process.exit(2);
  }
  try {
    const r = empaquetar(JSON.parse(fs.readFileSync(path.resolve(rutaSpec), 'utf8')), rutaSalida);
    console.log(JSON.stringify(r));
  } catch (e) {
    console.error(JSON.stringify({ error: e.message }));
    process.exit(1);
  }
}
