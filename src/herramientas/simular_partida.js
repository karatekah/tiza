// simular_partida(spec) → { pasa, pruebas, mediciones, estadoFinal, ms }
// Juega la partida en Node (sin navegador) sobre la interfaz genérica de mecánica:
//  (1) el bot ideal debe llegar a 'ganado' dentro de un tope de pasos ('ganable', bloqueante);
//  (2) una pasada sin entradas NO debe ganar ('no_gana_sin_jugar', bloqueante);
//  (3) M.verificar(spec, estadoFinal) aporta las pruebas de exactitud educativa.
// Cualquier excepción de la mecánica se convierte en una prueba bloqueante fallida: esta función nunca revienta.
// CLI: node src/herramientas/simular_partida.js specs/x.json
'use strict';
const fs = require('fs');
const { normalizarPruebas, registroMecanicas } = require('./validar_spec');

const TOPE_PASOS = 60 * 600; // 10 minutos de juego
const TOPE_MS = 15000; // tope de tiempo de pared por pasada

function prueba(id, pasa, bloqueante, esperado, medido, detalle) {
  return { id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' };
}

function aEvento(sug) {
  if (!sug || typeof sug !== 'object') return null;
  if (typeof sug.tecla === 'string') return { tipo: 'tecla', tecla: sug.tecla };
  if (sug.clic && Number.isFinite(sug.clic.x) && Number.isFinite(sug.clic.y)) return { tipo: 'puntero', x: sug.clic.x, y: sug.clic.y };
  return null;
}

// Una pasada completa. conBot=false → nadie toca nada. aplicarHasta = cuántas entradas del bot se aplican de verdad (contrafactual).
function pasada(M, spec, deps, { conBot, topePasos, pasosTrasEntrada, aplicarHasta, sink }) {
  const r = { estado: null, pasos: 0, entradas: 0, teclas: 0, punteros: 0, sugerenciasInvalidas: 0, error: null, donde: '', agotoTiempo: false, pasoPrimeraEntrada: null };
  const t0 = Date.now();
  let donde = 'crear';
  try {
    const copia = JSON.parse(JSON.stringify(spec));
    const juego = M.crear(copia, deps);
    donde = 'estado';
    let estado = juego.estado();
    sink?.state(0,estado);
    let limite = topePasos;
    while (r.pasos < limite) {
      if (!estado || estado.fase !== 'jugando') break;
      if (conBot) {
        donde = 'bot';
        const sug = M.bot(estado, copia);
        if (sug) {
          const ev = aEvento(sug);
          if (!ev) r.sugerenciasInvalidas++;
          else {
            sink?.input(r.pasos,ev);
            const indice = r.entradas;
            r.entradas++;
            if (ev.tipo === 'tecla') r.teclas++; else r.punteros++;
            if (r.pasoPrimeraEntrada === null) r.pasoPrimeraEntrada = r.pasos;
            if (aplicarHasta === undefined || indice < aplicarHasta) { donde = 'entrada'; M.entrada(juego, ev); }
            if (pasosTrasEntrada !== undefined && indice === 0) limite = Math.min(limite, r.pasos + pasosTrasEntrada);
          }
        }
      }
      donde = 'paso';
      juego.paso();
      r.pasos++;
      donde = 'estado';
      estado = juego.estado();
      sink?.state(r.pasos,estado);
      if (r.pasos % 600 === 0 && Date.now() - t0 > TOPE_MS) { r.agotoTiempo = true; break; }
    }
    r.estado = estado;
  } catch (e) {
    r.error = String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ');
    r.donde = donde;
  }
  return r;
}

const sinReloj = (e) => {
  if (!e || typeof e !== 'object') return e;
  const c = Object.assign({}, e);
  delete c.t; delete c.paso;
  return JSON.stringify(c);
};

function simular_partida(spec, opciones) {
  const t0 = process.hrtime.bigint();
  const ms = () => Math.round(Number(process.hrtime.bigint() - t0) / 1e4) / 100;
  const pruebas = [];
  const fin = (extra) => Object.assign({ pasa: !pruebas.some((p) => p.bloqueante && !p.pasa), pruebas, mediciones: {}, estadoFinal: null, ms: ms() }, extra || {});
  const op = opciones || {};
  const topePasos = op.topePasos || TOPE_PASOS;

  let M;
  try { M = spec && typeof spec === 'object' ? registroMecanicas(op)[spec.mecanica] : undefined; } catch (e) { M = undefined; }
  if (!M) {
    pruebas.push(prueba('mecanica_existe', false, true, 'mecánica registrada en el motor', spec && spec.mecanica, 'No se puede simular: la mecánica no existe.'));
    return fin();
  }
  let planck;
  try { planck = require('planck'); } catch (e) { planck = undefined; }
  const deps = { planck };

  // (1) Con el bot ideal.
  const sink = op.grabar ? require('../motor/replay/recorder').recorder(spec,M) : null;
  const a = pasada(M, spec, deps, { conBot: true, topePasos, sink });
  if (a.error) pruebas.push(prueba('sin_excepciones', false, true, 'la mecánica no lanza excepciones', `${a.donde}: ${a.error}`, `La mecánica lanzó una excepción en «${a.donde}» durante la partida del bot (paso ${a.pasos}).`));
  const faseA = a.estado && a.estado.fase;
  pruebas.push(prueba('ganable', !a.error && faseA === 'ganado', true, `fase 'ganado' en ≤ ${topePasos} pasos`,
    { fase: faseA || null, pasos: a.pasos, segundos: Math.round(a.pasos / 6) / 10, entradas: a.entradas, teclas: a.teclas, punteros: a.punteros },
    faseA === 'ganado' ? '' : a.error ? 'La partida se interrumpió por una excepción.' : faseA === 'perdido' ? 'El jugador ideal pierde: el nivel no se puede ganar con estos valores.' : a.agotoTiempo ? 'La simulación es demasiado lenta y agotó el tiempo.' : 'El jugador ideal no consigue ganar dentro del tope de pasos.'));
  if (a.sugerenciasInvalidas) pruebas.push(prueba('sugerencias_validas', false, false, '{tecla} | {clic:{x,y}} | null', `${a.sugerenciasInvalidas} sugerencias con otro formato`, 'El bot devolvió sugerencias que no cumplen el contrato.'));

  const ef = a.estado;
  if (ef && typeof ef === 'object') {
    const faltan = [];
    if (!ef.mediciones || typeof ef.mediciones !== 'object') faltan.push('mediciones');
    if (!Array.isArray(ef.entidades)) faltan.push('entidades');
    for (const c of ['nivel', 'niveles', 't', 'paso', 'aciertos', 'errores']) if (typeof ef[c] !== 'number') faltan.push(c);
    let serializable = true;
    try { JSON.stringify(ef); } catch (e) { serializable = false; }
    if (!serializable) faltan.push('no serializable');
    pruebas.push(prueba('estado_cumple_contrato', faltan.length === 0, false, 'estado con fase, nivel, niveles, t, paso, aciertos, errores, mediciones, entidades', faltan.length ? `falta: ${faltan.join(', ')}` : 'completo', faltan.length ? 'El estado de la mecánica no trae todos los campos del contrato.' : ''));
  }

  // (2) Sin tocar nada: no debe ganarse solo. Se simula el doble de lo que tardó el bot (mínimo 30 s de juego).
  const pasosB = Math.min(topePasos, Math.max(60 * 30, a.pasos * 2));
  const b = pasada(M, spec, deps, { conBot: false, topePasos: pasosB });
  if (b.error && !a.error) pruebas.push(prueba('sin_excepciones', false, true, 'la mecánica no lanza excepciones', `${b.donde}: ${b.error}`, `La mecánica lanzó una excepción en «${b.donde}» en la pasada sin entradas (paso ${b.pasos}).`));
  const faseB = b.estado && b.estado.fase;
  pruebas.push(prueba('no_gana_sin_jugar', !b.error && faseB !== 'ganado', true, "sin entradas la fase nunca es 'ganado'", { fase: faseB || null, pasos: b.pasos },
    faseB === 'ganado' ? 'El juego se gana solo, sin que el estudiante haga nada.' : b.error ? 'La pasada sin entradas se interrumpió por una excepción.' : ''));

  if (!a.error && !b.error) {
    // Determinismo: repetir la partida del bot debe dar exactamente lo mismo.
    const c = pasada(M, spec, deps, { conBot: true, topePasos });
    const igual = !c.error && c.pasos === a.pasos && JSON.stringify(c.estado) === JSON.stringify(a.estado);
    pruebas.push(prueba('determinista', igual, true, 'dos partidas del bot idénticas', igual ? 'idénticas' : { pasos: [a.pasos, c.pasos], fase: [faseA, c.estado && c.estado.fase] }, igual ? '' : 'La lógica no es determinista (¿usa Math.random o Date.now?).'));
    // Contrafactual: la primera entrada del bot debe cambiar el estado frente a no aplicarla.
    if (a.entradas > 0) {
      const con = pasada(M, spec, deps, { conBot: true, topePasos, pasosTrasEntrada: 6, aplicarHasta: 1 });
      const sin = pasada(M, spec, deps, { conBot: true, topePasos, pasosTrasEntrada: 6, aplicarHasta: 0 });
      const cambia = !con.error && !sin.error && sinReloj(con.estado) !== sinReloj(sin.estado);
      pruebas.push(prueba('control_tiene_efecto', cambia, false, 'aplicar la primera entrada cambia el estado frente a no aplicarla', cambia ? `cambia (paso ${a.pasoPrimeraEntrada})` : 'el estado es igual con y sin la entrada', cambia ? '' : 'La primera entrada del bot no produce ningún cambio medible en el estado.'));
    }
  }

  // (3) Exactitud educativa sobre el estado final de la partida del bot.
  if (ef && typeof M.verificar === 'function') {
    try {
      pruebas.push(...normalizarPruebas(M.verificar(spec, ef), 'verificar'));
    } catch (e) {
      pruebas.push(prueba('verificar_sin_excepciones', false, true, 'M.verificar termina sin lanzar', String((e && e.message) || e), 'La verificación educativa lanzó una excepción.'));
    }
  }
  if(op.grabar && !a.error && M.manifest && !pruebas.some(c=>c.bloqueante&&!c.pasa)){
    pruebas.push(...require('../motor/replay/scenarios').smoke(spec));
  }
  return fin({ trace: !a.error && sink ? sink.finish(a.pasos,ef) : undefined, mediciones: (ef && ef.mediciones) || {}, estadoFinal: ef || null, pasos: a.pasos, entradas: a.entradas });
}

module.exports = { simular_partida };

if (require.main === module) {
  const ruta = process.argv[2];
  if (!ruta) { console.error('Uso: node src/herramientas/simular_partida.js <spec.json>'); process.exit(2); }
  let r;
  try { r = simular_partida(JSON.parse(fs.readFileSync(ruta, 'utf8'))); }
  catch (e) { r = { pasa: false, pruebas: [prueba('spec_se_lee', false, true, 'archivo JSON legible', String(e.message), 'No se pudo leer o analizar la spec.')], mediciones: {}, estadoFinal: null, ms: 0 }; }
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.pasa ? 0 : 1);
}
