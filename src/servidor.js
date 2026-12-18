// Servidor del docente: http nativo, sin frameworks. Puerto PORT||3000. Lee .env a mano.
//   POST /api/pedidos {pedido} → {id}          GET /api/pedidos/:id → estado + eventos + resultado
//   GET  /api/pedidos → lista resumida          GET /api/estado → {proveedor, modelo, publicacion}
//   estático: / → src/web/, /juegos/** → public/juegos/**, /salidas/** → salidas/**; ?descargar=1 fuerza la descarga.
// La cola durable local recupera los trabajos en curso desde SQLite.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const { cargarEnv, crearJuego, nuevoId } = require('./agentes/bucle');
if(!process.env.TIZA_SIN_ENV)cargarEnv(path.join(RAIZ, '.env'));
const proveedor = require('./agentes/proveedor');

const PUERTO = Number(process.env.PORT) || 3000;
// publicar (modo local) arma la URL con BASE_URL: si no viene definida, se apunta a este mismo servidor.
if (!process.env.BASE_URL) process.env.BASE_URL = 'http://localhost:' + PUERTO;
process.env.JUEGOS_SERVIDOR_ACTIVO = '1';

const DIR_WEB = path.join(RAIZ, 'src', 'web');
const dataRoot=path.resolve(process.env.TIZA_DATA_DIR||path.join(RAIZ,'.tiza'));
const DIR_JUEGOS = process.env.TIZA_DATA_DIR?path.join(dataRoot,'juegos'):path.join(RAIZ,'public','juegos');
const DIR_SALIDAS = process.env.TIZA_DATA_DIR?path.join(dataRoot,'salidas'):path.join(RAIZ,'salidas');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.jsonl': 'application/x-ndjson; charset=utf-8', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

const pedidos = new Map(); // id → {id, pedido, estado, etapa, eventos, resultado?, creado}
const cola = [];
const {JobStore}=require('./backend/store');
const {Simulations,Browsers}=require('./backend/pool');
const {summary}=require('./orquestador/telemetry');
const jobs=new JobStore(dataRoot);
const workers=new Simulations(Number(process.env.TIZA_WORKERS||2));
const browserPool=new Browsers(Number(process.env.TIZA_BROWSER||1));
const maxAgents=Number(process.env.TIZA_AGENTES||2);
if(!Number.isSafeInteger(maxAgents)||maxAgents<1||maxAgents>64)throw Error('TIZA_AGENTES inválido');
const running=new Map();
let stopping=false;
function event(p,e){
  p.eventos.push(e);p.etapa=e.etapa;
  jobs.event(p.id,e);
}
function enqueue(p){
  p.estado='en_curso';p.etapa='en_cola';delete p.resultado;
  jobs.save(p);
  cola.push(p);
  setImmediate(atenderCola);
}
function cancel(p){
  const pos=cola.indexOf(p);
  if(pos>=0)cola.splice(pos,1);
  running.get(p.id)?.control.abort();
  p.estado='error';
  event(p,{etapa:'error',hora:new Date().toISOString(),texto_docente:'Pedido cancelado.'});
  jobs.save(p);
}
function recoverJobs(){
  for(const p of jobs.all()){
    pedidos.set(p.id,p);
    if(p.estado==='en_curso')enqueue(p);
  }
  recuperar();
}
async function processJob(p,control){
  const dir=path.join(DIR_SALIDAS,p.id);
  try{
    const r=await crearJuego(p.pedido,{dir,id:p.id,recuperar:true,workers,browserPool,signal:control.signal,
      cacheDir:path.join(dataRoot,'cache'),urlDe:file=>'/salidas/'+path.relative(DIR_SALIDAS,file).split(path.sep).join('/'),
      onMetric:m=>jobs.metric(p.id,m),alEvento:e=>{if(!control.signal.aborted)event(p,e);}});
    if(!control.signal.aborted){
      jobs.finalizeMetrics(p.id,r.metricas);
      p.resultado=resultadoPublico(r);
      p.estado=p.etapa=r.estado==='listo'?'listo':'error';
    }
    jobs.collect(p.id,dir);
  }catch(e){
    if(!control.signal.aborted){
      p.estado='error';
      event(p,{etapa:'error',hora:new Date().toISOString(),texto_docente:'Error al procesar el pedido.'});
    }
  }finally{
    jobs.save(p);
    running.delete(p.id);
    setImmediate(atenderCola);
  }
}
function atenderCola(){
  while(!stopping && cola.length && running.size<maxAgents){
    const p=cola.shift();
    const control=new AbortController();
    running.set(p.id,{control,promise:Promise.resolve().then(()=>processJob(p,control))});
  }
}
let closing;
function shutdown(){
  return closing??= (async()=>{
    stopping=true;
    for(const job of running.values())job.control.abort();
    if(servidor.listening)await new Promise(resolve=>servidor.close(resolve));
    await Promise.all([...running.values()].map(v=>v.promise));
    await Promise.all([browserPool.close(),workers.close()]);
    jobs.close();
  })();
}


// Lo que ve la web en `resultado` (forma del contrato; los campos extra del bucle se conservan).
function resultadoPublico(r) {
  if (!r) return undefined;
  const copia = Object.assign({}, r);
  delete copia.pedido; delete copia.estado;
  return copia;
}

function recuperar() {
  let carpetas = [];
  try { carpetas = fs.readdirSync(DIR_SALIDAS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch (e) { return 0; }
  let n = 0;
  for (const id of carpetas) {
    if(pedidos.has(id))continue;
    const rutaResultado = path.join(DIR_SALIDAS, id, 'resultado.json');
    if (!fs.existsSync(rutaResultado)) continue; // pedido que quedó a medias: no se recupera
    try {
      const r = JSON.parse(fs.readFileSync(rutaResultado, 'utf8'));
      let eventos = [];
      try {
        eventos = fs.readFileSync(path.join(DIR_SALIDAS, id, 'registro.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
      } catch (e) { eventos = []; }
      const estado = r.estado === 'error' ? 'error' : 'listo';
      pedidos.set(id, {
        id, pedido: r.pedido || '', estado, etapa: estado === 'listo' ? 'listo' : 'error', eventos,
        resultado: resultadoPublico(r), creado: fs.statSync(rutaResultado).mtimeMs, recuperado: true
      });
      jobs.save(pedidos.get(id));
      for(const e of eventos)jobs.event(id,e);
      jobs.collect(id,path.join(DIR_SALIDAS,id));
      n++;
    } catch (e) { /* resultado ilegible: se ignora */ }
  }
  return n;
}

function json(res, codigo, cuerpo) {
  const datos = Buffer.from(JSON.stringify(cuerpo));
  res.writeHead(codigo, { 'content-type': 'application/json; charset=utf-8', 'content-length': datos.length, 'cache-control': 'no-store' });
  res.end(datos);
}

function leerCuerpo(req, maximo) {
  return new Promise((resolver, rechazar) => {
    const trozos = []; let total = 0;
    req.on('data', (c) => { total += c.length; if (total > maximo) { rechazar(new Error('cuerpo demasiado grande')); req.destroy(); } else trozos.push(c); });
    req.on('end', () => resolver(Buffer.concat(trozos).toString('utf8')));
    req.on('error', rechazar);
  });
}

function vistaPedido(p) {
  const v = { id: p.id, pedido: p.pedido, estado: p.estado, etapa: p.etapa, eventos: p.eventos };
  if (p.estado === 'en_curso') { const pos = cola.indexOf(p); if (pos >= 0) v.en_cola = pos + 1; }
  if (p.resultado) v.resultado = p.resultado;
  return v;
}

function servirEstatico(res, base, relativa, descargar, metodo) {
  let rel;
  try { rel = decodeURIComponent(relativa); } catch (e) { return json(res, 400, { error: 'ruta mal formada' }); }
  let ruta = path.normalize(path.join(base, rel));
  if (ruta !== base && !ruta.startsWith(base + path.sep)) return json(res, 403, { error: 'ruta fuera de la carpeta permitida' });
  if(base===DIR_SALIDAS && path.relative(base,ruta).split(path.sep).some(name=>name.toLowerCase().replace(/[. ]+$/,'')==='checkpoints'))
    return json(res,404,{error:'no encontrado'});
  let st;
  try { st = fs.statSync(ruta); } catch (e) { return json(res, 404, { error: 'no encontrado' }); }
  if (st.isDirectory()) {
    ruta = path.join(ruta, 'index.html');
    try { st = fs.statSync(ruta); } catch (e) { return json(res, 404, { error: 'no encontrado' }); }
  }
  const cabeceras = {
    'content-type': MIME[path.extname(ruta).toLowerCase()] || 'application/octet-stream',
    'content-length': st.size, 'cache-control': 'no-cache'
  };
  if (descargar) {
    const nombre = path.basename(ruta);
    cabeceras['content-disposition'] = 'attachment; filename="' + nombre.replace(/[^\w.\-]/g, '_') + '"; filename*=UTF-8\'\'' + encodeURIComponent(nombre);
  }
  res.writeHead(200, cabeceras);
  if (metodo === 'HEAD') return res.end();
  fs.createReadStream(ruta).on('error', () => res.destroy()).pipe(res);
}

const servidor = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (e) { return json(res, 400, { error: 'URL mal formada' }); }
  const ruta = url.pathname;
  try {
    if (ruta === '/api/estado' && req.method === 'GET') {
      const i = proveedor.info();
      const firebase = !!(process.env.FIREBASE_PROJECT && process.env.GOOGLE_APPLICATION_CREDENTIALS);
      return json(res, 200, {
        proveedor: i.proveedor, modelo: i.modelo, publicacion: firebase ? 'firebase' : 'local',
        simulado: i.simulado, aviso: i.simulado ? proveedor.MARCA_SIMULADO + ': no hay clave de API; los juegos salen de las specs de ejemplo' : undefined,
        respaldos: i.respaldos, base_url: process.env.BASE_URL, en_cola: cola.length, ocupado:running.size>0, activos:running.size
      });
    }
    if (ruta === '/api/pedidos' && req.method === 'POST') {
      let cuerpo;
      try { cuerpo = JSON.parse(await leerCuerpo(req, 64 * 1024) || '{}'); } catch (e) { return json(res, 400, { error: 'el cuerpo debe ser JSON: {"pedido": "..."}' }); }
      const pedido = cuerpo && typeof cuerpo.pedido === 'string' ? cuerpo.pedido.trim() : '';
      if (!pedido) return json(res, 400, { error: 'falta el campo «pedido»' });
      if (pedido.length > 2000) return json(res, 400, { error: 'el pedido es demasiado largo (máximo 2000 caracteres)' });
      const key=req.headers['idempotency-key'];
      if(key && key.length>256)return json(res,400,{error:'Clave demasiado larga'});
      const old=key && jobs.find(key);
      if(old)return pedidos.get(old)?.pedido===pedido?json(res,200,{id:old}):json(res,409,{error:'Clave ya utilizada'});
      const p = { id: nuevoId(), pedido, estado: 'en_curso', etapa: 'en_cola', eventos: [], creado: Date.now() };
      jobs.save(p,key);
      pedidos.set(p.id, p);
      cola.push(p);
      setImmediate(atenderCola);
      return json(res, 200, { id: p.id });
    }
    if (ruta === '/api/pedidos' && req.method === 'GET') {
      const lista = Array.from(pedidos.values()).sort((a, b) => b.creado - a.creado).map((p) => ({
        id: p.id, pedido: p.pedido, estado: p.estado, etapa: p.etapa,
        titulo: p.resultado ? p.resultado.titulo : undefined, mecanica: p.resultado ? p.resultado.mecanica : undefined,
        respaldo: p.resultado ? p.resultado.respaldo : undefined, url_jugar: p.resultado ? p.resultado.url_jugar : undefined,
        segundos: p.resultado ? p.resultado.segundos : undefined, creado: new Date(p.creado).toISOString()
      }));
      return json(res, 200, lista);
    }
    const action=/^\/api\/pedidos\/([\w.-]+)\/(cancelar|reintentar|versiones|metricas|replay)$/.exec(ruta);
    if(action){
      const p=pedidos.get(action[1]);
      if(!p)return json(res,404,{error:'no existe ese pedido'});
      const op=action[2];
      if(req.method==='POST' && op==='cancelar'){
        if(p.estado!=='en_curso')return json(res,409,{error:'El pedido ya terminó'});
        cancel(p);
        return json(res,200,{id:p.id,estado:p.estado});
      }
      if(req.method==='POST' && op==='reintentar'){
        if(running.has(p.id) || (p.estado!=='error' && !(p.estado==='listo' && p.resultado?.resultados?.publicacion===false)))
          return json(res,409,{error:'El pedido está activo o ya fue entregado'});
        enqueue(p);
        return json(res,200,{id:p.id});
      }
      if(req.method==='GET'){
        if(op==='versiones')return json(res,200,jobs.versions(p.id));
        if(op==='metricas'){
          const etapas=jobs.metrics(p.id);
          return json(res,200,{etapas,resumen:summary(etapas)});
        }
        if(op==='replay'){
          const trace=jobs.replay(p.id);
          return trace?json(res,200,trace):json(res,404,{error:'No hay traza'});
        }
      }
      return json(res,405,{error:'Método no permitido'});
    }
    const m = ruta.match(/^\/api\/pedidos\/([\w.-]+)$/);
    if (m && req.method === 'GET') {
      const p = pedidos.get(m[1]);
      if (!p) return json(res, 404, { error: 'no existe ese pedido' });
      return json(res, 200, vistaPedido(p));
    }
    if (ruta.startsWith('/api/')) return json(res, 404, { error: 'ruta de API desconocida' });

    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'método no permitido' });
    const descargar = url.searchParams.get('descargar') === '1';
    if (ruta === '/juegos' || ruta.startsWith('/juegos/')) return servirEstatico(res, DIR_JUEGOS, ruta.slice('/juegos'.length) || '/', descargar, req.method);
    if (ruta === '/salidas' || ruta.startsWith('/salidas/')) return servirEstatico(res, DIR_SALIDAS, ruta.slice('/salidas'.length) || '/', descargar, req.method);
    return servirEstatico(res, DIR_WEB, ruta, descargar, req.method);
  } catch (e) {
    if (!res.headersSent) json(res, 500, { error: 'error interno: ' + e.message }); else res.destroy();
  }
});

servidor.once('listening',recoverJobs);
servidor.once('close',()=>{if(!stopping)void shutdown();});
if (require.main === module) {
  for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>void shutdown());
  servidor.on('error', (e) => { console.error('No se pudo abrir el puerto ' + PUERTO + ': ' + e.message); process.exit(1); });
  servidor.listen(PUERTO, () => {
    const i = proveedor.info();
    console.log('Servidor del docente en http://localhost:' + PUERTO + '  (PID ' + process.pid + ')');
    console.log('Proveedor de modelo: ' + i.proveedor + ' · ' + i.modelo + (i.simulado ? '  ← ' + proveedor.MARCA_SIMULADO.toUpperCase() : ''));
    console.log('Pedidos recuperados de salidas/: ' + pedidos.size);
  });
}

module.exports = { servidor, recuperar, pedidos, shutdown, workers, browserPool };
