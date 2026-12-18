'use strict';
const { DT, tCaida } = require('./shared');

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

module.exports = { bot, acciones, entrada };
