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
function tolerancia() { return CARRITO_ANCHO / 2 - CAJA_LADO / 4; }
module.exports = { DT, ANCHO, ALTO, SUELO_Y, ALTO_UTIL, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO, PASOS_RESULTADO, PASOS_BLOQUEO, HOJA_RESPALDO, BOTONES_PRED, BOTON_CENTRAL, ELECCIONES, norm, num, esNum, tCaida, prueba, tolerancia };
