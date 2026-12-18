'use strict';
const manifest = require('./manifest.json');
const {esquema} = require('./schema');
const {validar, verificar} = require('./validator');
const {crear} = require('./simulation');
const {acciones,bot,entrada} = require('./bot');
const {dibujar} = require('./renderer');

const M = {
  nombre: 'cuida_y_ordena',
  mensaje_en_lienzo: true,
  descripcion: 'Secuencia y condiciones, sin física. Elegir cuando el tema es un proceso por etapas con requisitos en cada una (ciclo de vida de una planta o un animal, ciclo del agua, pasos de un procedimiento) o una clasificación por turnos. El alumno elige qué hace falta en cada etapa entre opciones con distractores que atacan ideas erróneas y luego coloca las etapas en orden; pierde si supera el máximo de errores.',
  esquema, validar, crear, acciones, bot, entrada, dibujar, verificar
};

module.exports = { ...M, manifest };
