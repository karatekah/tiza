'use strict';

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

module.exports = { esquema };
