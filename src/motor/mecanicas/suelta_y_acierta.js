// Mecánica «Suelta y acierta»: caída libre medida con Planck (metros y segundos).
// Fase 1: predicción con dos objetos de masas distintas. Fase 2: soltar una caja sobre un carrito en cada mundo.
// Lógica pura y determinista: sin DOM, sin Date.now(), sin Math.random(). Solo `dibujar` toca el lienzo.
(function (raiz) {
  'use strict';

  const DT = 1 / 60;
  const ANCHO = 960, ALTO = 540, SUELO_Y = 450, ALTO_UTIL = 390;
  const CARRITO_ANCHO = 3.0, CARRITO_ALTO = 1.2, CAJA_LADO = 1.0, OBJETO_LADO = 1.4;
  const PASOS_RESULTADO = 110, PASOS_BLOQUEO = 14;
  const HOJA_RESPALDO = { tierra: 9.8, luna: 1.62 };
  const BOTONES_PRED = [
    { x: 30, y: 462, w: 290, h: 66 }, { x: 335, y: 462, w: 290, h: 66 }, { x: 640, y: 462, w: 290, h: 66 }
  ];
  const BOTON_CENTRAL = { x: 320, y: 462, w: 320, h: 66 };
  const ELECCIONES = ['a', 'a_la_vez', 'b'];

  const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const num = (n, d) => Number(n).toFixed(d == null ? 2 : d).replace('.', ',');
  const esNum = (x) => typeof x === 'number' && isFinite(x);
  const tCaida = (h, g) => Math.sqrt(2 * h / g);
  const prueba = (id, pasa, bloqueante, esperado, medido, detalle) => ({ id, pasa: !!pasa, bloqueante: !!bloqueante, esperado, medido, detalle: detalle || '' });

  // Hoja de datos: en Node se lee datos/hoja-gravedad.json; en el navegador se usa la copia incrustada.
  function cargarHoja() {
    const g = Object.assign({}, HOJA_RESPALDO);
    let origen = 'copia incrustada en la mecánica';
    try {
      if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
        const h = require('../../../datos/hoja-gravedad.json');
        for (const x of h.hechos || []) if (x.mundo && esNum(x.valor) && x.unidad === 'm/s²') g[norm(x.mundo)] = x.valor;
        origen = 'datos/hoja-gravedad.json';
      }
    } catch (e) { /* sin hoja en disco: queda la copia incrustada */ }
    return { g, origen };
  }

  // Adaptador de física. Con Planck: cuerpos dinámicos con masa real y carrito cinemático. Sin Planck: Euler semiimplícito equivalente.
  function crearFisica(pl, g) {
    if (pl && pl.World) {
      const w = new pl.World({ gravity: new pl.Vec2(0, -g), allowSleep: false });
      return {
        motor: 'planck',
        dinamico(x, y, masa, lado) {
          const b = w.createBody({ type: 'dynamic', position: new pl.Vec2(x, y), fixedRotation: true, allowSleep: false });
          b.createFixture({ shape: new pl.Box(lado / 2, lado / 2), density: masa / (lado * lado), isSensor: true });
          return { x: () => b.getPosition().x, y: () => b.getPosition().y, masa: () => b.getMass(), quitar() { w.destroyBody(b); } };
        },
        cinematico(x, y, vx) {
          const b = w.createBody({ type: 'kinematic', position: new pl.Vec2(x, y), allowSleep: false });
          b.setLinearVelocity(new pl.Vec2(vx, 0));
          return {
            x: () => b.getPosition().x,
            velocidad(v) { b.setLinearVelocity(new pl.Vec2(v, 0)); },
            mover(nx) { b.setTransform(new pl.Vec2(nx, y), 0); }
          };
        },
        paso() { w.step(DT); }
      };
    }
    const cuerpos = [];
    return {
      motor: 'respaldo',
      dinamico(x, y, masa) {
        const c = { x, y, vx: 0, vy: 0, masa, din: true, vivo: true }; cuerpos.push(c);
        return { x: () => c.x, y: () => c.y, masa: () => c.masa, quitar() { c.vivo = false; } };
      },
      cinematico(x, y, vx) {
        const c = { x, y, vx, vy: 0, din: false, vivo: true }; cuerpos.push(c);
        return { x: () => c.x, velocidad(v) { c.vx = v; }, mover(nx) { c.x = nx; } };
      },
      paso() { for (const c of cuerpos) { if (!c.vivo) continue; if (c.din) c.vy -= g * DT; c.x += c.vx * DT; c.y += c.vy * DT; } }
    };
  }

  const PROP_TEXTO = (descripcion) => ({ type: 'string', description: descripcion });
  const esquema = {
    type: 'object',
    description: 'Spec del juego «Suelta y acierta» (caída libre). Todas las distancias en metros, tiempos en segundos.',
    properties: {
      mecanica: { type: 'string', enum: ['suelta_y_acierta'] },
      titulo: PROP_TEXTO('Título corto del juego'),
      grado: PROP_TEXTO('Grado escolar, por ejemplo «4.º de primaria»'),
      objetivo: PROP_TEXTO('Qué aprende el alumno, en una oración'),
      instrucciones: PROP_TEXTO('Cómo se juega, en lenguaje para niños'),
      mensajes: {
        type: 'object',
        properties: { victoria: PROP_TEXTO('Mensaje al ganar'), derrota: PROP_TEXTO('Mensaje al perder, que anime a reintentar') },
        required: ['victoria', 'derrota']
      },
      arte: {
        type: 'object',
        properties: {
          paleta: {
            type: 'object',
            properties: { fondo: PROP_TEXTO('Color hexadecimal #rrggbb'), primario: PROP_TEXTO('Color hexadecimal'), acento: PROP_TEXTO('Color hexadecimal'), texto: PROP_TEXTO('Color hexadecimal') },
            required: ['fondo', 'primario', 'acento', 'texto']
          },
          sprites: {
            type: 'object',
            description: 'SVG opcionales (cadena <svg viewBox="0 0 100 100">…</svg>; el carrito usa viewBox 0 0 250 100). Sin scripts ni imágenes externas.',
            properties: { caja: PROP_TEXTO('SVG de la caja'), carrito: PROP_TEXTO('SVG del carrito, proporción 2,5:1'), objeto_a: PROP_TEXTO('SVG del objeto A'), objeto_b: PROP_TEXTO('SVG del objeto B') }
          }
        },
        required: ['paleta']
      },
      fuentes: {
        type: 'array', minItems: 1, maxItems: 8,
        items: {
          type: 'object',
          properties: { dato: PROP_TEXTO('Hecho citado'), valor: PROP_TEXTO('Valor con unidad'), fuente: PROP_TEXTO('Nombre de la fuente'), url: PROP_TEXTO('URL de la fuente') },
          required: ['dato', 'valor', 'fuente', 'url']
        }
      },
      px_por_metro: { type: 'number', minimum: 20, maximum: 60, description: 'Escala: píxeles del lienzo por metro. Con 40, el lienzo mide 24 m de ancho' },
      prediccion: {
        type: 'object',
        description: 'Fase 1: dos objetos de masas distintas caen sin aire; el alumno predice cuál llega primero',
        properties: {
          mundo: PROP_TEXTO('Mundo sin aire donde ocurre, por ejemplo «Luna»'),
          g: { type: 'number', minimum: 0.5, maximum: 30, description: 'Gravedad del mundo en m/s²; debe coincidir con la hoja de datos (Tierra 9.8, Luna 1.62)' },
          altura_m: { type: 'number', minimum: 1, maximum: 15, description: 'Altura de caída. Debe cumplir (altura_m + 1.4) × px_por_metro ≤ 390' },
          pregunta: PROP_TEXTO('Pregunta de predicción'),
          objeto_a_nombre: PROP_TEXTO('Nombre con artículo, por ejemplo «El martillo»'),
          objeto_a_masa_kg: { type: 'number', minimum: 0.01, maximum: 1000 },
          objeto_b_nombre: PROP_TEXTO('Nombre con artículo, por ejemplo «La pluma»'),
          objeto_b_masa_kg: { type: 'number', minimum: 0.01, maximum: 1000 },
          explicacion_acierto: PROP_TEXTO('Texto si predijo «a la vez»'),
          explicacion_error: PROP_TEXTO('Texto si predijo otra cosa; invita a intentarlo otra vez')
        },
        required: ['mundo', 'g', 'altura_m', 'pregunta', 'objeto_a_nombre', 'objeto_a_masa_kg', 'objeto_b_nombre', 'objeto_b_masa_kg', 'explicacion_acierto', 'explicacion_error']
      },
      niveles: {
        type: 'array', minItems: 1, maxItems: 6,
        description: 'Fase 2: un nivel por mundo. El carrito parte de carrito_x_inicial_m y avanza hacia la derecha',
        items: {
          type: 'object',
          properties: {
            mundo: PROP_TEXTO('«Tierra», «Luna» u otro mundo'),
            g: { type: 'number', minimum: 0.5, maximum: 30, description: 'Gravedad en m/s² (Tierra 9.8, Luna 1.62)' },
            altura_m: { type: 'number', minimum: 2, maximum: 15, description: 'Altura de la caja sobre el carrito. Debe cumplir (altura_m + 2.2) × px_por_metro ≤ 390' },
            caja_x_m: { type: 'number', minimum: 4, maximum: 46, description: 'Posición horizontal de la caja' },
            carrito_x_inicial_m: { type: 'number', minimum: 1.5, maximum: 20, description: 'Posición inicial del centro del carrito' },
            carrito_velocidad_ms: { type: 'number', minimum: 0.5, maximum: 8, description: 'Velocidad del carrito. El carrito debe tardar en llegar bajo la caja al menos √(2·altura/g) + 0.5 s' },
            masa_caja_kg: { type: 'number', minimum: 0.1, maximum: 100 },
            intentos: { type: 'integer', minimum: 1, maximum: 10 },
            aciertos_necesarios: { type: 'integer', minimum: 1, maximum: 10, description: 'No mayor que intentos' },
            texto: PROP_TEXTO('Presentación del nivel para el alumno'),
            pista: PROP_TEXTO('Pista que aparece al fallar')
          },
          required: ['mundo', 'g', 'altura_m', 'caja_x_m', 'carrito_x_inicial_m', 'carrito_velocidad_ms', 'masa_caja_kg', 'intentos', 'aciertos_necesarios', 'texto', 'pista']
        }
      },
      retroalimentacion: {
        type: 'object',
        properties: { acierto: PROP_TEXTO('Al acertar'), pronto: PROP_TEXTO('Si soltó demasiado pronto'), tarde: PROP_TEXTO('Si soltó demasiado tarde') },
        required: ['acierto', 'pronto', 'tarde']
      }
    },
    required: ['mecanica', 'titulo', 'grado', 'objetivo', 'instrucciones', 'mensajes', 'arte', 'fuentes', 'px_por_metro', 'prediccion', 'niveles', 'retroalimentacion']
  };

  function tolerancia() { return CARRITO_ANCHO / 2 - CAJA_LADO / 4; }

  function validar(spec) {
    const r = [];
    const s = spec || {};
    const P = s.prediccion || {}, N = Array.isArray(s.niveles) ? s.niveles : [], R = s.retroalimentacion || {}, Mj = s.mensajes || {};
    const hoja = cargarHoja();
    r.push(prueba('mecanica', s.mecanica === 'suelta_y_acierta', true, 'suelta_y_acierta', s.mecanica));

    const textos = {
      titulo: s.titulo, objetivo: s.objetivo, instrucciones: s.instrucciones, 'mensajes.victoria': Mj.victoria, 'mensajes.derrota': Mj.derrota,
      'prediccion.pregunta': P.pregunta, 'prediccion.objeto_a_nombre': P.objeto_a_nombre, 'prediccion.objeto_b_nombre': P.objeto_b_nombre,
      'prediccion.explicacion_acierto': P.explicacion_acierto, 'prediccion.explicacion_error': P.explicacion_error,
      'retroalimentacion.acierto': R.acierto, 'retroalimentacion.pronto': R.pronto, 'retroalimentacion.tarde': R.tarde
    };
    N.forEach((n, i) => { textos['niveles[' + i + '].texto'] = n && n.texto; textos['niveles[' + i + '].pista'] = n && n.pista; textos['niveles[' + i + '].mundo'] = n && n.mundo; });
    const vacios = Object.keys(textos).filter((k) => typeof textos[k] !== 'string' || !textos[k].trim());
    r.push(prueba('textos_no_vacios', vacios.length === 0, true, 'todos los textos escritos', vacios.length ? 'faltan: ' + vacios.join(', ') : 'completos'));

    const ppm = s.px_por_metro;
    const ppmOk = esNum(ppm) && ppm >= 20 && ppm <= 60;
    r.push(prueba('escala_px_por_metro', ppmOk, true, 'entre 20 y 60 px por metro', ppm));
    const anchoM = ppmOk ? ANCHO / ppm : 24;

    const fuentes = Array.isArray(s.fuentes) ? s.fuentes : [];
    const fOk = fuentes.length > 0 && fuentes.every((f) => f && f.dato && f.fuente && /^https?:\/\//.test(f.url || ''));
    r.push(prueba('fuentes_con_url', fOk, true, 'al menos una fuente, todas con dato, nombre y URL', fuentes.length + ' fuente(s)'));

    // Predicción
    const mA = P.objeto_a_masa_kg, mB = P.objeto_b_masa_kg;
    r.push(prueba('prediccion_masas_distintas', esNum(mA) && esNum(mB) && mA > 0 && mB > 0 && mA !== mB, true, 'dos masas positivas y distintas', mA + ' kg y ' + mB + ' kg'));
    const hP = P.altura_m, gP = P.g;
    const pOk = esNum(hP) && esNum(gP) && gP >= 0.5 && gP <= 30 && hP >= 1 && ppmOk && (hP + OBJETO_LADO) * ppm <= ALTO_UTIL;
    r.push(prueba('prediccion_rangos', pOk, true, 'g entre 0,5 y 30; altura ≥ 1 m y (altura + 1,4) × px_por_metro ≤ ' + ALTO_UTIL, 'g=' + gP + ', altura=' + hP + ' m, px_por_metro=' + ppm));
    r.push(pruebaHoja('prediccion_g_hoja', P.mundo, gP, hoja));

    r.push(prueba('cantidad_niveles', N.length >= 1 && N.length <= 6, true, 'entre 1 y 6 niveles', N.length));
    N.forEach((n, i) => {
      const k = i + 1; n = n || {};
      const fallos = [];
      if (!(esNum(n.g) && n.g >= 0.5 && n.g <= 30)) fallos.push('g fuera de 0,5–30');
      if (!(esNum(n.altura_m) && n.altura_m >= 2)) fallos.push('altura menor que 2 m');
      else if (ppmOk && (n.altura_m + CARRITO_ALTO + CAJA_LADO) * ppm > ALTO_UTIL) fallos.push('la altura no cabe en pantalla (máx. ' + num(ALTO_UTIL / ppm - CARRITO_ALTO - CAJA_LADO, 2) + ' m)');
      if (!(esNum(n.carrito_velocidad_ms) && n.carrito_velocidad_ms >= 0.5 && n.carrito_velocidad_ms <= 8)) fallos.push('velocidad fuera de 0,5–8 m/s');
      if (!(esNum(n.carrito_x_inicial_m) && n.carrito_x_inicial_m >= CARRITO_ANCHO / 2)) fallos.push('el carrito empieza fuera de pantalla');
      if (!(esNum(n.caja_x_m) && n.caja_x_m <= anchoM - CARRITO_ANCHO / 2 - 0.5 && n.caja_x_m > (n.carrito_x_inicial_m || 0))) fallos.push('caja_x_m debe estar a la derecha del carrito y antes de ' + num(anchoM - CARRITO_ANCHO / 2 - 0.5, 1) + ' m');
      if (!(esNum(n.masa_caja_kg) && n.masa_caja_kg > 0)) fallos.push('masa de la caja no válida');
      if (!(Number.isInteger(n.intentos) && n.intentos >= 1 && n.intentos <= 10)) fallos.push('intentos fuera de 1–10');
      if (!(Number.isInteger(n.aciertos_necesarios) && n.aciertos_necesarios >= 1 && n.aciertos_necesarios <= n.intentos)) fallos.push('aciertos_necesarios debe estar entre 1 e intentos');
      r.push(prueba('rangos_nivel_' + k, fallos.length === 0, true, 'valores dentro de rango', fallos.length ? fallos.join('; ') : 'en rango'));

      if (esNum(n.g) && n.g > 0 && esNum(n.altura_m) && n.altura_m > 0 && esNum(n.carrito_velocidad_ms) && n.carrito_velocidad_ms > 0 && esNum(n.caja_x_m) && esNum(n.carrito_x_inicial_m)) {
        const tc = tCaida(n.altura_m, n.g), tl = (n.caja_x_m - n.carrito_x_inicial_m) / n.carrito_velocidad_ms;
        const ok = tl >= tc + 0.5 && tl <= 15;
        r.push(prueba('ganable_nivel_' + k, ok, true,
          'el carrito llega bajo la caja entre ' + num(tc + 0.5, 2) + ' s y 15 s después de salir',
          (tl >= tc + 0.5 ? 'alcanzable' : 'no alcanzable') + ': la caja tarda ' + num(tc, 2) + ' s y el carrito llega a los ' + num(tl, 2) + ' s',
          tl < tc + 0.5 ? 'Aleja el punto de partida del carrito o baja su velocidad.' : (tl > 15 ? 'La espera es demasiado larga para un niño.' : '')));
      } else {
        r.push(prueba('ganable_nivel_' + k, false, true, 'datos numéricos para calcular la caída', 'faltan g, altura, velocidad o posiciones'));
      }
      r.push(pruebaHoja('g_hoja_nivel_' + k, n.mundo, n.g, hoja));
    });
    return r;
  }

  function pruebaHoja(id, mundo, g, hoja) {
    const ref = hoja.g[norm(mundo)];
    if (ref == null) return prueba(id, false, false, 'mundo con dato en la hoja (' + Object.keys(hoja.g).join(', ') + ')', String(mundo) + ' con g=' + g, 'No hay dato con fuente para este mundo; solo se comprobó el rango. Fuente: ' + hoja.origen);
    return prueba(id, esNum(g) && Math.abs(g - ref) < 0.005, true, num(ref, 2) + ' m/s² (' + mundo + ')', esNum(g) ? num(g, 2) + ' m/s²' : String(g), 'Hoja: ' + hoja.origen);
  }

  function crear(spec, deps) {
    let pl = (deps && deps.planck) || raiz.planck || null;
    if (!pl && typeof module !== 'undefined' && module.exports && typeof require === 'function') { try { pl = require('planck'); } catch (e) { pl = null; } }
    const ppm = spec.px_por_metro, anchoM = ANCHO / ppm;
    const P = spec.prediccion, N = spec.niveles, R = spec.retroalimentacion || {};
    const tol = tolerancia();

    let fase = 'jugando', etapa = 'predecir', nivelIdx = -1, paso = 0, aciertos = 0, errores = 0, mensaje = P.pregunta;
    let bloqueo = PASOS_BLOQUEO, fisica = null, temporizador = 0, pasosCaida = 0, enCaida = false;
    let seleccion = 1, eleccion = null, prediccionCorrecta = null, intentosPrediccion = 0;
    let objA = null, objB = null; // {cuerpo, y, pasos}
    let carrito = null, carritoX = 0, caja = null, testigo = null, cajaEstado = 'colgada', cajaX = 0, cajaY = 0, desfaseCaja = 0;
    let aciertosNivel = 0, intentosUsados = 0, fallosNivel = 0, ultimo = null;
    const mediciones = { dt: DT, px_por_metro: ppm, motor_fisica: null, prediccion: null, niveles: [] };

    const xA = anchoM / 3, xB = anchoM * 2 / 3;

    function cambiar(nueva, msj) { etapa = nueva; bloqueo = PASOS_BLOQUEO; if (msj != null) mensaje = msj; }

    function prepararPrediccion() {
      fisica = crearFisica(pl, P.g); mediciones.motor_fisica = fisica.motor;
      objA = { cuerpo: null, y: P.altura_m, pasos: null }; objB = { cuerpo: null, y: P.altura_m, pasos: null };
      eleccion = null; enCaida = false; pasosCaida = 0;
    }
    prepararPrediccion();

    function elegir(i) {
      seleccion = i; eleccion = ELECCIONES[i];
      const nombre = i === 0 ? P.objeto_a_nombre : i === 2 ? P.objeto_b_nombre : 'Los dos a la vez';
      cambiar('listo_soltar', 'Tu predicción: ' + nombre + '. Ahora suéltalos para comprobarlo.');
    }

    function soltarPrediccion() {
      const yc = P.altura_m + OBJETO_LADO / 2;
      objA.cuerpo = fisica.dinamico(xA, yc, P.objeto_a_masa_kg, OBJETO_LADO);
      objB.cuerpo = fisica.dinamico(xB, yc, P.objeto_b_masa_kg, OBJETO_LADO);
      pasosCaida = 0; enCaida = true; intentosPrediccion++;
      cambiar('cayendo_prediccion', 'Cayendo…');
    }

    function terminarPrediccion() {
      enCaida = false;
      const teo = tCaida(P.altura_m, P.g);
      const real = objA.pasos === objB.pasos ? 'a_la_vez' : (objA.pasos < objB.pasos ? 'a' : 'b');
      prediccionCorrecta = eleccion === real;
      mediciones.prediccion = {
        mundo: P.mundo, g: P.g, g_mostrado: num(P.g, 2), altura_m: P.altura_m,
        masa_a_kg: P.objeto_a_masa_kg, masa_b_kg: P.objeto_b_masa_kg,
        pasos_a: objA.pasos, pasos_b: objB.pasos, diferencia_pasos: Math.abs(objA.pasos - objB.pasos),
        tiempo_a_s: objA.pasos * DT, tiempo_b_s: objB.pasos * DT,
        teorico_s: teo, teorico_pasos: teo / DT,
        eleccion, resultado_real: real, correcta: prediccionCorrecta, intentos: intentosPrediccion
      };
      if (prediccionCorrecta) aciertos++; else errores++;
      const tiempos = ' ' + P.objeto_a_nombre + ': ' + num(objA.pasos * DT, 2) + ' s. ' + P.objeto_b_nombre + ': ' + num(objB.pasos * DT, 2) + ' s.';
      cambiar('resultado_prediccion', (prediccionCorrecta ? P.explicacion_acierto : P.explicacion_error) + tiempos);
    }

    function iniciarNivel(i) {
      nivelIdx = i; const n = N[i];
      fisica = crearFisica(pl, n.g);
      carrito = fisica.cinematico(n.carrito_x_inicial_m, CARRITO_ALTO / 2, 0); carritoX = n.carrito_x_inicial_m;
      caja = null; testigo = null; cajaEstado = 'colgada'; cajaX = n.caja_x_m; cajaY = CARRITO_ALTO + n.altura_m;
      aciertosNivel = 0; intentosUsados = 0; fallosNivel = 0; ultimo = null; enCaida = false; pasosCaida = 0;
      const teo = tCaida(n.altura_m, n.g);
      mediciones.niveles[i] = {
        nivel: i + 1, mundo: n.mundo, g: n.g, g_mostrado: num(n.g, 2), altura_m: n.altura_m, altura_mostrada: num(n.altura_m, 1),
        masa_caja_kg: n.masa_caja_kg, masa_testigo_kg: masaTestigo(n),
        teorico_s: teo, teorico_pasos: teo / DT,
        pasos_caida: null, tiempo_caida_s: null, pasos_testigo: null, diferencia_pasos_masas: null,
        caidas: 0, aciertos: 0, fallos: 0, carrito_velocidad_ms: n.carrito_velocidad_ms
      };
      cambiar('intro_nivel', n.texto);
    }

    // Segunda masa que cae junto a la caja (invisible) para medir que la masa no cambia el tiempo.
    function masaTestigo(n) {
      const pesada = Math.max(P.objeto_a_masa_kg, P.objeto_b_masa_kg), ligera = Math.min(P.objeto_a_masa_kg, P.objeto_b_masa_kg);
      if (pesada !== n.masa_caja_kg && pesada >= n.masa_caja_kg) return pesada * (pesada < n.masa_caja_kg * 2 ? 10 : 1);
      if (ligera !== n.masa_caja_kg) return ligera;
      return n.masa_caja_kg * 10;
    }

    function prepararIntento() {
      const n = N[nivelIdx];
      carrito.mover(n.carrito_x_inicial_m); carrito.velocidad(n.carrito_velocidad_ms); carritoX = n.carrito_x_inicial_m;
      cajaEstado = 'colgada'; cajaX = n.caja_x_m; cajaY = CARRITO_ALTO + n.altura_m; caja = null; testigo = null; enCaida = false; pasosCaida = 0;
      cambiar('apuntando', 'Suelta la caja para que caiga en el carrito. Intento ' + (intentosUsados + 1) + ' de ' + n.intentos + '.');
    }

    function soltarCaja() {
      const n = N[nivelIdx], yc = CARRITO_ALTO + n.altura_m + CAJA_LADO / 2;
      caja = { cuerpo: fisica.dinamico(n.caja_x_m, yc, n.masa_caja_kg, CAJA_LADO), pasos: null };
      testigo = { cuerpo: fisica.dinamico(n.caja_x_m, yc, mediciones.niveles[nivelIdx].masa_testigo_kg, CAJA_LADO), pasos: null };
      cajaEstado = 'cayendo'; pasosCaida = 0; enCaida = true; intentosUsados++;
      cambiar('cayendo', 'Cayendo…');
    }

    function resolverIntento(acierto) {
      const n = N[nivelIdx], m = mediciones.niveles[nivelIdx];
      enCaida = false;
      if (acierto) {
        aciertos++; aciertosNivel++; m.aciertos++; ultimo = { resultado: 'acierto' };
        cambiar('resultado_intento', R.acierto + ' La caja tardó ' + num(caja.pasos * DT, 2) + ' s en caer.');
      } else {
        errores++; fallosNivel++; m.fallos++;
        const pronto = carritoX < cajaX;
        ultimo = { resultado: pronto ? 'pronto' : 'tarde' };
        cambiar('resultado_intento', (pronto ? R.pronto : R.tarde) + ' ' + n.pista);
      }
      temporizador = PASOS_RESULTADO;
    }

    function trasResultado() {
      const n = N[nivelIdx];
      if (aciertosNivel >= n.aciertos_necesarios) {
        if (nivelIdx + 1 < N.length) iniciarNivel(nivelIdx + 1);
        else { fase = 'ganado'; etapa = 'fin'; mensaje = spec.mensajes.victoria; }
      } else if (n.intentos - intentosUsados < n.aciertos_necesarios - aciertosNivel) {
        fase = 'perdido'; etapa = 'fin'; mensaje = spec.mensajes.derrota;
      } else prepararIntento();
    }

    function continuar() {
      if (etapa === 'listo_soltar') soltarPrediccion();
      else if (etapa === 'resultado_prediccion') {
        if (prediccionCorrecta) iniciarNivel(0);
        else { prepararPrediccion(); cambiar('predecir', P.pregunta); }
      } else if (etapa === 'intro_nivel') prepararIntento();
      else if (etapa === 'apuntando') soltarCaja();
      else return false;
      return true;
    }

    function tecla(c) {
      if (fase !== 'jugando' || bloqueo > 0) return false;
      const confirma = c === 'Space' || c === 'Enter' || c === 'NumpadEnter';
      if (etapa === 'predecir') {
        if (c === 'Digit1' || c === 'Numpad1') { elegir(0); return true; }
        if (c === 'Digit2' || c === 'Numpad2') { elegir(1); return true; }
        if (c === 'Digit3' || c === 'Numpad3') { elegir(2); return true; }
        if (c === 'ArrowLeft') { seleccion = Math.max(0, seleccion - 1); return true; }
        if (c === 'ArrowRight') { seleccion = Math.min(2, seleccion + 1); return true; }
        if (confirma) { elegir(seleccion); return true; }
        return false;
      }
      if (confirma || (etapa === 'apuntando' && c === 'ArrowDown')) return continuar();
      return false;
    }

    function puntero(x, y) {
      if (fase !== 'jugando' || bloqueo > 0) return false;
      if (etapa === 'predecir') {
        for (let i = 0; i < 3; i++) { const b = BOTONES_PRED[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6) { elegir(i); return true; } }
        return false;
      }
      return continuar(); // en el resto de etapas basta tocar cualquier parte del lienzo
    }

    function avanzar() {
      if (fase !== 'jugando') return;
      paso++;
      if (bloqueo > 0) bloqueo--;
      if (etapa === 'cayendo_prediccion') {
        fisica.paso(); pasosCaida++;
        for (const o of [objA, objB]) {
          if (o.pasos != null) continue;
          const base = o.cuerpo.y() - OBJETO_LADO / 2;
          if (base <= 0) { o.pasos = pasosCaida; o.y = 0; o.cuerpo.quitar(); } else o.y = base;
        }
        if (objA.pasos != null && objB.pasos != null) terminarPrediccion();
      } else if (etapa === 'apuntando') {
        fisica.paso(); carritoX = carrito.x();
        if (carritoX > anchoM - CARRITO_ANCHO / 2) { carrito.mover(N[nivelIdx].carrito_x_inicial_m); carritoX = N[nivelIdx].carrito_x_inicial_m; } // vuelve a pasar, sin castigo
      } else if (etapa === 'cayendo') {
        const m = mediciones.niveles[nivelIdx];
        fisica.paso(); pasosCaida++; carritoX = carrito.x();
        if (carritoX >= anchoM - CARRITO_ANCHO / 2) { carrito.velocidad(0); }
        if (testigo.pasos == null && testigo.cuerpo.y() - CAJA_LADO / 2 <= CARRITO_ALTO) { testigo.pasos = pasosCaida; testigo.cuerpo.quitar(); }
        if (cajaEstado === 'cayendo') {
          const base = caja.cuerpo.y() - CAJA_LADO / 2;
          cajaY = base;
          if (caja.pasos == null && base <= CARRITO_ALTO) {
            caja.pasos = pasosCaida;
            if (Math.abs(cajaX - carritoX) <= tol) { cajaEstado = 'en_carrito'; cajaY = CARRITO_ALTO; desfaseCaja = cajaX - carritoX; caja.cuerpo.quitar(); }
            else cajaEstado = 'pasando';
          }
        } else if (cajaEstado === 'pasando') {
          const base = caja.cuerpo.y() - CAJA_LADO / 2;
          if (base <= 0) { cajaY = 0; cajaEstado = 'suelo'; caja.cuerpo.quitar(); } else cajaY = base;
        }
        if (caja.pasos != null && testigo.pasos != null) {
          m.pasos_caida = caja.pasos; m.tiempo_caida_s = caja.pasos * DT; m.pasos_testigo = testigo.pasos;
          m.diferencia_pasos_masas = Math.abs(caja.pasos - testigo.pasos);
          if (cajaEstado === 'en_carrito') { m.caidas++; cajaX = carritoX + desfaseCaja; resolverIntento(true); }
          else if (cajaEstado === 'suelo') { m.caidas++; resolverIntento(false); }
        }
      } else if (etapa === 'resultado_intento') {
        fisica.paso(); carritoX = carrito.x();
        if (carritoX >= anchoM - CARRITO_ANCHO / 2) carrito.velocidad(0);
        if (cajaEstado === 'en_carrito') cajaX = carritoX + desfaseCaja;
        if (--temporizador <= 0) trasResultado();
      }
    }

    function entidades() {
      const X = (m) => m * ppm, Y = (m) => SUELO_Y - m * ppm, e = [];
      if (nivelIdx < 0) {
        const l = OBJETO_LADO * ppm;
        e.push({ id: 'objeto_a', x: X(xA) - l / 2, y: Y(objA.y) - l, w: l, h: l });
        e.push({ id: 'objeto_b', x: X(xB) - l / 2, y: Y(objB.y) - l, w: l, h: l });
      } else {
        const l = CAJA_LADO * ppm;
        e.push({ id: 'carrito', x: X(carritoX - CARRITO_ANCHO / 2), y: Y(CARRITO_ALTO), w: CARRITO_ANCHO * ppm, h: CARRITO_ALTO * ppm });
        e.push({ id: 'caja', x: X(cajaX) - l / 2, y: Y(cajaY) - l, w: l, h: l });
      }
      return e;
    }

    function resumen() {
      const r = [];
      const mp = mediciones.prediccion;
      if (mp) r.push(P.objeto_a_nombre + ' (' + num(mp.masa_a_kg, 2) + ' kg) y ' + String(P.objeto_b_nombre).replace(/^./, (c) => c.toLowerCase()) + ' (' + num(mp.masa_b_kg, 2) + ' kg) cayeron en ' + num(mp.tiempo_a_s, 2) + ' s y ' + num(mp.tiempo_b_s, 2) + ' s: sin aire, el peso no cambia la caída.');
      for (const m of mediciones.niveles) if (m && m.tiempo_caida_s != null) r.push(m.mundo + ' (g = ' + m.g_mostrado + ' m/s²): la caja cayó ' + m.altura_mostrada + ' m en ' + num(m.tiempo_caida_s, 2) + ' s.');
      return r;
    }

    function estado() {
      const n = nivelIdx >= 0 ? N[nivelIdx] : null;
      const g = n ? n.g : P.g, h = n ? n.altura_m : P.altura_m, mundo = n ? n.mundo : P.mundo;
      return JSON.parse(JSON.stringify({
        fase, nivel: nivelIdx + 1, niveles: N.length, t: paso * DT, paso, aciertos, errores, mensaje,
        mediciones, entidades: entidades(),
        etapa, rotulo: n ? 'Nivel ' + (nivelIdx + 1) + ' de ' + N.length + ' · ' + mundo : 'Predicción · ' + mundo,
        mundo, g, g_mostrado: num(g, 2), altura_m: h, px_por_metro: ppm, bloqueo_entrada: bloqueo,
        seleccion, eleccion, prediccion_correcta: prediccionCorrecta,
        objetos: [{ id: 'a', x_m: xA, y_m: objA.y, pasos: objA.pasos }, { id: 'b', x_m: xB, y_m: objB.y, pasos: objB.pasos }],
        carrito: n ? { x_m: carritoX, v_ms: n.carrito_velocidad_ms, ancho_m: CARRITO_ANCHO, alto_m: CARRITO_ALTO } : null,
        caja: n ? { x_m: cajaX, y_m: cajaY, estado: cajaEstado, lado_m: CAJA_LADO, masa_kg: n.masa_caja_kg } : null,
        tolerancia_m: tol, aciertos_nivel: aciertosNivel, aciertos_necesarios: n ? n.aciertos_necesarios : 0,
        intentos: n ? n.intentos : 0, intentos_usados: intentosUsados, fallos_nivel: fallosNivel,
        cronometro_s: (enCaida ? pasosCaida : (caja && caja.pasos) || (objA.pasos || 0)) * DT, en_caida: enCaida,
        ultimo, temporizador, resumen: resumen()
      }));
    }

    return { paso: avanzar, estado, tecla, puntero };
  }

  function bot(e, spec) {
    if (!e || e.fase !== 'jugando' || e.bloqueo_entrada > 0) return null;
    switch (e.etapa) {
      case 'predecir': return { tecla: 'Digit2' };
      case 'listo_soltar': case 'resultado_prediccion': case 'intro_nivel': return { tecla: 'Space' };
      case 'apuntando': {
        const n = spec.niveles[e.nivel - 1];
        const objetivo = n.carrito_velocidad_ms * tCaida(n.altura_m, n.g); // distancia que recorrerá el carrito durante la caída
        const dist = e.caja.x_m - e.carrito.x_m;
        if (dist <= objetivo + n.carrito_velocidad_ms * DT * 0.5 && dist >= objetivo - e.tolerancia_m * 0.8) return { tecla: 'Space' };
        return null;
      }
      default: return null;
    }
  }

  function acciones(e) {
    if (!e || e.fase !== 'jugando') return [];
    if (e.etapa === 'predecir') return ['Digit1', 'Digit2', 'Digit3', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'];
    if (['listo_soltar', 'resultado_prediccion', 'intro_nivel', 'apuntando'].indexOf(e.etapa) >= 0) return ['Space', 'Enter'];
    return [];
  }

  function entrada(juego, evento) {
    if (!juego || !evento) return false;
    if (evento.tipo === 'tecla') return juego.tecla(evento.tecla);
    if (evento.tipo === 'puntero') return juego.puntero(evento.x, evento.y);
    return false;
  }

  function verificar(spec, ef) {
    const r = [];
    const med = (ef && ef.mediciones) || {}, hoja = cargarHoja();
    const mp = med.prediccion;
    if (mp) {
      const d = Math.abs(mp.pasos_a - mp.teorico_pasos);
      r.push(prueba('caida_prediccion', d <= 1.5, true, num(mp.teorico_pasos, 2) + ' pasos ± 1,5 (√(2h/g) = ' + num(mp.teorico_s, 3) + ' s)', mp.pasos_a + ' pasos (' + num(mp.tiempo_a_s, 3) + ' s)', 'h=' + mp.altura_m + ' m, g=' + mp.g + ' m/s², motor ' + med.motor_fisica));
      r.push(prueba('masas_prediccion', mp.diferencia_pasos === 0, true, '0 pasos de diferencia', mp.diferencia_pasos + ' pasos', 'masas ' + mp.masa_a_kg + ' kg y ' + mp.masa_b_kg + ' kg: ' + mp.pasos_a + ' y ' + mp.pasos_b + ' pasos'));
      r.push(pruebaMostrado('numeros_prediccion', mp.mundo, mp.g_mostrado, hoja));
    } else r.push(prueba('caida_prediccion', false, true, 'predicción medida', 'sin medición'));

    const niveles = (med.niveles || []).filter(Boolean);
    const total = (spec.niveles || []).length;
    r.push(prueba('niveles_medidos', niveles.length === total && niveles.every((m) => m.pasos_caida != null), true, total + ' niveles con caída medida', niveles.filter((m) => m.pasos_caida != null).length + ' niveles medidos'));
    for (const m of niveles) {
      if (m.pasos_caida == null) continue;
      const d = Math.abs(m.pasos_caida - m.teorico_pasos);
      r.push(prueba('caida_nivel_' + m.nivel, d <= 1.5, true, num(m.teorico_pasos, 2) + ' pasos ± 1,5 (√(2h/g) = ' + num(m.teorico_s, 3) + ' s)', m.pasos_caida + ' pasos (' + num(m.tiempo_caida_s, 3) + ' s)', m.mundo + ': h=' + m.altura_m + ' m, g=' + m.g + ' m/s², diferencia ' + num(d, 2) + ' pasos'));
      r.push(prueba('masas_nivel_' + m.nivel, m.diferencia_pasos_masas === 0, true, '0 pasos de diferencia', m.diferencia_pasos_masas + ' pasos', 'masas ' + m.masa_caja_kg + ' kg y ' + m.masa_testigo_kg + ' kg: ' + m.pasos_caida + ' y ' + m.pasos_testigo + ' pasos'));
      r.push(pruebaMostrado('numeros_nivel_' + m.nivel, m.mundo, m.g_mostrado, hoja));
    }
    // Razón Luna/Tierra a igual altura
    const tierra = niveles.filter((m) => norm(m.mundo) === 'tierra' && m.pasos_caida != null);
    const luna = niveles.filter((m) => norm(m.mundo) === 'luna' && m.pasos_caida != null);
    let par = null;
    for (const a of tierra) for (const b of luna) if (!par && Math.abs(a.altura_m - b.altura_m) < 1e-9) par = [a, b];
    if (par) {
      const razon = par[1].pasos_caida / par[0].pasos_caida;
      r.push(prueba('razon_luna_tierra', razon >= 2.41 && razon <= 2.51, true, 'entre 2,41 y 2,51 (teórico ' + num(Math.sqrt(par[0].g / par[1].g), 3) + ')', num(razon, 3), 'Luna ' + par[1].pasos_caida + ' pasos / Tierra ' + par[0].pasos_caida + ' pasos a ' + par[0].altura_m + ' m'));
    } else {
      r.push(prueba('razon_luna_tierra', true, false, 'se mide solo si hay Tierra y Luna a igual altura', 'no aplica', tierra.length && luna.length ? 'Hay ambos mundos pero con alturas distintas.' : 'Falta uno de los dos mundos.'));
    }
    return r;
  }

  function pruebaMostrado(id, mundo, mostrado, hoja) {
    const ref = hoja.g[norm(mundo)];
    if (ref == null) return prueba(id, false, false, 'mundo con dato en la hoja', mundo + ': g = ' + mostrado + ' m/s²', 'Sin dato con fuente para este mundo.');
    return prueba(id, mostrado === num(ref, 2), true, 'g = ' + num(ref, 2) + ' m/s² (hoja de datos, ' + mundo + ')', 'g = ' + mostrado + ' m/s² (texto en pantalla)', 'Hoja: ' + hoja.origen);
  }

  // ───────────────────────── Dibujo (solo navegador) ─────────────────────────
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const letra = (px, peso) => (peso || 700) + ' ' + px + 'px ' + FUENTE;

  function parrafo(ctx, util, str, x, y, anchoMax, interlinea) {
    if (util && typeof util.texto === 'function') return util.texto(ctx, str, x, y, anchoMax, interlinea);
    const palabras = String(str).split(/\s+/); let linea = '';
    for (const p of palabras) { const c = linea ? linea + ' ' + p : p; if (ctx.measureText(c).width > anchoMax && linea) { ctx.fillText(linea, x, y); y += interlinea; linea = p; } else linea = c; }
    if (linea) { ctx.fillText(linea, x, y); y += interlinea; }
    return y;
  }

  function boton(ctx, b, texto, pal, activo, sub) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(ctx, b.x, b.y + 4, b.w, b.h, 16); ctx.fill();
    ctx.fillStyle = activo ? pal.acento : '#ffffff'; rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = activo ? '#ffffff' : pal.primario; ctx.stroke();
    ctx.fillStyle = activo ? '#1b1b1b' : pal.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let px = 24; ctx.font = letra(px, 800);
    while (ctx.measureText(texto).width > b.w - 24 && px > 13) { px -= 1; ctx.font = letra(px, 800); }
    ctx.fillText(texto, b.x + b.w / 2, b.y + b.h / 2 - (sub ? 9 : 0));
    if (sub) { ctx.font = letra(13, 600); ctx.fillText(sub, b.x + b.w / 2, b.y + b.h / 2 + 17); }
    ctx.restore();
  }

  function azar(semilla) { let s = semilla >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function fondo(ctx, mundo, t, pal) {
    const m = norm(mundo);
    if (m === 'luna') {
      const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, '#070b1f'); g.addColorStop(1, '#232a52');
      ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
      const r = azar(7); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 70; i++) { const x = r() * ANCHO, y = r() * (SUELO_Y - 40), k = 0.6 + r() * 1.4; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.5 + i); ctx.beginPath(); ctx.arc(x, y, k, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(896, 300, 34, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(886, 290, 13, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(908, 312, 9, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#a3a8b8'; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
      ctx.fillStyle = '#c3c7d4'; ctx.fillRect(0, SUELO_Y, ANCHO, 7);
      ctx.fillStyle = '#8b90a3'; const c = azar(21);
      for (let i = 0; i < 9; i++) { const x = c() * ANCHO, y = SUELO_Y + 22 + c() * 55; ctx.beginPath(); ctx.ellipse(x, y, 16 + c() * 22, 5 + c() * 5, 0, 0, 6.3); ctx.fill(); }
    } else if (m === 'tierra') {
      const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, '#6ec3ff'); g.addColorStop(1, '#e3f5ff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
      ctx.fillStyle = '#ffd94a'; ctx.beginPath(); ctx.arc(896, 300, 34, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 3; i++) { const x = ((i * 370 + t * 9) % (ANCHO + 200)) - 100, y = 130 + i * 48; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.3); ctx.arc(x + 26, y - 9, 27, 0, 6.3); ctx.arc(x + 56, y, 21, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#58b947'; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
      ctx.fillStyle = '#7ed35f'; ctx.fillRect(0, SUELO_Y, ANCHO, 8);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, pal.fondo); g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
      ctx.fillStyle = pal.primario; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, SUELO_Y, ANCHO, 7);
    }
  }

  function chip(ctx, x, y, w, h, pal) { ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, x, y, w, h, 14); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = pal.primario; ctx.stroke(); }

  function dibujarSprite(ctx, util, nombre, x, y, w, h, respaldo) {
    const img = util && util.sprite ? util.sprite(nombre) : null;
    if (img) { try { ctx.drawImage(img, x, y, w, h); return; } catch (e) { /* respaldo */ } }
    respaldo();
  }

  function dibujar(ctx, e, spec, util) {
    const pal = Object.assign({ fondo: '#dff3ff', primario: '#2563eb', acento: '#fbbf24', texto: '#1f2937' }, (util && util.paleta) || (spec.arte && spec.arte.paleta) || {});
    const ppm = spec.px_por_metro, P = spec.prediccion;
    const X = (m) => m * ppm, Y = (m) => SUELO_Y - m * ppm;
    const t = (util && util.t) || e.t || 0;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    fondo(ctx, e.mundo, t, pal);

    if (e.nivel === 0) {
      // ── Predicción ──
      const l = OBJETO_LADO * ppm, yTope = Y(P.altura_m);
      // regla de altura
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(ANCHO / 2, yTope); ctx.lineTo(ANCHO / 2, SUELO_Y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, ANCHO / 2 - 44, (yTope + SUELO_Y) / 2 - 17, 88, 34, 10); ctx.fill();
      ctx.fillStyle = pal.texto; ctx.font = letra(18, 800); ctx.textAlign = 'center'; ctx.fillText(num(P.altura_m, 1) + ' m', ANCHO / 2, (yTope + SUELO_Y) / 2 + 6);
      const datos = [['objeto_a', e.objetos[0], P.objeto_a_nombre, P.objeto_a_masa_kg, true], ['objeto_b', e.objetos[1], P.objeto_b_nombre, P.objeto_b_masa_kg, false]];
      for (const [nombre, o, rotulo, masa, grande] of datos) {
        const cx = X(o.x_m), y = Y(o.y_m) - l;
        dibujarSprite(ctx, util, nombre, cx - l / 2, y, l, l, () => {
          ctx.fillStyle = grande ? pal.primario : pal.acento; ctx.beginPath(); ctx.arc(cx, y + l / 2, grande ? l / 2 : l / 3.2, 0, 6.3); ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        });
        ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, cx + l / 2 + 8, y + l / 2 - 24, 150, 48, 10); ctx.fill();
        ctx.fillStyle = pal.texto; ctx.textAlign = 'left'; ctx.font = letra(17, 800); ctx.fillText(rotulo, cx + l / 2 + 18, y + l / 2 - 3);
        ctx.font = letra(15, 600); ctx.fillText(num(masa, 2) + ' kg', cx + l / 2 + 18, y + l / 2 + 16);
      }
      // panel de pregunta
      chip(ctx, 20, 10, ANCHO - 40, 92, pal);
      ctx.fillStyle = pal.primario; ctx.font = letra(15, 800); ctx.textAlign = 'left';
      ctx.fillText('PREDICCIÓN · ' + String(e.mundo).toUpperCase() + ' · g = ' + e.g_mostrado + ' m/s² · sin aire', 38, 34);
      ctx.fillStyle = pal.texto; ctx.font = letra(21, 700);
      parrafo(ctx, util, P.pregunta, 38, 62, ANCHO - 76, 26);

      if (e.etapa === 'predecir') {
        const rot = ['1 · ' + P.objeto_a_nombre, '2 · Los dos a la vez', '3 · ' + P.objeto_b_nombre];
        for (let i = 0; i < 3; i++) boton(ctx, BOTONES_PRED[i], rot[i], pal, e.seleccion === i);
      } else if (e.etapa === 'listo_soltar') {
        boton(ctx, BOTON_CENTRAL, '¡SOLTAR!', pal, true, 'Tecla Espacio o toca la pantalla');
      } else if (e.etapa === 'cayendo_prediccion') {
        chip(ctx, 330, 468, 300, 54, pal); ctx.fillStyle = pal.texto; ctx.font = letra(24, 800); ctx.textAlign = 'center';
        ctx.fillText('Tiempo: ' + num(e.cronometro_s, 2) + ' s', ANCHO / 2, 503);
      } else if (e.etapa === 'resultado_prediccion') {
        const ok = e.prediccion_correcta;
        ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 150, 150, 660, 236, 20); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ok ? '#22a559' : '#f59e0b'; ctx.stroke();
        ctx.fillStyle = ok ? '#15803d' : '#b45309'; ctx.font = letra(28, 800); ctx.textAlign = 'center'; ctx.fillText(ok ? '¡Predicción correcta!' : '¡Llegaron a la vez!', ANCHO / 2, 192);
        ctx.fillStyle = pal.texto; ctx.font = letra(19, 600); ctx.textAlign = 'left';
        parrafo(ctx, util, e.mensaje, 178, 226, 604, 25);
        boton(ctx, BOTON_CENTRAL, ok ? 'Continuar' : 'Probar otra vez', pal, true, 'Tecla Espacio o toca la pantalla');
      }
      ctx.restore();
      return;
    }

    // ── Niveles con carrito ──
    const n = spec.niveles[e.nivel - 1];
    const cX = X(e.carrito.x_m), cW = CARRITO_ANCHO * ppm, cH = CARRITO_ALTO * ppm, cTop = Y(CARRITO_ALTO);
    const l = CAJA_LADO * ppm, bx = X(e.caja.x_m) - l / 2, by = Y(e.caja.y_m) - l;
    const xCaja = X(n.caja_x_m), yColgada = Y(CARRITO_ALTO + n.altura_m);

    // regla de altura y soporte de la caja
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(xCaja + l / 2 + 16, yColgada); ctx.lineTo(xCaja + l / 2 + 16, cTop); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, xCaja + l / 2 + 26, (yColgada + cTop) / 2 - 17, 84, 34, 10); ctx.fill();
    ctx.fillStyle = pal.texto; ctx.font = letra(18, 800); ctx.textAlign = 'center'; ctx.fillText(num(n.altura_m, 1) + ' m', xCaja + l / 2 + 68, (yColgada + cTop) / 2 + 6);
    ctx.fillStyle = pal.primario; rr(ctx, xCaja - 46, yColgada - l - 12, 92, 10, 5); ctx.fill();
    ctx.fillRect(xCaja - 3, 56, 6, yColgada - l - 12 - 56);

    // bandera de ayuda tras dos fallos: dónde debe estar el carrito al soltar
    if (e.fallos_nivel >= 2 && (e.etapa === 'apuntando' || e.etapa === 'cayendo' || e.etapa === 'resultado_intento')) {
      const xf = X(n.caja_x_m - n.carrito_velocidad_ms * tCaida(n.altura_m, n.g));
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(xf, SUELO_Y); ctx.lineTo(xf, SUELO_Y - 78); ctx.stroke();
      ctx.fillStyle = pal.acento; ctx.beginPath(); ctx.moveTo(xf, SUELO_Y - 78); ctx.lineTo(xf + 34, SUELO_Y - 66); ctx.lineTo(xf, SUELO_Y - 54); ctx.closePath(); ctx.fill();
    }

    // carrito
    dibujarSprite(ctx, util, 'carrito', cX - cW / 2, cTop, cW, cH, () => {
      ctx.fillStyle = pal.primario; rr(ctx, cX - cW / 2, cTop, cW, cH * 0.62, 8); ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.arc(cX - cW * 0.3, cTop + cH * 0.76, cH * 0.24, 0, 6.3); ctx.arc(cX + cW * 0.3, cTop + cH * 0.76, cH * 0.24, 0, 6.3); ctx.fill();
    });
    // caja
    dibujarSprite(ctx, util, 'caja', bx, by, l, l, () => {
      ctx.fillStyle = '#c98a3c'; rr(ctx, bx, by, l, l, 5); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a12'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 4, by + 4); ctx.lineTo(bx + l - 4, by + l - 4); ctx.moveTo(bx + l - 4, by + 4); ctx.lineTo(bx + 4, by + l - 4); ctx.stroke();
    });

    // datos del mundo (arriba a la izquierda) y marcador (arriba a la derecha)
    chip(ctx, 16, 10, 330, 46, pal);
    ctx.fillStyle = pal.texto; ctx.textAlign = 'left'; ctx.font = letra(20, 800);
    ctx.fillText(e.mundo + ' · g = ' + e.g_mostrado + ' m/s²', 32, 41);
    chip(ctx, ANCHO - 346, 10, 330, 46, pal);
    ctx.font = letra(17, 800); ctx.fillStyle = pal.texto; ctx.fillText('Aciertos', ANCHO - 332, 40);
    for (let i = 0; i < e.aciertos_necesarios; i++) {
      ctx.beginPath(); ctx.arc(ANCHO - 244 + i * 24, 33, 9, 0, 6.3); ctx.fillStyle = i < e.aciertos_nivel ? '#22a559' : '#d7dce5'; ctx.fill();
    }
    const restantes = e.intentos - e.intentos_usados;
    ctx.fillStyle = pal.texto; ctx.textAlign = 'right'; ctx.font = letra(15, 700); ctx.fillText('Quedan ' + restantes + (restantes === 1 ? ' caja' : ' cajas'), ANCHO - 30, 39);

    if (e.etapa === 'intro_nivel') {
      ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 150, 100, 660, 300, 20); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = pal.primario; ctx.stroke();
      ctx.fillStyle = pal.primario; ctx.font = letra(30, 800); ctx.textAlign = 'center'; ctx.fillText('Nivel ' + e.nivel + ' de ' + e.niveles + ': ' + e.mundo, ANCHO / 2, 146);
      ctx.fillStyle = pal.texto; ctx.font = letra(20, 600); ctx.textAlign = 'left';
      let y = parrafo(ctx, util, n.texto, 180, 184, 600, 27);
      ctx.font = letra(19, 800);
      y = parrafo(ctx, util, 'Gravedad: ' + e.g_mostrado + ' m/s². Altura de la caja: ' + num(n.altura_m, 1) + ' m.', 180, Math.max(y + 8, 280), 600, 26);
      parrafo(ctx, util, 'Necesitas ' + n.aciertos_necesarios + (n.aciertos_necesarios === 1 ? ' acierto' : ' aciertos') + '. Tienes ' + n.intentos + (n.intentos === 1 ? ' caja.' : ' cajas.'), 180, y + 2, 600, 26);
      boton(ctx, BOTON_CENTRAL, '¡Empezar!', pal, true, 'Tecla Espacio o toca la pantalla');
    } else if (e.etapa === 'apuntando') {
      boton(ctx, BOTON_CENTRAL, '¡SOLTAR!', pal, true, 'Tecla Espacio o toca la pantalla');
    } else {
      chip(ctx, 330, 468, 300, 54, pal); ctx.fillStyle = pal.texto; ctx.font = letra(23, 800); ctx.textAlign = 'center';
      ctx.fillText('Tiempo de caída: ' + num(e.cronometro_s, 2) + ' s', ANCHO / 2, 503);
    }
    if (e.etapa === 'resultado_intento' && e.ultimo) {
      const ok = e.ultimo.resultado === 'acierto';
      ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 140, 70, 600, 104, 18); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ok ? '#22a559' : '#f59e0b'; ctx.stroke();
      ctx.fillStyle = ok ? '#15803d' : '#b45309'; ctx.font = letra(18, 700); ctx.textAlign = 'left';
      parrafo(ctx, util, e.mensaje, 160, 98, 560, 23);
    }
    ctx.restore();
  }

  const M = {
    nombre: 'suelta_y_acierta',
    descripcion: 'Física de caída libre medida. Elígela para temas de gravedad, caída de los cuerpos, peso y masa, o comparar mundos (Tierra, Luna). El alumno predice cuál de dos objetos de distinta masa toca primero el suelo y luego suelta una caja para que caiga sobre un carrito en movimiento en cada mundo. Control: un instante de soltado (Espacio o toque).',
    esquema, validar, crear, acciones, bot, entrada, dibujar, verificar,
    constantes: { DT, ANCHO, ALTO, SUELO_Y, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO }
  };
  raiz.JUEGO_MECANICAS = raiz.JUEGO_MECANICAS || {}; raiz.JUEGO_MECANICAS[M.nombre] = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
