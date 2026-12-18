// Bucle de los agentes: crearJuego(pedido, {alEvento, id}) → resultado
// Nueve pasos: 1 Planificador → 2 Diseñador → 3 validar+simular → 4 empaquetar → 5 probar en navegador →
// 6 Evaluador (contexto nuevo) → 7 decidir (entregar / reparar máx. 3 / respaldo) → 8 publicar → 9 verificar entrega.
// Una generación + tres reparaciones como máximo, tope de 4 minutos. Se conserva la mejor versión que pase las
// bloqueantes (la última no es necesariamente la mejor). Nunca sale una versión que falle una prueba bloqueante.
// Un evento solo se emite cuando la etapa ocurrió de verdad; si una herramienta no existe o lanza, el evento lo dice
// y el paso queda como «no ejecutado» (jamás como aprobado).
// CLI: node src/agentes/bucle.js "pedido del docente"
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('./recursos');
const proveedor = require('./proveedor');
const { planificar } = require('./planificador');
const { disenar } = require('./disenador');
const { evaluar } = require('./evaluador');

const MAX_REPARACIONES = 3;
const NOTA_RESPALDO = 'No logré terminar el juego a medida; te dejo una versión más sencilla que sí funciona';
// Herramientas sin las cuales no se puede afirmar que el juego funciona ni que es exacto.
const IMPRESCINDIBLES = { validar_spec: true, simular_partida: true, empaquetar: true, probar_juego: true };

function nuevoId() {
  const f = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return 'j' + f.getFullYear() + p(f.getMonth() + 1) + p(f.getDate()) + '-' + p(f.getHours()) + p(f.getMinutes()) + p(f.getSeconds()) + '-' + Math.random().toString(36).slice(2, 6);
}

function slugDe(texto) {
  const s = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || 'juego';
}

function conLimite(promesa, ms, que) {
  let temporizador;
  const limite = new Promise((_, rechazar) => { temporizador = setTimeout(() => rechazar(new Error(que + ' superó ' + Math.round(ms / 1000) + ' s')), ms); });
  return Promise.race([Promise.resolve(promesa), limite]).finally(() => clearTimeout(temporizador));
}

function pruebaNoEjecutada(herramienta, motivo) {
  return {
    etapa:herramienta, id: 'herramienta_' + herramienta, pasa: false, bloqueante: !!IMPRESCINDIBLES[herramienta],
    esperado: 'ejecutada', medido: 'no ejecutada', detalle: motivo, no_ejecutada: true
  };
}

function normalizar(pruebas) {
  return (Array.isArray(pruebas) ? pruebas : []).filter((p) => p && typeof p === 'object').map((p) => ({
    id: String(p.id), pasa: p.pasa === true, bloqueante: p.bloqueante === true, esperado: p.esperado, medido: p.medido, detalle: p.detalle || ''
  }));
}

async function crearJuego(pedido, opciones) {
  const op = opciones || {};
  const id = op.id || nuevoId();
  const dir = op.dir || path.join(R.DIR_SALIDAS, id);
  fs.mkdirSync(dir, { recursive: true });
  const rutaRegistro = path.join(dir, 'registro.jsonl');
  const inicio = Date.now();
  const topeMs = Number(process.env.TOPE_MS) > 0 ? Number(process.env.TOPE_MS) : 240000;
  const limite = inicio + topeMs;
  const simulado = proveedor.esSimulado();
  const RESERVA_MS = simulado ? 3000 : 40000; // lo que se guarda para respaldo + publicar + verificar
  const uso = { entrada: 0, salida: 0, llamadas: 0, por_etapa: {} };
  let llamadasModelo = 0;
  let etapaActual = 'planificar';

  const escribir = (nombre, datos) => fs.writeFileSync(path.join(dir, nombre), JSON.stringify(datos, null, 2));
  const urlDe = op.urlDe || ((ruta) => '/' + path.relative(R.RAIZ, ruta).split(path.sep).join('/'));

  function emitir(etapa, texto, tipo, datos) {
    etapaActual = etapa;
    const evento = { t: Math.round((Date.now() - inicio) / 100) / 10, hora: new Date().toISOString(), etapa, texto_docente: texto };
    if (simulado) { evento.texto_docente = texto + ' — ' + proveedor.MARCA_SIMULADO; evento.simulado = true; }
    if (tipo) evento.tipo = tipo;
    if (datos !== undefined) evento.datos = datos;
    try { fs.appendFileSync(rutaRegistro, JSON.stringify(evento) + '\n'); } catch (e) { /* el registro en disco no debe tumbar el pedido */ }
    if (typeof op.alEvento === 'function') { try { op.alEvento(evento); } catch (e) { /* un oyente roto no detiene el bucle */ } }
    return evento;
  }

  function sumarUso(etapa, r) {
    if (!r || !r.uso) return;
    // `llamadas` cuenta solo llamadas reales a un modelo; las respuestas simuladas van aparte.
    uso.entrada += r.uso.entrada || 0; uso.salida += r.uso.salida || 0;
    const e = uso.por_etapa[etapa] || (uso.por_etapa[etapa] = { entrada: 0, salida: 0, llamadas: 0, ms: 0 });
    e.entrada += r.uso.entrada || 0; e.salida += r.uso.salida || 0; e.ms += r.ms || 0;
    if (r.simulado) { uso.simuladas = (uso.simuladas || 0) + 1; e.simuladas = (e.simuladas || 0) + 1; }
    else { uso.llamadas++; e.llamadas++; llamadasModelo++; }
  }

  const modeloDe = (r) => ({ proveedor: r.proveedor, modelo: r.modelo, uso: r.uso, ms: r.ms, simulado: !!r.simulado, nota: r.nota || undefined });
  const msParaModelo = () => limite - Date.now() - RESERVA_MS;
  const alReintento = (i) => emitir(etapaActual, 'El modelo está ocupado; reintento en ' + Math.round(i.pausaMs / 1000) + ' s', undefined, { reintento: i });

  // Ejecuta una herramienta. → {ok:true, r} | {ok:false, motivo}. No lanza nunca.
  async function usar(nombre, args, msMax) {
    const h = R.herramienta(nombre);
    if (h.error) return { ok: false, motivo: h.error };
    try {
      const r = await conLimite(Promise.resolve().then(() => h.fn(...args)), msMax || 90000, nombre);
      if (!r || typeof r !== 'object') return { ok: false, motivo: 'la herramienta ' + nombre + ' no devolvió un resultado' };
      const result=require('../orquestador/quality-gate').normalizar(nombre,r);
      if(!result.success && ['empaquetar','publicar'].includes(nombre))return {ok:false,motivo:'Resultado inválido'};
      return {ok:true,r:{...r,pasa:result.success,pruebas:result.checks}};
    } catch (e) {
      return { ok: false, motivo: 'la herramienta ' + nombre + ' lanzó un error: ' + (e && e.message ? e.message : String(e)) };
    }
  }

  // Pasos 3 a 6 sobre una spec. `etiqueta` = número de intento o 'respaldo'.
  async function probarVersion(spec, etiqueta, { conEvaluador, contrato }) {
    const v = {
      etiqueta, spec, pruebas: [], no_ejecutadas: [], hallazgos: [], capturas: [], rutaHtml: null,
      textoVisible: null, mediciones: null, erroresConsola: [], evaluado: false, ms: {}
    };
    const noEjecutada = (nombre, motivo) => { v.no_ejecutadas.push(nombre); v.pruebas.push(pruebaNoEjecutada(nombre, motivo)); };
    const bloqueantesFallidas = () => v.pruebas.filter((p) => !p.pasa && p.bloqueante);
    const guardarInforme = () => escribir('informe-' + etiqueta + '.json', {
      intento: etiqueta, pasa_bloqueantes: bloqueantesFallidas().length === 0, pruebas: v.pruebas, no_ejecutadas: v.no_ejecutadas,
      mediciones: v.mediciones, erroresConsola: v.erroresConsola, textoVisible: v.textoVisible,
      capturas: v.capturas.map(urlDe), hallazgos: v.hallazgos, evaluado_por_modelo: v.evaluado, ms: v.ms
    });

    // Paso 3: validar_spec + simular_partida (Node, sin navegador)
    const val = await usar('validar_spec', [spec], 20000);
    if (val.ok) v.pruebas.push(...val.r.pruebas); else noEjecutada('validar_spec', val.motivo);
    const validaOk = val.ok && !val.r.pruebas.some((p) => !p.pasa && p.bloqueante);
    {
      // Se simula siempre: si la validación ya falló, la partida jugada aporta el valor medido para la reparación.
      const sim = await usar('simular_partida', [spec], 60000);
      if (sim.ok) {
        v.pruebas.push(...sim.r.pruebas);
        v.mediciones = sim.r.mediciones || null; v.ms.simular = sim.r.ms;
      } else noEjecutada('simular_partida', sim.motivo);
    }
    {
      const fallidas = bloqueantesFallidas();
      const faltan = v.no_ejecutadas.slice();
      let texto;
      if (faltan.length) texto = 'Probando el juego: NO se pudo ejecutar ' + faltan.join(' ni ') + ' (' + v.pruebas.filter((p) => p.no_ejecutada).map((p) => p.detalle).join('; ') + '). Ese paso queda sin comprobar.';
      else if (fallidas.length) texto = 'Probando el juego: la revisión y la partida del jugador automático encontraron ' + fallidas.length + ' problema(s) que impiden entregarlo: ' + fallidas.map((p) => p.id).join(', ') + '.';
      else texto = 'Probando el juego: el jugador automático lo ganó, sin jugar no se gana y las mediciones coinciden con la hoja de datos (' + v.pruebas.filter((p) => p.pasa).length + ' de ' + v.pruebas.length + ' pruebas pasan).';
      emitir('simular', texto, 'informe', { intento: etiqueta, fase: 'simulacion', pruebas: v.pruebas.slice(), mediciones: v.mediciones, no_ejecutadas: faltan });
    }
    if (bloqueantesFallidas().length) { guardarInforme(); return v; }

    // Paso 4: empaquetar
    const rutaHtml = path.join(dir, 'juego-' + etiqueta + '.html');
    const emp = await usar('empaquetar', [spec, rutaHtml], 30000);
    if (!emp.ok || !fs.existsSync(emp.r.ruta || rutaHtml)) {
      noEjecutada('empaquetar', emp.ok ? 'empaquetar no dejó el archivo HTML' : emp.motivo);
      emitir('empaquetar', 'NO se pudo armar el archivo del juego: ' + (emp.ok ? 'no apareció el HTML' : emp.motivo), undefined, { intento: etiqueta });
      guardarInforme(); return v;
    }
    v.rutaHtml = emp.r.ruta || rutaHtml;
    emitir('empaquetar', 'Juego armado en un solo archivo (' + Math.round((emp.r.bytes || fs.statSync(v.rutaHtml).size) / 1024) + ' KB), sin conexión a internet.', undefined,
      { intento: etiqueta, archivo: urlDe(v.rutaHtml), bytes: emp.r.bytes || fs.statSync(v.rutaHtml).size });

    // Paso 5: probar_juego (navegador real con reloj falso)
    const dirCapturas = path.join(dir, 'capturas-' + etiqueta);
    fs.mkdirSync(dirCapturas, { recursive: true });
    const nav = await usar('probar_juego', [v.rutaHtml, { dirCapturas }], 90000);
    if (nav.ok) {
      const pn = nav.r.pruebas;
      v.pruebas.push(...pn);
      v.capturas = (nav.r.capturas || []).filter((c) => typeof c === 'string' && fs.existsSync(c));
      v.erroresConsola = nav.r.erroresConsola || [];
      v.textoVisible = nav.r.textoVisible || null;
      v.ms.probar = nav.r.ms;
      const mal = pn.filter((p) => !p.pasa);
      emitir('probar', mal.length
        ? 'Prueba en el navegador: ' + mal.length + ' de ' + pn.length + ' comprobaciones fallan (' + mal.map((p) => p.id).join(', ') + ').'
        : 'Prueba en el navegador: se jugó con teclado y ratón reales y pasó las ' + pn.length + ' comprobaciones; ' + v.capturas.length + ' capturas guardadas.',
        'informe', { intento: etiqueta, fase: 'navegador', pruebas: pn, capturas: v.capturas.map(urlDe), erroresConsola: v.erroresConsola });
    } else {
      noEjecutada('probar_juego', nav.motivo);
      emitir('probar', 'NO se pudo probar el juego en el navegador (' + nav.motivo + '). Ese paso queda sin comprobar.', 'informe',
        { intento: etiqueta, fase: 'navegador', pruebas: [v.pruebas[v.pruebas.length - 1]], capturas: [], no_ejecutadas: ['probar_juego'] });
    }
    if (bloqueantesFallidas().length || !conEvaluador) { guardarInforme(); return v; }

    // Paso 6: Evaluador (contexto nuevo: no recibe ni el pedido ni lo que dijo el Diseñador)
    if (msParaModelo() < 5000 && !simulado) {
      emitir('evaluar', 'No quedó tiempo para la revisión de contenido con el modelo; ese paso queda sin hacer.', 'hallazgos', { intento: etiqueta, hallazgos: [], ejecutado: false });
    } else {
      try {
        const ev = await evaluar({ contrato, textoVisible: v.textoVisible || R.textosDeSpec(spec), informe: { pruebas: v.pruebas, mediciones: v.mediciones }, capturas: v.capturas },
          { limiteMs: msParaModelo(), alReintento });
        sumarUso('evaluar', ev);
        v.hallazgos = ev.hallazgos;
        v.evaluado = !ev.simulado;
        const graves = ev.hallazgos.filter((h) => h.gravedad === 'grave').length;
        emitir('evaluar', ev.simulado
          ? 'Revisión de contenido: NO se hizo, porque no hay modelo. Nadie leyó los textos ni miró las capturas; solo valen las pruebas de código.'
          : 'Revisando el contenido: ' + (ev.hallazgos.length ? ev.hallazgos.length + ' observación(es), ' + graves + ' grave(s).' : 'sin observaciones de exactitud ni de claridad.') +
            (ev.imagenes_enviadas ? ' Miró ' + ev.imagenes_enviadas + ' capturas.' : ' Sin capturas (este proveedor no recibe imágenes).'),
          'hallazgos', { intento: etiqueta, hallazgos: ev.hallazgos, resumen: ev.resumen, ejecutado: !ev.simulado, imagenes_enviadas: ev.imagenes_enviadas, modelo: modeloDe(ev) });
      } catch (e) {
        emitir('evaluar', 'La revisión de contenido NO se pudo hacer (' + e.message + '). Ese paso queda sin hacer.', 'hallazgos', { intento: etiqueta, hallazgos: [], ejecutado: false });
      }
    }
    guardarInforme();
    return v;
  }

  // Clasificación de una versión ya probada
  const fallidasBloq = (v) => v.pruebas.filter((p) => !p.pasa && p.bloqueante);
  const gravesContenido = (v) => v.hallazgos.filter((h) => h.gravedad === 'grave' && h.categoria !== 'visual'); // lo visual no bloquea solo
  const entregable = (v) => !!v.rutaHtml && fallidasBloq(v).length === 0;
  const limpia = (v) => entregable(v) && gravesContenido(v).length === 0;
  const puntaje = (v) => gravesContenido(v).length * 1000 + v.no_ejecutadas.length * 100 + v.pruebas.filter((p) => !p.pasa && !p.no_ejecutada).length * 10 + v.hallazgos.length;
  const mejorDe = (lista) => lista.slice().sort((a, b) => puntaje(a) - puntaje(b) || (b.etiqueta - a.etiqueta))[0] || null;

  function pruebasParaReparar(v) {
    const recorte = (p) => ({ id: p.id, bloqueante: p.bloqueante, esperado: p.esperado, medido: p.medido, detalle: p.detalle });
    const bloq = fallidasBloq(v).filter((p) => !p.no_ejecutada).map(recorte);
    if (bloq.length) return bloq; // primero lo que impide entregar
    const deContenido = v.hallazgos.filter((h) => h.gravedad === 'grave').map((h) => ({ id: 'evaluador_' + h.id, bloqueante: h.categoria !== 'visual', esperado: h.sugerencia, medido: h.evidencia, detalle: 'Hallazgo ' + h.categoria + ' del evaluador' }));
    const menores = v.pruebas.filter((p) => !p.pasa && !p.bloqueante && !p.no_ejecutada).map(recorte);
    return deContenido.concat(menores);
  }

  let contrato = null;
  const versiones = [];
  let elegida = null; let respaldo = false; let nota = ''; let intentos = 0;

  async function terminarConError(texto, detalle) {
    emitir('error', texto, undefined, detalle);
    const resultado = {
      id, pedido: String(pedido), estado: 'error', resultados:{generacion:!!elegida,archivo:false,publicacion:false}, url_jugar: null, url_descarga: null, qr_data_url: null,
      titulo: (contrato && contrato.titulo_sugerido) || '', mecanica: (contrato && contrato.mecanica) || null, respaldo: false,
      nota: texto, intentos, informe: { pruebas: versiones.length ? versiones[versiones.length - 1].pruebas : [] }, capturas: [],
      segundos: Math.round((Date.now() - inicio) / 100) / 10, uso, proveedor: proveedor.info().proveedor, modelo: proveedor.info().modelo, simulado
    };
    escribir('resultado.json', resultado);
    return resultado;
  }

  try {
    // ---------------------------------------------------------------- Paso 1: Planificador
    let planFallo = null;
    try {
      const plan = await planificar(pedido, { limiteMs: msParaModelo(), alReintento });
      sumarUso('planificar', plan);
      contrato = plan.contrato;
      escribir('contrato.json', contrato);
      emitir('planificar', 'Preparando el reto: ' + (contrato.objetivo_aprendizaje || 'objetivo por definir') + ' (' + (contrato.grado || 'grado sin indicar') +
        '). Mecánica elegida: ' + contrato.mecanica + '.', 'contrato', Object.assign({}, contrato, { modelo: modeloDe(plan) }));
    } catch (e) {
      planFallo = e;
    }
    if (planFallo) {
      // Sin Planificador no hay juego a medida. Se elige mecánica por palabras clave (código, sin modelo) y se va al respaldo.
      const e = proveedor.elegirMecanicaPorPalabras(pedido);
      if (!e.nombre || !R.ejemploDe(e.nombre)) {
        return await terminarConError('No pude preparar el reto: ' + planFallo.message + '. Tampoco hay una versión de respaldo disponible' + (e.nombre ? ' para ' + e.nombre : '') + '.', { error: planFallo.message });
      }
      contrato = { pedido_original: String(pedido), mecanica: e.nombre, por_que_mecanica: 'Elegida por código, sin modelo: ' + e.motivo, grado: proveedor.gradoDelPedido(pedido) || '', sin_planificador: true, error_planificador: planFallo.message };
      escribir('contrato.json', contrato);
      emitir('planificar', 'El Planificador NO respondió (' + planFallo.message + '). Sin modelo, elegí la mecánica ' + e.nombre + ' por las palabras del pedido y paso a la versión de respaldo.', 'contrato', contrato);
    }

    // ---------------------------------------------------------------- Pasos 2 a 7: generar, probar y reparar
    let reparacion = null;
    let motivoCorte = planFallo ? 'el Planificador no respondió' : '';
    for (let n = 1; !planFallo && n <= 1 + MAX_REPARACIONES; n++) {
      if (!simulado && msParaModelo() < 8000) { motivoCorte = 'se acabó el tiempo (tope de ' + Math.round(topeMs / 60000) + ' min)'; break; }
      const etapa = reparacion ? 'reparar' : 'disenar';
      let dis;
      try {
        dis = await disenar({ contrato, pedido, reparacion }, { limiteMs: msParaModelo(), alReintento });
      } catch (e) {
        motivoCorte = 'el Diseñador no respondió (' + e.message + ')';
        emitir(etapa, 'El Diseñador NO entregó una configuración: ' + e.message, undefined, { intento: n, error: e.message });
        break;
      }
      intentos = n;
      sumarUso(etapa, dis);
      escribir('spec-' + n + '.json', dis.spec);
      emitir(etapa, (reparacion
        ? 'Corrigiendo un detalle (reparación ' + (n - 1) + ' de ' + MAX_REPARACIONES + '): el Diseñador recibió solo ' + reparacion.pruebasFallidas.length + ' prueba(s) fallida(s) y la versión anterior.'
        : 'Construyendo el juego: «' + (dis.spec.titulo || 'sin título') + '».') + (dis.nota ? ' [' + dis.nota + ']' : ''),
        'spec', { intento: n, spec: dis.spec, enviado_al_disenador: reparacion ? { pruebas_fallidas: reparacion.pruebasFallidas, spec_base: 'spec-' + reparacion.base + '.json' } : undefined,
          defecto_intencional: dis.defecto_intencional || undefined, modelo: modeloDe(dis) });

      const v = await probarVersion(dis.spec, n, { conEvaluador: true, contrato });
      versiones.push(v);

      // Paso 7: decidir
      if (limpia(v)) {
        elegida = v;
        emitir('decidir', 'Decisión: entregar la versión ' + n + '. Pasa todas las pruebas bloqueantes' +
          (v.evaluado ? ' y el evaluador no encontró errores graves.' : '.') +
          (v.pruebas.some((p) => !p.pasa && !p.no_ejecutada) ? ' Queda sin pasar, sin ser bloqueante: ' + v.pruebas.filter((p) => !p.pasa && !p.no_ejecutada).map((p) => p.id).join(', ') + '.' : '') +
          (v.no_ejecutadas.length ? ' Atención: quedó sin ejecutar ' + v.no_ejecutadas.join(', ') + '.' : ''),
          'decision', { decision: 'entregar', intento: n, version: n, no_ejecutadas: v.no_ejecutadas });
        break;
      }
      const candidatas = versiones.filter(entregable);
      const quedanReparaciones = n < 1 + MAX_REPARACIONES;
      const hayTiempo = simulado || msParaModelo() >= 8000;
      const motivos = fallidasBloq(v).map((p) => p.id + ' (esperado: ' + JSON.stringify(p.esperado) + ', medido: ' + JSON.stringify(p.medido) + ')')
        .concat(gravesContenido(v).map((h) => 'evaluador: ' + h.id));
      const faltaHerramienta = fallidasBloq(v).some((p) => p.no_ejecutada);
      if (faltaHerramienta) { motivoCorte = 'falta una herramienta imprescindible (' + v.no_ejecutadas.join(', ') + '); reparar la configuración no lo arregla'; }
      if (!quedanReparaciones) motivoCorte = motivoCorte || 'se agotaron las ' + MAX_REPARACIONES + ' reparaciones';
      if (!hayTiempo) motivoCorte = motivoCorte || 'se acabó el tiempo (tope de ' + Math.round(topeMs / 60000) + ' min)';
      if (motivoCorte) {
        emitir('decidir', 'Decisión: no seguir reparando; ' + motivoCorte + '. La versión ' + n + ' no se entrega tal cual: ' + (motivos.join('; ') || 'tiene observaciones') + '.',
          'decision', { decision: 'parar', intento: n, version: n, motivos });
        break;
      }
      // Reparar: sobre la versión actual, o sobre la mejor anterior si esta rompió algo que ya pasaba.
      const mejorAnterior = mejorDe(candidatas.filter((c) => c !== v));
      const base = (!entregable(v) && mejorAnterior) ? mejorAnterior : v;
      reparacion = { specAnterior: base.spec, pruebasFallidas: pruebasParaReparar(base), base: base.etiqueta };
      emitir('decidir', 'Decisión: reparar. La versión ' + n + ' no se puede entregar: ' + (motivos.join('; ') || 'tiene observaciones') + '.' +
        (base !== v ? ' Esta corrección rompió algo que ya pasaba: se repara sobre la versión ' + base.etiqueta + '.' : '') +
        ' Se envían al Diseñador solo las pruebas fallidas.',
        'decision', { decision: 'reparar', intento: n, version: n, base: base.etiqueta, motivos, pruebas_fallidas: reparacion.pruebasFallidas });
    }

    // Sin versión limpia: la mejor anterior que pase las bloqueantes y sin errores graves de exactitud; si no, respaldo.
    if (!elegida) {
      const aptas = versiones.filter((v) => entregable(v) && !v.hallazgos.some((h) => h.gravedad === 'grave' && h.categoria === 'exactitud'));
      const mejor = mejorDe(aptas);
      if (mejor) {
        elegida = mejor;
        nota = 'Te entrego la versión ' + mejor.etiqueta + ', la mejor que pasó todas las pruebas. Quedaron observaciones de claridad sin resolver; revísalas en el informe.';
        emitir('decidir', 'Decisión: entregar la versión ' + mejor.etiqueta + ' (la mejor que pasa las bloqueantes, no necesariamente la última).', 'decision',
          { decision: 'entregar', mejor_anterior: true, intento: mejor.etiqueta, version: mejor.etiqueta, puntajes: versiones.map((v) => ({ version: v.etiqueta, entregable: entregable(v), puntaje: puntaje(v) })) });
      }
    }
    if (!elegida && versiones.length && fallidasBloq(versiones[versiones.length - 1]).some((p) => p.no_ejecutada)) {
      // Falta una herramienta imprescindible: el respaldo tampoco se podría comprobar, así que no se entrega nada.
      const ult = versiones[versiones.length - 1];
      return await terminarConError('No puedo entregar el juego porque no se pudo ejecutar ' + ult.no_ejecutadas.join(', ') + ': ' +
        ult.pruebas.filter((p) => p.no_ejecutada).map((p) => p.detalle).join('; ') + '. Sin esa comprobación no doy nada por aprobado.', { no_ejecutadas: ult.no_ejecutadas });
    }
    if (!elegida) {
      const ej = R.ejemploDe(contrato.mecanica);
      if (!ej) return await terminarConError('No logré un juego que pase las pruebas y no hay versión de respaldo para la mecánica ' + contrato.mecanica + '.', { motivo: motivoCorte });
      emitir('decidir', 'Decisión: usar la versión de respaldo (specs/' + ej.archivo + '). ' + (motivoCorte ? 'Motivo: ' + motivoCorte + '.' : 'Ninguna versión a medida pasó las pruebas bloqueantes.'),
        'decision', { decision: 'respaldo', motivo: motivoCorte, spec_respaldo: 'specs/' + ej.archivo });
      escribir('spec-respaldo.json', ej.spec);
      const vr = await probarVersion(R.clonar(ej.spec), 'respaldo', { conEvaluador: false, contrato });
      versiones.push(vr);
      if (!entregable(vr)) {
        return await terminarConError('No puedo entregar ningún juego: ni la versión de respaldo pasó las pruebas (' +
          fallidasBloq(vr).map((p) => p.id + (p.no_ejecutada ? ': ' + p.detalle : '')).join('; ') + ').', { pruebas: vr.pruebas });
      }
      elegida = vr; respaldo = true; nota = NOTA_RESPALDO;
    }
    if (elegida.no_ejecutadas.length) {
      nota = (nota ? nota + ' ' : '') + 'Atención: no se pudo ejecutar ' + elegida.no_ejecutadas.join(', ') + '; esa comprobación quedó sin hacer.';
    }
    if (contrato && contrato.sin_coincidencia_con_pedido) nota = (nota ? nota + ' ' : '') + 'Atención: sin modelo no pude relacionar tu pedido con un tema disponible; este juego puede ser de otro tema.';
    {
      const menores = elegida.pruebas.filter((p) => !p.pasa && !p.no_ejecutada);
      if (menores.length) nota = (nota ? nota + ' ' : '') + 'Quedó sin pasar ' + menores.length + ' prueba(s) no bloqueante(s): ' + menores.map((p) => p.id).join(', ') + '.';
    }
    if (simulado) nota = (nota ? nota + ' ' : '') + 'Hecho en ' + proveedor.MARCA_SIMULADO + ': el juego sale de la spec de ejemplo y nadie revisó el contenido.';
    escribir('spec.json', elegida.spec);

    // ---------------------------------------------------------------- Paso 8: publicar
    const titulo = elegida.spec.titulo || (contrato && contrato.titulo_sugerido) || 'Juego';
    let urlJugar = urlDe(elegida.rutaHtml);
    let urlDescarga = urlDe(elegida.rutaHtml) + '?descargar=1';
    let qr = null; let publicacion = { modo: 'sin_publicar' };
    let rutaVerificar = elegida.rutaHtml;
    const pub = await usar('publicar', [{ id, rutaHtml: elegida.rutaHtml, slug: slugDe(titulo), demo: op.demo }], Math.max(30000, Math.min(120000, limite - Date.now())));
    if (pub.ok && pub.r.url) {
      urlJugar = pub.r.url; urlDescarga = pub.r.url_descarga || urlDescarga; qr = pub.r.qr_data_url || null;
      publicacion = { modo: pub.r.modo || 'local', ms: pub.r.ms, url: pub.r.url };
      const copia = path.join(R.RAIZ, 'public', 'juegos', id, 'index.html');
      if (fs.existsSync(copia)) rutaVerificar = copia;
      emitir('publicar', (publicacion.modo === 'local' ? 'Publicado en esta computadora (modo local, sin Firebase): ' : 'Publicado en internet: ') + urlJugar, 'publicacion',
        { url: urlJugar, url_descarga: urlDescarga, modo: publicacion.modo, qr_data_url: qr, ms: pub.r.ms });
    } else {
      const motivo = pub.ok ? 'publicar no devolvió una URL' : pub.motivo;
      nota = (nota ? nota + ' ' : '') + 'No se pudo publicar el enlace; el archivo del juego sí está listo para descargar.';
      emitir('publicar', 'NO se pudo publicar (' + motivo + '). El archivo del juego queda en ' + urlJugar + '.', 'publicacion',
        { url: urlJugar, url_descarga: urlDescarga, modo: 'sin_publicar', qr_data_url: null, publicado: false, motivo });
    }

    // ---------------------------------------------------------------- Paso 9: verificar la entrega (contexto limpio, sin red)
    let entrega = { ejecutada: false, pasa: null, pruebas: [] };
    const hayServidor = publicacion.modo === 'firebase' || publicacion.modo === 'vercel' || process.env.JUEGOS_SERVIDOR_ACTIVO === '1';
    const urlAVerificar = (pub.ok && pub.r.url && hayServidor) ? pub.r.url : undefined;
    const ver = await usar('verificar_entrega', [{ rutaHtml: rutaVerificar, url: urlAVerificar }], 90000);
    if (ver.ok) {
      entrega = { ejecutada: true, pasa: ver.r.pasa === true, pruebas: ver.r.pruebas, url_verificada: urlAVerificar || null };
      const mal = entrega.pruebas.filter((p) => !p.pasa);
      emitir('verificar', (entrega.pasa
        ? 'Entrega verificada: el archivo abre y se juega sin internet' + (urlAVerificar ? ', y el enlace responde.' : '.')
        : 'La verificación de entrega encontró ' + mal.length + ' problema(s): ' + mal.map((p) => p.id).join(', ') + '.') +
        (urlAVerificar ? '' : (pub.ok && pub.r.url ? ' El enlace local no se comprobó porque el servidor web no está en marcha en esta ejecución.' : '')),
        'informe', { fase: 'entrega', pruebas: entrega.pruebas, url_verificada: urlAVerificar || null });
      if (!entrega.pasa) nota = (nota ? nota + ' ' : '') + 'Atención: la verificación final de la entrega encontró problemas; revisa el informe antes de usarlo en clase.';
    } else {
      emitir('verificar', 'NO se pudo verificar la entrega (' + ver.motivo + '). Ese paso queda sin comprobar.', 'informe',
        { fase: 'entrega', pruebas: [pruebaNoEjecutada('verificar_entrega', ver.motivo)], no_ejecutadas: ['verificar_entrega'] });
      nota = (nota ? nota + ' ' : '') + 'La verificación final de la entrega no se pudo ejecutar.';
    }

    // ---------------------------------------------------------------- Listo
    const pruebasFinales = elegida.pruebas.concat(entrega.ejecutada ? entrega.pruebas : [pruebaNoEjecutada('verificar_entrega', ver.motivo || '')]);
    const archivoOK=ver.ok&&ver.r.archivo===true&&!entrega.pruebas.some(c=>c.id==='contrato_invalido');
    if(!archivoOK)return terminarConError('Falló la verificación del archivo offline.',{pruebas:pruebasFinales});
    const publicado=!pub.ok?false:urlAVerificar?ver.r.publicacion===true&&entrega.pasa:null;
    if(publicado===false){
      urlJugar=null;qr=null;urlDescarga=op.demo?null:urlDe(elegida.rutaHtml)+'?descargar=1';
      publicacion={modo:'sin_publicar'};
    }
    const info = proveedor.info();
    const resultado = {
      id, pedido: String(pedido), estado: 'listo',
      url_jugar: urlJugar, url_descarga: urlDescarga, qr_data_url: qr,
      titulo, mecanica: elegida.spec.mecanica, respaldo, nota, intentos,
      informe: { pruebas: pruebasFinales, mediciones: elegida.mediciones, hallazgos: elegida.hallazgos, no_ejecutadas: elegida.no_ejecutadas.concat(entrega.ejecutada ? [] : ['verificar_entrega']) },
      capturas: elegida.capturas.map(urlDe),
      segundos: Math.round((Date.now() - inicio) / 100) / 10,
      uso,
      // extras fuera del contrato (no estorban a quien no los lea)
      version_entregada: elegida.etiqueta, proveedor: info.proveedor, modelo: info.modelo, simulado, llamadas_a_modelo: llamadasModelo,
      revisado_por_modelo: elegida.evaluado, publicacion, entrega_verificada: archivoOK && publicado!==false, resultados:{generacion:true,archivo:archivoOK,publicacion:publicado},
      archivo_local: urlDe(elegida.rutaHtml), carpeta: urlDe(dir)
    };
    escribir('resultado.json', resultado);
    emitir('listo', (respaldo ? NOTA_RESPALDO + '.' : '¡Listo! «' + titulo + '» ya se puede jugar.') + ' Tardó ' + resultado.segundos + ' s.', undefined,
      { url_jugar: urlJugar, url_descarga: urlDescarga, respaldo, intentos, version_entregada: elegida.etiqueta, segundos: resultado.segundos, uso, nota });
    return resultado;
  } catch (e) {
    return await terminarConError('Ocurrió un error inesperado y no se entregó ningún juego: ' + (e && e.message ? e.message : String(e)), { error: e && e.stack ? e.stack : String(e) });
  }
}

// ------------------------------------------------------------------------------------------------------------------
// CLI
// ------------------------------------------------------------------------------------------------------------------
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
