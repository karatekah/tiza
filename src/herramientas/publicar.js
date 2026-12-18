// publicar({id, rutaHtml, slug}) → Promise<{ url, url_descarga, modo: 'firebase'|'local', qr_data_url, ms }>
// Copia el juego a public/juegos/<id>/index.html y public/juegos/<id>/juego-<slug>.html.
// Modo 'firebase' solo si hay FIREBASE_PROJECT y (GOOGLE_APPLICATION_CREDENTIALS o FIREBASE_TOKEN):
//   npx --yes firebase-tools deploy --only hosting --project <proyecto>   (cola serializada: un despliegue a la vez)
// Si no hay credenciales o el despliegue falla: modo 'local' (lo sirve src/servidor.js) con una nota.
// CLI: node src/herramientas/publicar.js <id> <juego.html> [slug]
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..', '..');
const TOPE_DESPLIEGUE_MS = Number(process.env.PUBLICAR_TOPE_MS) || 150000;

// Sin espacios, sin tildes, sin eñes: solo a-z, 0-9 y guiones.
function limpiarSlug(texto, respaldo) {
  const s = String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/g, '');
  return s || respaldo || 'juego';
}

// Cola serializada: cada publicación espera a que termine la anterior (firebase deploy sube el sitio entero).
let cola = Promise.resolve();
function enCola(tarea) {
  const p = cola.then(tarea, tarea);
  cola = p.catch(() => {});
  return p;
}

function desplegar(proyecto, signal) {
  return new Promise((resolver) => {
    const t0 = Date.now();
    const args = ['--yes', 'firebase-tools', 'deploy', '--only', 'hosting', '--project', proyecto, '--non-interactive'];
    let salida = '', terminado = false;
    const fin = (ok, nota) => { if (terminado) return; terminado = true; clearTimeout(reloj); resolver({ ok, nota, ms: Date.now() - t0, salida: salida.slice(-1500) }); };
    let hijo;
    try { hijo = spawn('npx', args, { cwd: RAIZ, signal, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { return resolver({ ok: false, nota: `no se pudo ejecutar npx: ${e.message}`, ms: Date.now() - t0, salida: '' }); }
    const reloj = setTimeout(() => { try { hijo.kill('SIGTERM'); } catch (e) { /* ya terminó */ } fin(false, `el despliegue superó ${Math.round(TOPE_DESPLIEGUE_MS / 1000)} s`); }, TOPE_DESPLIEGUE_MS);
    hijo.stdout.on('data', (d) => { salida += d; });
    hijo.stderr.on('data', (d) => { salida += d; });
    hijo.on('error', (e) => fin(false, `no se pudo ejecutar npx: ${e.message}`));
    hijo.on('close', (codigo) => fin(codigo === 0, codigo === 0 ? '' : `firebase-tools terminó con código ${codigo}: ${salida.replace(/\u001b\[[0-9;]*m/g, '').trim().split('\n').slice(-3).join(' / ').slice(0, 300)}`));
  });
}

function hayFirebase() {
  return !!process.env.FIREBASE_PROJECT && !!(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_TOKEN);
}

async function publicar(args) {
  const t0 = Date.now();
  const { id, rutaHtml, slug } = args || {};
  if (!id || !rutaHtml) throw new Error('publicar: faltan id o rutaHtml');
  const origen = path.resolve(String(rutaHtml));
  if (!fs.existsSync(origen)) throw new Error(`publicar: no existe ${origen}`);
  if (args.demo) {
    const { url, url_descarga } = args.demo;
    const qr_data_url = await require('qrcode').toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: 'M' });
    return { url, url_descarga, modo: 'vercel', qr_data_url, ms: Date.now() - t0 };
  }
  const idLimpio = limpiarSlug(id, 'juego');
  const slugLimpio = limpiarSlug(slug, idLimpio);
  const nombreDescarga = `juego-${slugLimpio}.html`;
  const destino = process.env.TIZA_DATA_DIR ? path.resolve(process.env.TIZA_DATA_DIR,'juegos',idLimpio) : path.join(RAIZ, 'public', 'juegos', idLimpio);

  return enCola(async () => {
    args.signal?.throwIfAborted();
    fs.mkdirSync(destino, { recursive: true });
    fs.copyFileSync(origen, path.join(destino, 'index.html'));
    fs.copyFileSync(origen, path.join(destino, nombreDescarga));

    let modo = 'local', nota = '', msDespliegue = 0;
    if (hayFirebase()) {
      const r = await desplegar(process.env.FIREBASE_PROJECT,args.signal);
      msDespliegue = r.ms;
      if (r.ok) modo = 'firebase';
      else nota = `No se pudo publicar en Firebase (${r.nota}); el juego queda servido en modo local.`;
    } else {
      nota = 'Sin FIREBASE_PROJECT y credenciales: el juego se sirve en modo local.';
    }

    let url, url_descarga;
    if (modo === 'firebase') {
      const base = (process.env.FIREBASE_URL || `https://${process.env.FIREBASE_SITE || process.env.FIREBASE_PROJECT}.web.app`).replace(/\/+$/, '');
      url = `${base}/juegos/${idLimpio}/`;
      url_descarga = `${base}/juegos/${idLimpio}/${nombreDescarga}`; // firebase.json añade Content-Disposition: attachment
    } else {
      const base = (process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
      url = `${base}/juegos/${idLimpio}/`;
      url_descarga = `${base}/juegos/${idLimpio}/${nombreDescarga}?descargar=1`;
    }
    const qr_data_url = await require('qrcode').toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: 'M' });
    const r = { url, url_descarga, modo, qr_data_url, ms: Date.now() - t0 };
    if (nota) r.nota = nota;
    if (msDespliegue) r.ms_despliegue = msDespliegue;
    r.archivos = [path.join(destino, 'index.html'), path.join(destino, nombreDescarga)];
    return r;
  });
}

module.exports = { publicar, limpiarSlug };

if (require.main === module) {
  const [id, rutaHtml, slug] = process.argv.slice(2);
  if (!id || !rutaHtml) { console.error('Uso: node src/herramientas/publicar.js <id> <juego.html> [slug]'); process.exit(2); }
  publicar({ id, rutaHtml, slug }).then((r) => {
    console.log(JSON.stringify(Object.assign({}, r, { qr_data_url: r.qr_data_url.slice(0, 40) + `… (${r.qr_data_url.length} caracteres)` }), null, 2));
  }).catch((e) => { console.log(JSON.stringify({ error: e.message })); process.exit(1); });
}
