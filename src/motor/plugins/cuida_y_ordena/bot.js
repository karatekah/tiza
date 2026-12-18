'use strict';
const { R, preparar, opcionesDe, columnasOpciones } = require('./shared');

function acciones(estado) {
  if (!estado || estado.fase !== 'jugando' || estado.ocupado) return [];
  return (estado.entidades || []).filter((e) => e.tipo === 'boton' && e.activa)
    .map((e) => ({ tipo: 'elegir', indice: e.indice, id: e.id }));
}

// Jugador ideal: en «cuidar» usa el teclado (Digit1..N); en «ordenar» usa el puntero. Así se prueban los dos controles.
function bot(estado, spec) {
  if (!estado || estado.fase !== 'jugando' || estado.ocupado) return null;
  const P = preparar(spec);
  if (estado.modo === 'cuidar') {
    const ops = opcionesDe(P.porId[estado.etapa_id]);
    const k = ops.findIndex((o) => o.correcta === true && (estado.elegidas || []).indexOf(o.id) < 0);
    return k >= 0 ? { tecla: 'Digit' + (k + 1) } : null;
  }
  const esperada = P.orden[(estado.colocadas || []).length];
  const ent = (estado.entidades || []).find((e) => e.id === 'tarjeta:' + esperada);
  return ent ? { clic: { x: R(ent.x + ent.w / 2), y: R(ent.y + ent.h / 2) } } : null;
}

function entrada(juego, evento) {
  if (!juego || !evento) return false;
  const est = juego.estado();
  if (est.fase !== 'jugando') return false;
  if (evento.tipo === 'tecla') {
    const tecla = String(evento.tecla || '');
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(tecla);
    if (m) return juego.accion({ tipo: 'elegir', indice: Number(m[1]) - 1 });
    if (tecla === 'Enter' || tecla === 'Space' || tecla === 'NumpadEnter') return juego.accion({ tipo: 'confirmar' });
    const cols = est.modo === 'cuidar' ? columnasOpciones((est.entidades || []).filter((e) => e.tipo === 'boton').length) : 1;
    if (tecla === 'ArrowRight') return juego.accion({ tipo: 'mover', delta: 1 });
    if (tecla === 'ArrowLeft') return juego.accion({ tipo: 'mover', delta: -1 });
    if (tecla === 'ArrowDown') return juego.accion({ tipo: 'mover', delta: cols });
    if (tecla === 'ArrowUp') return juego.accion({ tipo: 'mover', delta: -cols });
    return false;
  }
  if (evento.tipo === 'puntero') {
    const x = Number(evento.x), y = Number(evento.y);
    const ent = (est.entidades || []).find((e) => e.tipo === 'boton' && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);
    return ent ? juego.accion({ tipo: 'elegir', indice: ent.indice }) : false;
  }
  return false;
}

module.exports = { bot, acciones, entrada };
