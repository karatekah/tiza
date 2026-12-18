'use strict';

// ---------- esquema de la spec (plano, sin $ref ni oneOf) ----------
const cadena = (description, extra) => Object.assign({ type: 'string', description }, extra || {});
const esquema = {
  type: 'object',
  properties: {
    mecanica: { type: 'string', enum: ['cuida_y_ordena'] },
    tema: cadena('Tema en una palabra en minúsculas, p. ej. "frijol", "mariposa", "ciclo_del_agua". Con "frijol" se comprueba contra datos/hoja-frijol.json.'),
    titulo: cadena('Título corto del juego.'),
    grado: cadena('Grado escolar, p. ej. "3.º de primaria".'),
    objetivo: cadena('Qué aprende el alumno, en una oración.'),
    instrucciones: cadena('Cómo se juega, en una o dos oraciones para el alumno.'),
    mensajes: {
      type: 'object',
      properties: { victoria: cadena('Mensaje al ganar.'), derrota: cadena('Mensaje al perder, amable y que invite a reintentar.') },
      required: ['victoria', 'derrota']
    },
    arte: {
      type: 'object',
      properties: {
        paleta: {
          type: 'object',
          properties: { fondo: cadena('Color #rrggbb.'), primario: cadena('Color #rrggbb.'), acento: cadena('Color #rrggbb.'), texto: cadena('Color #rrggbb.') },
          required: ['fondo', 'primario', 'acento', 'texto']
        },
        sprites: {
          type: 'object',
          description: 'Opcional. Mapa nombre → SVG completo (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">…</svg>), formas geométricas, pocos trazos, fondo transparente y línea del suelo en y=80 (lo de abajo queda enterrado). Un sprite por etapa y, si se quiere, uno para sprite_final.',
          additionalProperties: { type: 'string' }
        }
      },
      required: ['paleta']
    },
    fuentes: {
      type: 'array', minItems: 1, maxItems: 8,
      items: {
        type: 'object',
        properties: { dato: cadena('Hecho que respalda.'), valor: cadena('Valor o resumen del hecho.'), fuente: cadena('Nombre de la fuente.'), url: cadena('URL de la fuente.') },
        required: ['dato', 'valor', 'fuente', 'url']
      }
    },
    escenario: { type: 'string', enum: ['maceta', 'liso'], description: '"maceta": cielo y tierra (plantas). "liso": panel blanco para otros temas.' },
    max_errores: { type: 'integer', minimum: 1, maximum: 10, description: 'Errores permitidos. Se pierde al superar este número.' },
    etapas: {
      type: 'array', minItems: 3, maxItems: 8,
      description: 'Etapas de la secuencia. En cada una el alumno debe elegir TODAS las opciones correctas para avanzar a la siguiente.',
      items: {
        type: 'object',
        properties: {
          id: cadena('Identificador sin espacios. Para frijol usar: semilla, raiz, brote, hojas, flor, vaina.'),
          nombre: cadena('Nombre visible, máximo 22 caracteres.'),
          descripcion: cadena('Qué pasa en esta etapa, una oración sencilla (máx. 170 caracteres).'),
          sprite: cadena('Nombre del sprite en arte.sprites; si falta se usa un dibujo de respaldo.'),
          pregunta: cadena('Pregunta de la etapa, p. ej. "¿Qué necesita la semilla para germinar?" (máx. 100 caracteres).'),
          pista_orden: cadena('Se muestra cuando el alumno debía colocar ESTA etapa y eligió otra; explica por qué va aquí (máx. 190 caracteres).'),
          opciones: {
            type: 'array', minItems: 2, maxItems: 6,
            description: 'Al menos una correcta y una incorrecta (distractor que ataque una idea errónea).',
            items: {
              type: 'object',
              properties: {
                id: cadena('Identificador sin espacios, único en la etapa. Para frijol preferir: agua, aire, temperatura, luz, exceso_agua, sin_agua, oscuridad, frio.'),
                texto: cadena('Texto del botón, máximo 30 caracteres.'),
                icono: cadena('Opcional. Icono: agua, exceso_agua, sin_agua, aire, temperatura, frio, luz, oscuridad, semillas, flor, raiz, cortar, nada, o un nombre de arte.sprites.'),
                correcta: { type: 'boolean', description: 'true si hace falta en esta etapa.' },
                retro: cadena('Retroalimentación al elegirla: si es incorrecta explica la idea errónea; si es correcta, por qué hace falta (máx. 190 caracteres).')
              },
              required: ['id', 'texto', 'correcta', 'retro']
            }
          }
        },
        required: ['id', 'nombre', 'descripcion', 'sprite', 'pregunta', 'pista_orden', 'opciones']
      }
    },
    orden_correcto: { type: 'array', minItems: 3, maxItems: 8, items: { type: 'string' }, description: 'Los id de TODAS las etapas, cada uno una vez, en el orden correcto.' },
    sprite_final: cadena('Opcional. Sprite que se muestra al completar la última etapa (p. ej. la vaina abierta con semillas nuevas).'),
    semilla_azar: { type: 'integer', minimum: 1, maximum: 999999, description: 'Opcional. Semilla fija para barajar las tarjetas de la fase de ordenar.' },
    textos: {
      type: 'object',
      properties: {
        titulo_cuidar: cadena('Título de la fase de elegir condiciones, p. ej. "Cuida tu frijol".'),
        titulo_ordenar: cadena('Título de la fase de ordenar.'),
        instruccion_ordenar: cadena('Instrucción de la fase de ordenar, una oración.')
      },
      required: ['titulo_cuidar', 'titulo_ordenar', 'instruccion_ordenar']
    }
  },
  required: ['mecanica', 'tema', 'titulo', 'grado', 'objetivo', 'instrucciones', 'mensajes', 'arte', 'fuentes', 'max_errores', 'etapas', 'orden_correcto', 'textos']
};

module.exports = { esquema };
