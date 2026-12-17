# Arquitectura: generar el juego desde cero (A) vs. motor fijo + spec declarativa (B) vs. híbrido (C)


Leyenda de certeza usada en cada afirmación:
- **[D]** documentado en la fuente enlazada.
- **[M]** medido/ejecutado por mí en esta sesión (11 dic 2026, Node v26.11.1, descargas desde jsDelivr/npm); es evidencia directa pero de una sola corrida.
- **[E]** estimado o inferido (razonamiento mío a partir de lo documentado).
- **[NP]** no probado: plausible, pero nadie lo verificó en esta investigación.

Aviso sobre citas: las citas textuales en inglés se extrajeron con una herramienta automática de lectura de páginas; las cifras coinciden entre lecturas, pero conviene confirmar la literalidad exacta antes de pegarlas en el video o la descripción.

---

## 1. ¿Qué dice realmente «Harness design for long-running application development» (Anthropic) y los posts relacionados?

### Takeaway
El artículo describe un arnés de tres agentes (planner, generator, evaluator) que produce apps mucho mejores que una sola pasada, pero a un costo de horas y cientos de dólares por ejecución (6 h / $200 frente a 20 min / $9), y aun así el juego resultante tenía física defectuosa y un nivel imposible de superar. Para un producto que debe responder a un docente en minutos y con presupuesto cero, el arnés completo «desde cero» no es viable; lo reutilizable son sus ideas: planificador que amplía el pedido, evaluador separado que juega de verdad, y criterios de «terminado» acordados antes de construir.

### Cited Findings

**Ficha del artículo**
- [D] Publicado el 24 de marzo de 2026, autor Prithvi Rajasekaran (equipo Labs de Anthropic). — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Diseño planner / generator / evaluator**
- [D] Planner: expande un prompt de «1-4 sentences» a una especificación de producto completa; se le indicó «be ambitious about scope» y quedarse en contexto de producto y diseño técnico de alto nivel. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Generator: construye por sprints, una funcionalidad a la vez (React, Vite, FastAPI, SQLite y luego PostgreSQL), se autoevalúa al final de cada sprint, usa git y entrega a QA. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Evaluator: usa Playwright MCP para recorrer la app en ejecución como un usuario (UI, endpoints, estado de base de datos) y califica cada sprint con criterios de umbral duro; si un criterio queda bajo el umbral, el sprint falla. El artículo no publica los valores numéricos de los umbrales. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] «Sprint contracts»: antes de cada sprint el generator propone qué significa «done» y cómo se verificará; el evaluator revisa «until they agreed». Solo el sprint 3 tenía 27 criterios. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Criterios del experimento de frontend: design quality, originality, craft, functionality (los dos primeros con más peso). Criterios full-stack: product depth, functionality, visual design, code quality. Las corridas de frontend tomaron de 5 a 15 iteraciones y «stretched up to four hours». — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Ejemplo del «retro game maker» (Opus 4.5)**
- [D] Prompt: «Create a 2D retro game maker with features including a level editor, sprite editor, entity behaviors, and a playable test mode.» — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Corrida de un solo agente: 20 min, $9. Arnés completo: 6 h, $200; el artículo lo llama «over 20x more expensive». — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Fallas de la corrida en solitario: paneles de altura fija que dejaban «most of the viewport empty», flujo rígido, y lo más grave: las entidades aparecían pero «nothing responded to input» porque el cableado entre definiciones de entidades y el runtime del juego estaba roto. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Corrida con arnés: el planner produjo una «16-feature spec spread across ten sprints»; el modo de juego funcionaba, pero el personaje se «overlapped» con una plataforma tras saltar y un nivel generado por IA tenía un muro que el personaje no podía saltar (nivel no superable). — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Ejemplo DAW (Opus 4.6, arnés simplificado)**
- [D] Planner 4.7 min / $0.46; Build 1: 2 h 7 min / $71.08; QA 1: 8.8 min / $3.24; Build 2: 1 h 2 min / $36.89; QA 2: 6.8 min / $3.09; Build 3: 10.9 min / $5.88; QA 3: 9.6 min / $4.06. Total: 3 h 50 min / $124.70. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Qué falló / límites**
- [D] Sesgo de autoevaluación: los agentes terminan «confidently praising the work» aunque la calidad sea «obviously mediocre» para un humano. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Evaluador indulgente: al inicio Claude se convencía de que los fallos no eran graves y aprobaba igual; sigue «inclined to be generous towards LLM-generated outputs». — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Pruebas superficiales: el evaluador «tended to test superficially» y quedaron «undiscovered bugs in more deeply nested features». — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] «Context anxiety»: con Sonnet 4.5 la compactación no bastaba y hacían falta reinicios de contexto; con Opus 4.5 ese comportamiento desapareció en gran parte. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Límite sensorial: Claude «can't actually hear», lo que limitó la retroalimentación musical en el DAW. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**Lecciones sobre simplificar el arnés**
- [D] «every component in a harness encodes an assumption about what the model can't do on its own»; esas suposiciones deben ponerse a prueba con cada modelo nuevo. Con Opus 4.6 se eliminaron los sprints, se conservaron planner y evaluator, y el evaluator pasó a una sola pasada al final. Sin planner, el generator «under-scoped» la app. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**«Effective harnesses for long-running agents» (26 nov 2025, Justin Young)**
- [D] Dos roles con el mismo arnés y distinto prompt inicial: un «initializer agent that sets up the environment on the first run» y un «coding agent that is tasked with making incremental progress in every session». — [Anthropic Engineering](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [D] Lista de funcionalidades en JSON («over 200 features» en el clon de claude.ai), todas marcadas como fallidas al inicio; el agente solo puede cambiar el campo `passes`. Eligieron JSON porque el modelo lo altera indebidamente menos que un Markdown. — [Anthropic Engineering](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [D] Claude marcaba funcionalidades como completas tras pruebas unitarias o curl sin verificar de punta a punta; pedirle automatización de navegador y «do all testing as a human user would» mejoró mucho los resultados. Límite: con Puppeteer MCP no ve los modales `alert` nativos. — [Anthropic Engineering](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)

**«Building effective agents» (19 dic 2024)**
- [D] Distinción: «Workflows are systems where LLMs and tools are orchestrated through predefined code paths»; en los agentes los LLM «dynamically direct their own processes and tool usage». — [Anthropic Engineering](https://www.anthropic.com/engineering/building-effective-agents)
- [D] «We recommend finding the simplest solution possible, and only increasing complexity when needed.» y «We suggest that developers start by using LLM APIs directly.» — [Anthropic Engineering](https://www.anthropic.com/engineering/building-effective-agents)
- [D] Evaluator-optimizer: «one LLM call generates a response while another provides evaluation and feedback in a loop»; es «particularly effective when we have clear evaluation criteria». — [Anthropic Engineering](https://www.anthropic.com/engineering/building-effective-agents)
- [D] Prompt chaining con «programmatic checks» entre pasos; y diseño de herramientas: «Poka-yoke your tools. Change the arguments so that it is harder to make mistakes.» — [Anthropic Engineering](https://www.anthropic.com/engineering/building-effective-agents)

### Inferences
- [E] El dato más útil para la decisión: incluso con 6 h y $200, el juego generado desde cero tenía un nivel imposible y un fallo de colisión. Ese es exactamente el tipo de defecto que un docente no puede detectar ni reparar. Un motor fijo elimina la clase de errores «controles no conectados al runtime» porque ese cableado se escribe una sola vez a mano.
- [E] Matiz honesto: el ejemplo del artículo es una app completa (editor de niveles + editor de sprites + runtime), no un mini-juego de un archivo. Un mini-juego HTML suelto cuesta mucho menos que $9; la cifra no se traslada directamente, pero el patrón de fallos sí.
- [E] Lo trasladable a Tiza sin el costo: (1) planner que convierte la frase del docente en un diseño pedagógico explícito; (2) evaluador separado del generador; (3) «contrato» de criterios verificables antes de generar; (4) el evaluador debe jugar la partida, no leer el código.
- [E] «Criterios claros de evaluación» (condición que pide Building effective agents para el patrón evaluator-optimizer) son mucho más fáciles de definir sobre una spec declarativa (¿el nivel se puede ganar?, ¿el tiempo de caída coincide con la gravedad pedida?) que sobre código libre.
- [E] Evitar `alert()` en los juegos: los agentes con automatización de navegador no ven esos modales según el post de noviembre 2025.

### Gaps
- Los umbrales numéricos del evaluador no están publicados en el artículo.
- No hay cifras de Anthropic para modelos posteriores a Opus 4.6 (hoy existen Opus 5.x según la documentación de la API); no se sabe cuánto mejoró la generación de juegos desde cero en los modelos de finales de 2026.
- El artículo no mide tasa de éxito sobre muchas corridas; son casos únicos.

---

## 2. ¿Qué producen de forma fiable los LLM actuales cuando se les pide un juego HTML5 completo desde cero?

### Takeaway
La evidencia de 2026 coincide: los modelos frontera casi siempre entregan algo que arranca, pero «jugable de verdad» falla con frecuencia; el mejor agente medido alcanza 76.9 % de juegos «usables» y solo 20.2 % «excelentes», y los fallos típicos son de interacción (controles, reglas, estados de victoria/derrota), invisibles sin jugar. Añadir un probador automático que juega eleva la tasa de aprobación en decenas de puntos.

### Cited Findings
- [D] WebGameBench (arXiv 2605.17637, mayo 2026): 111 tareas, 12 agentes de código, 14 configuraciones; cada juego se construye, se sirve y se ejecuta en navegador real y recibe la etiqueta EXCELLENT / USABLE / UNUSABLE. Mejor resultado: «76.9% usable rate but only a 20.2% excellent rate». — [arXiv 2605.17637](https://arxiv.org/abs/2605.17637)
- [D] Tabla 1 del mismo trabajo (Excellent / Usable): opus-4-7 20.2 % / 76.9 %; opus-4-6 19.0 % / 73.0 %; gpt-5-5 16.4 % / 63.6 %; gemini-3.1-pro 15.9 % / 63.6 %; sonnet-4-5 7.8 % / 47.1 %. Tasa «usable» agregada por dificultad: D1 73.7 %, D2 76.1 %, D3 52.1 %, D4 12.6 %. — [arXiv 2605.17637 (HTML)](https://arxiv.org/html/2605.17637v2)
- [D] Definiciones: Excellent = «complete and stable satisfaction of main requirements»; Usable = «a playable main path with non-core defects»; Unusable = «failure to complete the core playable loop or to access the delivered application». — [arXiv 2605.17637 (HTML)](https://arxiv.org/html/2605.17637v2)
- [D] Fallos concretos de sus casos de estudio: entrada en blanco (Match3), una «Phaser physics exception» que rompe el bucle de control en Breakout, controles táctiles inestables en Tetris, progresión de nivel que no avanza, UNO que acepta jugadas ilegales y no cierra la partida cuando una mano queda vacía, falta de feedback de estado. El criterio humano lista además fallos para iniciar o terminar, bloqueos a mitad de partida, entrada principal rota y lógica de victoria/derrota incorrecta. El paper no da porcentajes por categoría. — [arXiv 2605.17637 (HTML)](https://arxiv.org/html/2605.17637v2)
- [D] Concordancia con revisión humana: 85.0 % en la frontera «usable», 50.0 % en la etiqueta exacta de tres niveles. — [arXiv 2605.17637 (HTML)](https://arxiv.org/html/2605.17637v2)
- [D] Play2Code / PlaytestArena (arXiv 2605.28258, mayo 2026): 200 tareas de juegos de navegador en ocho géneros; premisa: «Generating a game is not the same as making one playable.» Un agente generador más un probador GUI que juega e itera llega a 66.8 % de aprobación de rúbrica, 37.1 puntos sobre las líneas base de una sola pasada y 14.6 sobre las de agentic coding; mejora de forma monótona con cada ronda de refinamiento. — [arXiv 2605.28258](https://arxiv.org/abs/2605.28258)
- [D] OpenGame (arXiv 2604.18394, abril 2026): los LLM base «consistently stumble» al producir un juego jugable desde un diseño de alto nivel, «collapsing under cross-file inconsistencies, broken scene wiring, and logical incoherence». Su solución es un «Template Skill» (biblioteca creciente de esqueletos de proyecto) y un «Debug Skill» (protocolo de arreglos verificados); evalúan 150 prompts con Build Health, Visual Usability e Intent Alignment. — [arXiv 2604.18394](https://arxiv.org/abs/2604.18394)
- [D, solo desde el fragmento del buscador, no leí el texto completo] CreativeGame (arXiv 2604.19926) enumera fallos comunes en código HTML5 generado: funciones de bucle definidas pero nunca llamadas, `requestAnimationFrame` sin autollamada, llaves desbalanceadas, contexto de canvas ausente y acceso al DOM antes de `window.onload`. — [arXiv 2604.19926](https://arxiv.org/pdf/2604.19926)
- [D, solo desde el fragmento del buscador] El cookbook de Mistral para generar mini-juegos HTML5 menciona fallos prácticos: enemigos que no se pueden eliminar, detección de colisiones ausente, enemigos que aparecen dentro de muros. — [Mistral Docs](https://docs.mistral.ai/resources/cookbooks/mistral-agents-glm_game_generator-01-glm-game-generator)
- [D] Caso de Anthropic (ver sección 1): en una pasada, entidades que no responden a la entrada; con arnés completo, solapamiento con plataformas y un muro imposible de saltar. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)

### Inferences
- [E] Cifras derivadas de Play2Code por resta simple: una sola pasada ≈ 29.7 % de aprobación de rúbrica (66.8 − 37.1) y agentic coding sin probador ≈ 52.2 % (66.8 − 14.6). Es decir, sin un probador que juegue, entre la mitad y dos tercios de los juegos no cumplen su rúbrica.
- [E] Los fallos dominantes son de cableado e interacción (entrada, reglas, fin de partida), no de sintaxis; son justo los que un motor fijo resuelve una vez y para siempre.
- [E] Dos trabajos independientes (OpenGame con plantillas, Play2Code con probador) llegan a las dos piezas del híbrido: esqueletos reutilizables y verificación jugando.

### Gaps
- No encontré mediciones sobre los modelos de fines de 2026 (por ejemplo Opus 5.x) en generación de juegos de un solo archivo; los benchmarks cubren hasta opus-4-7 / gpt-5-5.
- No hay una tasa publicada específica de «niveles imposibles de ganar» en juegos HTML5 generados; solo casos (Anthropic) y evidencia en PuzzleScript (sección 4).
- WebGameBench parte de una spec estructurada larga, no de una frase de un docente; con pedidos de una línea el resultado probablemente sea peor, pero no está medido.
- No verifiqué el texto completo de CreativeGame ni del cookbook de Mistral.

---

## 3. ¿Qué motores/librerías web sirven para spec declarativa + un solo archivo HTML?

### Takeaway
Todas las candidatas son MIT e incrustables en un `<script>` dentro de un único HTML; la diferencia real está en el peso y en si la física se puede ejecutar sin navegador para probar los niveles. Matter.js (25 KiB gzip) y Planck.js (54 KiB gzip) corren en Node sin DOM y dieron resultados idénticos en corridas repetidas; Phaser 4 pesa ~1.5 MB minificado y Kaplay estable no se actualiza desde junio de 2025.

### Cited Findings

**Versiones, licencias y fechas (registro npm, consultado 11 dic 2026)**

| Librería | Última versión | Publicada | Licencia | Fuente |
|---|---|---|---|---|
| Phaser | 4.3.0 | 10 dic 2026 | MIT | [npm phaser](https://registry.npmjs.org/phaser) |
| Phaser 3 (última 3.x) | 3.90.0 | 23 may 2025 | MIT | [npm phaser](https://registry.npmjs.org/phaser) |
| Kaplay | 3001.0.19 (estable); `next` = 4000.0.0-alpha.28 (8 dic 2026) | 15 jun 2025 | MIT | [npm kaplay](https://registry.npmjs.org/kaplay) |
| Kaboom | 3000.1.17, marcado como obsoleto: «Kaboom is no longer maintained. Please use KAPLAY» | 13 nov 2023 | MIT | [npm kaboom](https://registry.npmjs.org/kaboom) |
| Matter.js | 0.20.0 | 23 jun 2024 | MIT | [npm matter-js](https://registry.npmjs.org/matter-js) |
| Planck.js | 1.5.1 | 12 oct 2026 | MIT | [npm planck](https://registry.npmjs.org/planck) |
| PixiJS | 8.23.0 | 11 nov 2026 | MIT | [npm pixi.js](https://registry.npmjs.org/pixi.js) |
| Three.js | 0.187.0 | 30 oct 2026 | MIT | [npm three](https://registry.npmjs.org/three) |

Todas las filas son [M] (lectura directa del registro).

**Tamaños [M]: archivo minificado descargado de jsDelivr y comprimido con `gzip -9`**

| Archivo | Minificado | gzip | URL |
|---|---|---|---|
| Phaser 4.3.0 `phaser.min.js` | 1 561 258 B (1525 KiB) | 408 361 B (399 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/phaser@4.3.0/dist/phaser.min.js) |
| Phaser 4.3.0 `phaser-arcade-physics.min.js` | 1 450 303 B | no medido | [jsDelivr API](https://data.jsdelivr.com/v1/packages/npm/phaser@4.3.0?structure=flat) |
| Phaser 3.90.0 `phaser.min.js` | 1 196 122 B (1168 KiB) | 314 865 B (307 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js) |
| Phaser 3.90.0 solo Arcade | 1 086 308 B (1061 KiB) | 282 293 B (276 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser-arcade-physics.min.js) |
| Kaplay 3001.0.19 `dist/kaplay.js` | 189 085 B (185 KiB) | 69 549 B (68 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/kaplay@3001.0.19/dist/kaplay.js) |
| Matter.js 0.20.0 `matter.min.js` | 83 476 B (82 KiB) | 25 786 B (25 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js) |
| Planck.js 1.5.1 `planck.min.js` | 297 211 B (290 KiB) | 54 799 B (54 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/planck@1.5.1/dist/planck.min.js) |
| PixiJS 8.23.0 `pixi.min.js` | 912 519 B (891 KiB) | 255 259 B (249 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.js) |
| Three.js 0.187.0 `three.module.min.js` | 392 177 B (383 KiB) | 89 395 B (87 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js) |
| Three.js 0.187.0 `three.core.min.js` | 422 062 B (412 KiB) | 105 283 B (103 KiB) | [jsDelivr](https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.core.min.js) |

**Phaser 3/4**
- [D] Phaser v4.0.0 «Caladan» salió el 10 de abril de 2026 con un renderizador WebGL nuevo; siguieron 4.1.0 (30 abr), 4.2.0 (19 jun), 4.2.1 (9 jul). Phaser afirma que la API pública es casi idéntica a la de v3 y que hay guía de migración. — [Phaser download](https://phaser.io/download/stable), [Phaser 3 vs 4](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4)
- [D] Arcade Physics: gravedad en `physics.arcade.gravity` (por defecto `{ x: 0, y: 0 }`), modificable en caliente con `this.physics.world.gravity`, y por cuerpo con `setGravity/​setGravityY` (se suma a la del mundo). Unidades: «Acceleration, gravity and drag are in pixels per second squared.» — [Phaser docs Arcade](https://phaser.io/oss/docs/phaser/concepts/physics/arcade)
- [D] `fixedStep` es `true` por defecto, con paso fijo de `1 / fps` s y `fps` 60; con `fixedStep: false` da un paso por frame escalado al tiempo del frame. — [Phaser docs Arcade](https://phaser.io/oss/docs/phaser/concepts/physics/arcade)
- [D] Formas: «A body is a rectangle or a circle»; los rectángulos no rotan; para cuerpos que rotan, se apilan o cuelgan de articulaciones, la documentación remite a Matter Physics (integrado en Phaser). — [Phaser docs Arcade](https://phaser.io/oss/docs/phaser/concepts/physics/arcade)

**Kaplay**
- [D] Gravedad con `setGravity(100)` y `setGravityDirection(vec2(0, -1))`; componentes `area()` (forma de colisión) y `body()` (sólido, con `isStatic`); eventos `onCollide`, `onCollideUpdate`, `onCollideEnd`; la guía menciona «one physics frame (1/50th of a second)». — [Kaplay physics guide](https://kaplayjs.com/docs/guides/physics/)
- [D] Se puede usar sin bundler con `<script src="https://unpkg.com/kaplay@3001.0.19/dist/kaplay.js"></script>`; la guía advierte que con ese esquema de archivos separados «you can't just open the `index.html`, you need to serve your files». — [Kaplay install](https://kaplayjs.com/docs/guides/install/)

**Matter.js**
- [D] `Runner.delta` es «The fixed timestep size used for `Engine.update` calls in milliseconds», por defecto `1000 / 60`; el Runner «favours a smoother user experience over perfect time keeping» y la documentación indica usar `Engine.update` directamente en un bucle propio para otros entornos. — [Matter.js Runner docs 0.20.0](https://brm.io/matter-js/docs/classes/Runner.html)
- [M] En Node v26.11.1, sin DOM (`typeof window === 'undefined'`), `Matter.Engine.create()` + `Engine.update(engine, 1000/60)` funciona; cambiar `engine.gravity.y` de 1 a 0.165 movió el impacto del paso 47 al 134; dos corridas iguales dieron el mismo resultado bit a bit. — paquete [matter-js 0.20.0](https://registry.npmjs.org/matter-js)

**Planck.js**
- [D] «Planck.js is JavaScript/TypeScript rewrite of Box2D physics engine for cross-platform HTML5 game development.» Licencia MIT. — [GitHub piqnt/planck.js](https://github.com/piqnt/planck.js)
- [M] En Node v26.11.1 sin DOM, `new planck.World({gravity})` + `world.step(1/60, 8, 3)` funciona y es repetible. Una bola soltada desde 9.5 m toca el suelo en el paso 83 con g = 9.8 (teórico √(2·9.5/9.8) = 1.39 s ≈ 83.5 pasos) y en el paso 204 con g = 1.62, gravedad lunar (teórico 3.42 s ≈ 205 pasos). — paquete [planck 1.5.1](https://registry.npmjs.org/planck)
- [M] Las dos simulaciones completas (varias corridas de 600 pasos en ambos motores) tardaron 61 ms en total. — misma prueba local

**PixiJS y Three.js**
- [M] Son solo renderizadores según sus paquetes (sin módulo de física propio en el build medido); PixiJS 8.23.0 pesa 249 KiB gzip y Three.js necesita `three.module.min.js` más `three.core.min.js`. — [npm pixi.js](https://registry.npmjs.org/pixi.js), [npm three](https://registry.npmjs.org/three)

### Inferences
- [E] Incrustar en un solo HTML: cualquiera de estos builds clásicos (UMD/IIFE) se puede pegar dentro de `<script>`; la licencia MIT exige conservar el aviso de copyright. Cuidado técnico: escapar cualquier `</script>` dentro del código incrustado. Con script clásico incrustado y recursos en data URI no hay peticiones de red, así que debería abrir con doble clic (`file://`); la advertencia de Kaplay aplica al esquema con módulos y archivos separados. No lo probé en navegador [NP].
- [E] Peso final del HTML: con Matter.js ~100 KB; con Planck ~320 KB; con Kaplay ~210 KB; con Phaser 4 ~1.6 MB. Todos son compartibles por WhatsApp o USB, pero Phaser multiplica por 15-19 el tamaño.
- [E] Para enseñar gravedad, Planck tiene una ventaja pedagógica concreta: trabaja en metros/segundos y el tiempo de caída simulado coincidió con la fórmula física (medido arriba). Matter.js usa unidades arbitrarias y arrastre de aire por defecto, así que «g = 9.8» no es literal sin calibrar.
- [E] La prueba en Node habilita la pieza clave del híbrido: una herramienta `simular_partida(spec)` que el agente llama para comprobar en milisegundos que un nivel se puede ganar, sin abrir navegador. Phaser y Kaplay atan la física a su bucle y al canvas; probarlos exige Playwright o jsdom [NP].
- [E] Riesgo de versión con Phaser: 4.3.0 salió ayer (10 dic 2026) y la mayoría del material de entrenamiento de los LLM es de Phaser 3; si un agente escribe código Phaser, conviene fijar versión. Con motor propio sobre Canvas 2D + Planck/Matter ese riesgo no existe porque el agente no escribe código de motor.
- [E] Riesgo de mantenimiento: Matter.js no publica versión desde junio de 2024 y Kaplay estable desde junio de 2025 (v4000 sigue en alfa). Para un prototipo no importa; para un producto sí.
- [E] Canvas 2D «a pelo» basta como capa de dibujo para formas, emojis y SVG; PixiJS y Three.js añaden peso sin aportar física, y 3D no encaja.

### Gaps
- No verifiqué si `Phaser.HEADLESS` permite correr Arcade Physics en Node sin DOM en la versión 4.3.
- No medí gzip del build Arcade de Phaser 4.3.0 ni confirmé en la documentación de Three.js que `three.module.min.js` requiere `three.core.min.js` (lo deduzco de la estructura del paquete).
- No probé abrir en `file://` un HTML con cada librería incrustada, ni rendimiento en computadoras escolares antiguas o tablets.
- La página de documentación de Planck sobre `World` devolvió 404; el uso de `world.step` está confirmado solo por mi prueba local.
- Determinismo: comprobado solo como «misma máquina, misma corrida, mismo resultado»; no entre navegadores o CPU distintas.

---

## 4. Arte previo: lenguajes declarativos de juegos y generadores guiados por spec

### Takeaway
Los lenguajes declarativos (PuzzleScript, VGDL) hacen que el LLM produzca juegos válidos con mucha más frecuencia cuando recibe ejemplos y retroalimentación del compilador, pero cada lenguaje cubre un solo género y el punto débil pasa a ser el diseño de niveles: pocos resultan resolubles y muchos son triviales. Los productos comerciales (Rosebud, GDevelop) convergen en «plantillas o comportamientos prefabricados + agente», no en generación libre.

### Cited Findings
- [D] ScriptDoctor (arXiv 2506.06524, jun 2025): describe PuzzleScript como «an expressive but highly constrained description language for turn-based puzzle games over 2D gridworlds», con un «small, fixed action space». El sistema se apoya en ejemplos humanos, usa errores de compilación del motor para guiar al LLM y agentes de búsqueda para probar los juegos. — [arXiv 2506.06524](https://arxiv.org/abs/2506.06524)
- [D] Resultados con GPT-4o (20 intentos por configuración): sin ejemplos ni razonamiento, compila 30 % y 0 % tiene algún nivel resoluble; con few-shot + CoT, compila 80 %, 55 % tiene algún nivel resoluble y solo 5 % tiene todos los niveles resolubles. — [arXiv 2506.06524 (HTML)](https://arxiv.org/html/2506.06524v1)
- [D] Por modelo (10 juegos cada uno): GPT-4o compila 67 % / algún nivel resoluble 40 % / todos 7 %; o1: 87 % / 67 % / 7 %; o3-mini: 93 % / 47 % / 20 %. El LLM tiene hasta 10 intentos; un juego cuenta como éxito si compila y cada nivel tiene solución de más de 10 movimientos; el buscador BFS se detiene en 1 M de nodos. — [arXiv 2506.06524 (HTML)](https://arxiv.org/html/2506.06524v1)
- [D] Limitaciones declaradas: «Without finetuning, LLMs struggle with the kind of spatial reasoning at work in level generation»; «Often, ScriptDoctor outputs levels that admit overly short solutions»; complicar un nivel «often only amounts to stretching the level out by a few rows or columns, or adding some scattered obstacles»; la resolubilidad puede ser insuficiente para saber si la mecánica está rota respecto de la intención. — [arXiv 2506.06524 (HTML)](https://arxiv.org/html/2506.06524v1)
- [D] «Game Generation via Large Language Models» (Hu, Zhao, Liu; IEEE CoG 2024): marco que genera reglas y niveles a la vez («game rules and levels simultaneously») sobre VGDL, variando el contexto del prompt. — [arXiv 2404.08706](https://arxiv.org/abs/2404.08706)
- [D, solo desde el fragmento del buscador] VGDL representa niveles y reglas de juegos 2D basados en sprites y con él se han modelado 195 juegos. — [arXiv 2404.08706 (HTML)](https://arxiv.org/html/2404.08706v2)
- [D] Rosebud AI: herramienta en navegador donde el usuario describe el concepto y un agente («Rosie») genera código, mecánicas y visuales; ofrece plantillas 2D/3D (por ejemplo, plantilla de rompecabezas y «2D Maker» para side-scrollers), clonar proyectos y «Create from scratch»; tiene página para educadores. Es material comercial del proveedor. — [Rosebud templates](https://canvas.play.rosebud.ai/g/templates), [Rosebud education](https://lab.rosebud.ai/education)
- [D] GDevelop (blog del proveedor, 30 jun 2026, Marcos Codas): «The easy part got easier. The hard part didn't move.»; propone comportamientos prefabricados («drag a platformer or top-down behavior onto an object») para no gastar tokens reconstruyendo problemas resueltos; su AI Agent crea el objeto, añade el comportamiento, escribe la lógica de eventos y lo coloca en escena, y «every event it creates is visible and editable afterward». Son afirmaciones promocionales sin datos. — [GDevelop blog](https://gdevelop.io/blog/why-use-gdevelop-when-you-can-use-ai)
- [D, fuentes secundarias en conflicto] Gemini Canvas genera apps y juegos desde lenguaje natural y deja copiar el código; una comparativa dice que el resultado del plan gratuito se puede compartir y otra prueba tuvo que usar cuenta de pago para compartir por enlace. — [Taskade](https://www.taskade.com/blog/ai-game-generators.md); contradicho por [Appy Pie](https://www.appypie.com/blog/best-ai-game-generators)
- [D, solo título de noticia, sin leer] Google Labs presentó una herramienta experimental de creación de juegos con IA llamada Pillowfort. — [Game Developer](https://www.gamedeveloper.com/pc/google-unveils-another-experimental-ai-game-dev-tool-called-pillowfort)

### Inferences
- [E] Lección de expresividad: un lenguaje declarativo es fiable dentro de su género y mudo fuera de él. PuzzleScript no puede expresar gravedad continua; un motor de física no puede expresar un Sokoban sin añadirlo. Por eso el híbrido realista es «pocas mecánicas, cada una con su mini-esquema», no un lenguaje universal.
- [E] Con spec declarativa el problema se desplaza de «¿arranca?» a «¿el nivel se puede ganar y no es trivial?». En ScriptDoctor, incluso el mejor modelo solo logró todos los niveles resolubles en 20 % de los juegos. Conclusión práctica: el verificador de «ganable» (simulación o búsqueda) no es opcional, y conviene que los niveles salgan de parámetros acotados o de generadores procedurales que garanticen solución, no de mapas dibujados libremente por el LLM.
- [E] Los ejemplos en el prompt pesan mucho (compila 30 % → 70-80 % con few-shot): incluir 2-3 specs completas de ejemplo por mecánica es de las inversiones más rentables.
- [E] Originalidad: generadores genéricos de juegos por prompt ya existen (Rosebud, Gemini Canvas, GDevelop). El diferenciador defendible es el ángulo docente: objetivo de aprendizaje explícito, parámetros físicos reales verificados por simulación, archivo único sin conexión y en español.

### Gaps
- No obtuve cifras del paper de VGDL (tasa de juegos parseables/jugables ni modelos usados); el resumen no las incluye.
- No confirmé que el agente de GDevelop edite el JSON del proyecto ni el formato de ese archivo.
- Websim: sin fuente primaria útil; no pude confirmar si exporta un único HTML.
- Rosebud no documenta públicamente su motor interno ni tasas de éxito; no confirmé que use Phaser.
- La situación de compartir en Gemini Canvas gratuito queda sin resolver por fuentes contradictorias.

---

## 5. Salida estructurada: ¿qué tan fiable es emitir una spec JSON validada por JSON Schema?

### Takeaway
En Claude y Gemini la salida estructurada usa decodificación restringida, así que el JSON sale siempre parseable y con la forma del esquema (salvo rechazo o corte por `max_tokens`); lo que no garantizan es que los valores tengan sentido. En Claude además no se aplican rangos numéricos ni longitudes, de modo que el motor debe validar y acotar valores por su cuenta.

### Cited Findings

**Claude API**
- [D] Dos funciones: salidas JSON (`output_config.format`) y uso estricto de herramientas (`strict: true`). Garantía: «Structured outputs guarantee schema-compliant responses through constrained decoding», «Always valid: No JSON parsing errors», «Reliable: No retries needed for schema violations». Estado estable, sin cabecera beta, disponible en todos los modelos. — [Claude Docs: structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] Casos en que la salida puede no cumplir el esquema: rechazo (`stop_reason: "refusal"`) y corte por límite (`stop_reason: "max_tokens"`, «The output might be incomplete and not match your schema»). — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] Enum: no se garantiza la capitalización exacta de valores `enum`/`const`; se recomienda comparar sin distinguir mayúsculas. — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] No soportado: esquemas recursivos, `oneOf`, `not`, restricciones numéricas (`minimum`, `maximum`, `multipleOf`), de cadena (`minLength`, `maxLength`), de arreglos más allá de `minItems` 0 o 1, y `additionalProperties` distinto de `false`. Usar algo no soportado da error 400. — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] Límites de complejidad por petición: 20 herramientas estrictas, 24 parámetros opcionales en total, 16 parámetros con tipos unión (`anyOf` o arreglos de tipos); además hay límites internos («Schema is too complex for compilation») y un tiempo máximo de compilación de 180 segundos. — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] Primera petición con un esquema nuevo tiene latencia extra por compilar la gramática; la gramática compilada se guarda 24 horas desde el último uso. — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [D] Orden de propiedades: primero las requeridas y luego las opcionales, cada grupo en el orden del esquema. Mapas con claves arbitrarias no son posibles; se recomienda arreglo de pares `key`/`value`. Incompatible con citas y con prefill; compatible con streaming y batch. — [Claude Docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

**Gemini API**
- [D] La documentación (ahora redirige de ai.google.dev a aistudio.google.com) configura la salida con un objeto `response_format` con `mime_type` "application/json" y `schema`; dice que la salida estructurada «ensures predictable, type-safe results». Los ejemplos usan `gemini-4-hydrogen`. — [Gemini API: structured output](https://aistudio.google.com/docs/structured-output)
- [D] Advertencias: «always validate values in your application» e «Implement robust error handling for schema-compliant but semantically incorrect outputs.» — [Gemini API](https://aistudio.google.com/docs/structured-output)
- [D] Subconjunto soportado: tipos básicos y `null`, `properties`, `required`, `additionalProperties`, `enum`, `format`, `minimum`/`maximum`, `items`, `prefixItems`, `minItems`/`maxItems` (estos sí se aplican). No se aplican y se descartan en silencio: `minLength`, `maxLength`, `minProperties`, `maxProperties`, `uniqueItems`, `contains`. — [Gemini API](https://aistudio.google.com/docs/structured-output)
- [D] Esquemas demasiado complejos (estados, ramificación, profundidad) se rechazan con «`400 INVALID_ARGUMENT`»; se aconseja aplanar objetos, reducir opcionales y ramas de enum/anyOf y acortar nombres de propiedades. — [Gemini API](https://aistudio.google.com/docs/structured-output)

### Inferences
- [E] La spec del juego debe diseñarse para estas restricciones: plana, casi todo requerido (límite de 24 opcionales en Claude), sin recursión, mecánica y condiciones de victoria como `enum`, y listas en vez de mapas. Las variantes por mecánica es mejor resolverlas con un esquema por mecánica (dos llamadas: elegir mecánica, luego rellenar su esquema) que con un `anyOf` grande, por el límite de 16 uniones.
- [E] La validez sintáctica queda prácticamente resuelta; el riesgo residual es semántico (gravedad 0, plataforma inalcanzable, pregunta con respuesta errónea). Hace falta una segunda capa: validador propio que acote rangos (en Claude no hay `minimum`/`maximum`), más simulación de «ganable», más revisión de contenido pedagógico por un evaluador.
- [E] Los errores del validador y de la simulación son el mejor insumo para el bucle de reparación del agente, igual que los errores de compilación en ScriptDoctor.
- [E] Fijar `max_tokens` holgado y tratar `refusal`/`max_tokens` como reintentos explícitos evita el único caso documentado de JSON roto.
- [E] Los nombres de campos de Gemini cambiaron respecto de la documentación anterior (`response_mime_type`/`response_schema`); hay que seguir la versión del SDK que se instale.

### Gaps
- No encontré una tasa empírica independiente de cumplimiento de esquema para ninguno de los dos proveedores; solo la garantía del fabricante.
- La página de Gemini no detalla qué modelos soportan salida estructurada ni condiciones del nivel gratuito; no verifiqué cuotas gratuitas vigentes de ningún proveedor (relevante por el presupuesto cero).
- No probé latencia real de compilación de gramática con un esquema del tamaño de una spec de juego.

---

## 6. Comparación A / B / C y recomendación para 2 personas

### Takeaway

### Cited Findings
- [D] Costo y resultado de A con arnés completo: 6 h y $200 por una app de juegos, con nivel imposible y fallo de colisión; en una pasada (20 min, $9) la entrada no respondía. — [Anthropic Engineering](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Techo actual de A medido: mejor agente 76.9 % usable / 20.2 % excelente; una sola pasada queda 37.1 puntos por debajo de generar + probar jugando. — [arXiv 2605.17637](https://arxiv.org/abs/2605.17637), [arXiv 2605.28258](https://arxiv.org/abs/2605.28258)
- [D] Límite de B puro: un lenguaje declarativo es «highly constrained» a su género y los niveles generados suelen ser triviales o irresolubles (todos los niveles resolubles en 5-20 % de los juegos). — [arXiv 2506.06524 (HTML)](https://arxiv.org/html/2506.06524v1)
- [D] Respaldo de C: plantillas reutilizables + protocolo de depuración (OpenGame) y probador que juega (Play2Code) son las dos mejoras con evidencia; los productos comerciales usan plantillas/comportamientos + agente. — [arXiv 2604.18394](https://arxiv.org/abs/2604.18394), [arXiv 2605.28258](https://arxiv.org/abs/2605.28258), [GDevelop blog](https://gdevelop.io/blog/why-use-gdevelop-when-you-can-use-ai)
- [D] Guía de Anthropic aplicable: solución más simple posible; evaluator-optimizer cuando hay criterios claros; verificación programática entre pasos; herramientas a prueba de errores. — [Anthropic Engineering](https://www.anthropic.com/engineering/building-effective-agents)
- [M] Viabilidad técnica del verificador: Planck y Matter simulan en Node sin navegador, de forma repetible, en milisegundos. — prueba local sobre [planck 1.5.1](https://registry.npmjs.org/planck) y [matter-js 0.20.0](https://registry.npmjs.org/matter-js)

### Inferences

**Comparación (todo [E], apoyado en lo citado arriba)**

| Criterio | A: código desde cero | B: motor fijo + spec | C: mecánicas parametrizadas + spec + ganchos acotados |
|---|---|---|---|
| Fiabilidad en demo en vivo | Baja-media: ~1 de 4 inservible en el mejor caso medido | Alta: el cableado se escribe una vez | Alta si los ganchos son opcionales y acotados |
| Tiempo y costo por juego | Minutos a horas, muchos tokens | Segundos, una o dos llamadas | Segundos a un par de minutos con el bucle de verificación |
| Variedad entre pedidos | Máxima en teoría | La que quepa en el esquema | Mecánica + parámetros + contenido + arte + condiciones |
| Verificable automáticamente | Difícil: hay que jugar en navegador | Fácil: validar + simular | Fácil: igual que B |
| «Trabajo real de agentes» | Muy visible pero frágil | Riesgo de parecer un formulario | Visible: planifica, usa herramientas, lee resultados, repara |
| Archivo único sin conexión | Sí, pero cada archivo es distinto y sin probar | Sí: plantilla + JSON incrustado | Sí |
| Esfuerzo para 2 personas | Poco código, mucho tiempo depurando prompts | Motor: 8-10 h | Motor + 3-4 mecánicas: 10-12 h |

**Diseño recomendado (C mínimo)**
- [E] Runtime: un `plantilla.html` con Canvas 2D + Planck.js incrustado (~320 KB) y la spec como `<script type="application/json">`. Alternativa si prefieren menos peso o API más simple: Matter.js (~100 KB), calibrando unidades. Phaser 4 y Kaplay quedan descartados para este caso por peso, dificultad de prueba sin navegador y, en Phaser, versión recién publicada.
- [E] Mecánicas iniciales, elegidas porque comparten el mismo núcleo físico: (1) lanzamiento/puntería con proyectil, (2) aterrizaje suave tipo módulo lunar, (3) recoger y clasificar objetos que caen, (4) recorrido con preguntas-puerta que mezcla contenido de cualquier materia. Las tres primeras cubren el ejemplo de la gravedad; la cuarta permite pedidos no físicos (historia, lenguaje, matemáticas).
- [E] Agentes y herramientas: Planificador pedagógico (grado, objetivo de aprendizaje, idea errónea a corregir, mecánica elegida y por qué) → Diseñador (spec JSON con salida estructurada) → herramientas deterministas `validar_spec` y `simular_partida` (bot que juega en Node y devuelve si ganó, en cuántos intentos, tiempos de caída) → Crítico separado (¿la dificultad corresponde al grado?, ¿el texto es correcto y está en español claro?) → reparación de la spec, con tope de 2-3 rondas → empaquetado en un HTML. Mostrar ese registro en pantalla y en el video sostiene el criterio de agentes.
- [E] Ganchos de código: dejarlos fuera del camino crítico. Si sobra tiempo, permitir solo sprites SVG generados por el agente y expresiones matemáticas evaluadas por un intérprete propio; no `eval` de JavaScript libre en un archivo que abrirán niños.

**Qué puede variar de verdad entre dos pedidos (todo [E])**
- Mecánica: elección entre las 3-4 disponibles y combinación de niveles de distinta mecánica en una misma secuencia. No varía: mecánicas fuera de la biblioteca.
- Parámetros físicos: vector de gravedad por nivel (Tierra 9.8, Luna 1.62, Marte, cero), masa, rebote, fricción, arrastre de aire, empuje, viento. Con Planck los valores son los reales en m/s².
- Contenido: objetivo de aprendizaje, textos, preguntas y respuestas, pistas, retroalimentación al fallar, narrativa, grado y dificultad, número de niveles.
- Arte y sonido: paleta, fondos, personajes como emoji o SVG generado, efectos sintetizados con WebAudio. No varía: estilo de animación del motor.
- Condiciones de victoria y derrota: conjunto cerrado de predicados componibles (llegar a zona, aterrizar por debajo de cierta velocidad, acertar N de M, recoger N, terminar antes de T, máximo de intentos).
- Disposición de niveles: posiciones de plataformas, objetivos y obstáculos dentro de rangos, siempre comprobadas por simulación antes de entregar.

- No se probó el flujo completo con ningún modelo; las tasas de éxito del diseño C son una expectativa, no una medición.
- No se determinó qué modelo y qué cuota gratuita usará el equipo; de eso dependen latencia, número de rondas de reparación posibles y si conviene Claude o Gemini para la salida estructurada.
- No se evaluó accesibilidad ni uso táctil en celulares de alumnos, que puede pesar en el criterio de utilidad.
