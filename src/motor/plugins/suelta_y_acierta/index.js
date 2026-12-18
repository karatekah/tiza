'use strict';
const { DT, ANCHO, ALTO, SUELO_Y, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO } = require('./shared');
const manifest = require('./manifest.json');
const {esquema} = require('./schema');
const {validar, verificar} = require('./validator');
const {crear} = require('./simulation');
const {acciones,bot,entrada} = require('./bot');
const {dibujar} = require('./renderer');

const M = {
  nombre: 'suelta_y_acierta',
  descripcion: 'Física de caída libre medida. Elígela para temas de gravedad, caída de los cuerpos, peso y masa, o comparar mundos (Tierra, Luna). El alumno predice cuál de dos objetos de distinta masa toca primero el suelo y luego suelta una caja para que caiga sobre un carrito en movimiento en cada mundo. Control: un instante de soltado (Espacio o toque).',
  esquema, validar, crear, acciones, bot, entrada, dibujar, verificar,
  constantes: { DT, ANCHO, ALTO, SUELO_Y, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO }
};

module.exports = { ...M, manifest };
