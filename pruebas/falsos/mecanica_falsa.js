// Mecánica FALSA mínima: solo sirve para probar las herramientas sin depender de las mecánicas reales.
// Cumple la interfaz del contrato. El jugador pulsa Espacio (o toca el botón que sube y baja) «metas» veces para ganar.
// Interruptores de la spec para provocar fallos a propósito: ganaSolo, imposible, revienta.
(function (raiz) {
  const M = {
    nombre: 'falsa_pulsa_y_avanza',
    descripcion: 'Mecánica falsa para pruebas de las herramientas. No se usa en juegos reales.',
    esquema: {
      type: 'object',
      required: ['mecanica', 'titulo', 'metas', 'enfriamiento'],
      properties: {
        mecanica: { type: 'string', enum: ['falsa_pulsa_y_avanza'] },
        metas: { type: 'integer', minimum: 1, maximum: 20 },
        enfriamiento: { type: 'integer', minimum: 1, maximum: 120 },
        ganaSolo: { type: 'boolean' }, imposible: { type: 'boolean' }, revienta: { type: 'boolean' }
      }
    },
    validar(spec) {
      const ok = Number.isInteger(spec.metas) && spec.metas >= 1 && spec.metas <= 20;
      return [{ id: 'falsa_metas_en_rango', pasa: ok, bloqueante: true, esperado: 'entero entre 1 y 20', medido: spec.metas, detalle: ok ? '' : 'metas fuera de rango' }];
    },
    crear(spec, deps) {
      let fase = 'jugando', paso = 0, aciertos = 0, enfr = 0, x = 80;
      const pasosDePulsos = [];
      const botonY = () => 270 + 150 * Math.sin(paso / 30);
      return {
        paso() {
          if (fase !== 'jugando') return;
          paso++;
          if (enfr > 0) enfr--;
          if (spec.revienta && paso === 50) throw new Error('fallo provocado para la prueba');
          if (spec.ganaSolo && paso > 120) fase = 'ganado';
        },
        estado() {
          const by = botonY();
          return {
            fase, nivel: 1, niveles: 1, t: paso / 60, paso, aciertos, errores: 0,
            mensaje: fase === 'ganado' ? spec.mensajes.victoria : '',
            mediciones: { pulsaciones: aciertos, pasosDePulsos: pasosDePulsos.slice(), usaPlanck: !!(deps && deps.planck) },
            entidades: [{ id: 'jugador', x, y: 400, w: 60, h: 60 }, { id: 'boton', x: 780, y: by - 40, w: 120, h: 80 }],
            enfriamiento: enfr, boton: { x: 840, y: by }
          };
        },
        pulsar() {
          if (fase !== 'jugando' || enfr > 0 || spec.imposible) return;
          aciertos++;
          pasosDePulsos.push(paso);
          x += 600 / spec.metas;
          enfr = spec.enfriamiento;
          if (aciertos >= spec.metas) fase = 'ganado';
        }
      };
    },
    bot(estado, spec) {
      if (estado.fase !== 'jugando' || estado.enfriamiento > 0) return null;
      // Alterna teclado y puntero para ejercitar los dos caminos.
      return estado.aciertos % 2 === 0 ? { tecla: 'Space' } : { clic: { x: estado.boton.x, y: estado.boton.y } };
    },
    entrada(juego, evento) {
      if (evento.tipo === 'tecla' && (evento.tecla === 'Space' || evento.tecla === 'Enter')) juego.pulsar();
      else if (evento.tipo === 'puntero') {
        const e = juego.estado();
        if (Math.abs(evento.x - e.boton.x) <= 60 && Math.abs(evento.y - e.boton.y) <= 40) juego.pulsar();
      }
    },
    dibujar(ctx, estado, spec, util) {
      const p = (spec.arte && spec.arte.paleta) || {};
      ctx.fillStyle = p.fondo || '#102030';
      ctx.fillRect(0, 0, 960, 540);
      for (const e of estado.entidades) {
        ctx.fillStyle = e.id === 'jugador' ? (p.primario || '#ffcc00') : (p.acento || '#33cc88');
        ctx.fillRect(e.x, e.y, e.w, e.h);
      }
      ctx.fillStyle = p.texto || '#ffffff';
      ctx.font = '24px sans-serif';
      ctx.fillText(`${estado.aciertos} / ${spec.metas}`, 24, 40);
    },
    verificar(spec, estadoFinal) {
      const m = (estadoFinal && estadoFinal.mediciones) || {};
      return [{ id: 'falsa_pulsaciones_exactas', pasa: m.pulsaciones === spec.metas, bloqueante: true, esperado: spec.metas, medido: m.pulsaciones, detalle: '' }];
    }
  };
  raiz.JUEGO_MECANICAS = raiz.JUEGO_MECANICAS || {}; raiz.JUEGO_MECANICAS[M.nombre] = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
