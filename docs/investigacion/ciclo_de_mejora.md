# Ciclo automático de mejora y verificación para juegos web educativos generados por LLM

Fecha de las notas: 11 de diciembre de 2026. Etiquetas usadas en cada afirmación:
**[D]** documentado en la fuente enlazada · **[E]** estimado o derivado por cálculo propio · **[NP]** no probado · **[P]** probado en esta investigación (Playwright 1.66.0 + Chromium headless shell en Linux; script temporal en `/tmp/claude-1000/s/652646942331/scratchpad/pwtest/clock_test.js`, se pierde al reiniciar).
Las citas en inglés se extrajeron con un lector automático de páginas; conviene comprobar la literalidad antes de proyectarlas.

## 1. ¿Qué dice Anthropic sobre el agente evaluador, el patrón evaluador-optimizador y cuándo vale la pena el multiagente?

### Takeaway
Anthropic separa generador y evaluador porque el modelo que construye califica su propio trabajo con indulgencia; el evaluador usa Playwright MCP para usar la aplicación como un usuario y reprueba con umbrales duros por criterio. El mismo artículo advierte que cada pieza del arnés es un supuesto sobre lo que el modelo no puede hacer solo, y que con modelos mejores quitaron sprints y dejaron una sola pasada de QA al final; el multiagente cuesta 3-10 veces más tokens y solo se justifica en tres situaciones.

### Cited Findings

**«Harness design for long-running application development» (Prithvi Rajasekaran, Anthropic Labs, 24 mar 2026)**
- [D] Autoevaluación: los agentes tienden a «confidently praising the work» aunque la calidad sea «obviously mediocre», y «reliably skew positive when grading their own work» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Separar roles ayuda porque ajustar «a standalone evaluator to be skeptical turns out to be far more tractable than making a generator critical of its own work»; aun así el evaluador sigue siendo un LLM «inclined to be generous towards LLM-generated outputs» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Uso de navegador: «the evaluator used the Playwright MCP to click through the running application the way a user would», probando interfaz, endpoints y estado de base de datos; en el experimento de frontend el evaluador «would navigate the page on its own, screenshotting and carefully studying the implementation before producing its assessment» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Criterios de frontend (cuatro): design quality, originality, craft, functionality; los dos primeros pesaban más. Criterios full-stack: product depth, functionality, visual design, code quality. No se publican pesos ni umbrales numéricos — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Umbral duro: «Each criterion had a hard threshold, and if any one fell below it, the sprint failed and the generator got detailed feedback on what went wrong» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Contratos de sprint: antes de cada sprint «the generator and evaluator negotiated a sprint contract», acordando qué significa «done» antes de escribir código; la comunicación era por archivos (un agente escribe, el otro lee y responde). El contrato del sprint 3 tenía 27 criterios — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Arquitectura: planificador (expande un prompt de 1-4 frases a una especificación, a alto nivel para evitar errores en cascada), generador y evaluador — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Iteraciones y costo: en frontend, 5 a 15 iteraciones por generación y ejecuciones de hasta 4 horas. Editor de juegos retro con Opus 4.5: agente solo 20 min y 9 USD; arnés completo 6 h y 200 USD. DAW con Opus 4.6: 3 h 50 min y 124,70 USD en total, con tres rondas construir/QA (QA de 6,8 a 9,6 min y 3-4 USD cada una) — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] En la versión del agente solo, el juego no funcionaba: «More to the point, the actual game was broken. My entities appeared on screen but nothing responded to input» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] El progreso no es monótono: «While scores generally improved over iterations, the pattern was not always cleanly linear. I regularly saw cases where I preferred a middle iteration over the last one» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Tras cada evaluación el generador decide: «refine the current direction if scores were trending well» o «pivot to an entirely different aesthetic if the approach wasn't working» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Calibración: «Out of the box, Claude is a poor QA agent»; al principio encontraba fallos reales y luego se convencía de que no eran graves y aprobaba. Se corrigió leyendo registros y ajustando el prompt durante varias rondas, y con ejemplos few-shot con desglose de puntajes, que redujeron la deriva de puntuación — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Fallos que atrapó el evaluador: herramienta de relleno que solo pintaba en los extremos del arrastre; borrado de entidades que exigía dos condiciones a la vez (`LevelEditor.tsx:892`); una ruta FastAPI definida en mal orden (error 422); en el DAW, clips que no se podían arrastrar — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Límites del evaluador: se le escaparon pequeños problemas de maquetación y fallos en funciones muy anidadas — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Lo que se retiró al mejorar los modelos: los reinicios de contexto (Opus 4.5 ya no mostraba «context anxiety»); con Opus 4.6, «I started by removing the sprint construct entirely» y el evaluador pasó a «a single pass at the end of the run». El planificador se mantuvo porque sin él «the generator under-scoped» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Principio general: «every component in a harness encodes an assumption about what the model can't do on its own»; «the evaluator is not a fixed yes-or-no decision. It is worth the cost when the task sits beyond what the current model does reliably solo» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)

**«Building effective agents» (Erik S. y Barry Zhang, 19 dic 2024)**
- [D] Evaluador-optimizador: «one LLM call generates a response while another provides evaluation and feedback in a loop»; es «particularly effective when we have clear evaluation criteria, and when iterative refinement provides measurable value» — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- [D] Simplicidad: «we recommend finding the simplest solution possible, and only increasing complexity when needed» — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- [D] Los agentes deben obtener «ground truth» del entorno en cada paso (resultados de herramientas, ejecución de código) y es habitual incluir «stopping conditions (such as a maximum number of iterations) to maintain control» — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- [D] La propia página avisa de que parte de las herramientas descritas cambió desde 2024 — [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)

**«Building multi-agent systems: when and how to use them» (Cara Phillips et al., 23 ene 2026)**
- [D] Tres situaciones en que varios agentes superan a uno: «when context pollution degrades performance», «when tasks can run in parallel», «when specialization improves tool selection or task focus». Fuera de ellas, «the coordination costs typically exceed the benefits» — [Claude blog](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)
- [D] Sobrecosto: «multi-agent implementations typically use 3-10x more tokens than single-agent approaches for equivalent tasks» — [Claude blog](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)
- [D] Subagente verificador: «a dedicated agent whose sole responsibility is testing or validating the main agent's work»; puede hacer pruebas de caja negra sin el historial de construcción. Su fallo principal: «marking outputs as passing without thorough testing»; se contrarresta con criterios concretos, comprobaciones exhaustivas, pruebas negativas e instrucciones explícitas — [Claude blog](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)
- [D] Dividir por tipo de trabajo (uno programa, otro prueba, otro revisa) «creates constant coordination overhead»; se recomienda dividir por el contexto que cada pieza necesita — [Claude blog](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)

**Otras guías de Anthropic**
- [D] Ciclo del agente: «gather context -> take action -> verify work -> repeat». «The best form of feedback is providing clearly defined rules for an output, then explaining which rules failed and why». El LLM como juez «is generally not a very robust method, and can have heavy latency tradeoffs» — [Building agents with the Claude Agent SDK, 29 sep 2025](https://claude.com/blog/building-agents-with-the-claude-agent-sdk)
- [D] Sin que se le pida, Claude tendía a «mark a feature as complete without proper testing»; verificó bien «once explicitly prompted to use browser automation tools and do all testing as a human user would», y eso «dramatically improved performance». Sigue abierto si conviene un solo agente o varios — [Effective harnesses for long-running agents, 26 nov 2025](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)

### Inferences
- [E] Para un juego pequeño en un solo archivo HTML, lo que justifica un evaluador aparte no es el tamaño de la tarea sino el sesgo de autoevaluación y que el juego puede verse bien y no responder a los controles (el fallo exacto que describe el artículo).
- [E] Los contratos de sprint se pueden reducir a un único «contrato de juego» escrito por el planificador antes de generar: objetivo de aprendizaje, hechos que deben ser ciertos, controles, condición de victoria y pruebas que se ejecutarán. Cumple la misma función (acordar «terminado» antes del código) sin negociación entre agentes.
- [E] Como las reglas claras son la mejor retroalimentación y el juez LLM es poco robusto, lo razonable es que la mayor parte del veredicto salga de comprobaciones de código y que el LLM evaluador se reserve para lo que el código no puede medir (claridad pedagógica, texto en español, coherencia visual).
- [E] Dos roles LLM con contexto separado (generador y evaluador) más un planificador ligero encajan en las situaciones 1 y 3 del artículo multiagente. Más agentes no tienen respaldo en estas fuentes para una tarea de este tamaño.

### Gaps
- Anthropic no publica los umbrales numéricos ni el prompt del evaluador; hay que fijarlos por prueba propia.
- Los costos citados (9 a 200 USD por ejecución) corresponden a aplicaciones completas con Opus; no hay cifra publicada para juegos de un solo archivo. El costo real del ciclo propuesto está sin medir.
- No revisé la documentación actual de subagentes del Claude Agent SDK (parámetros, límites de turnos).

## 2. ¿Qué opciones de automatización de navegador sirven para jugar el juego en modo headless?

### Takeaway
La biblioteca Playwright (1.66.0) es la opción más directa: un script de Node carga el HTML, envía teclas y clics, evalúa JavaScript en la página, lee errores de consola y captura pantallas, y además trae el reloj falso que las otras opciones no ofrecen de serie. Playwright MCP y Chrome DevTools MCP sirven cuando se quiere que el modelo conduzca el navegador paso a paso, pero ese modo es más lento y gasta más tokens.

### Cited Findings

**Versiones al 11 dic 2026 (registro npm)**
| Paquete | Versión | Node requerido | Tamaño del paquete (sin navegador) | Fuente |
|---|---|---|---|---|
| `playwright` | 1.66.0 | >=20 | 5,1 MB + `playwright-core` 14,1 MB | [npm](https://www.npmjs.com/package/playwright) [D] |
| `@playwright/mcp` | 0.0.87 | >=20 | 0,1 MB | [npm](https://www.npmjs.com/package/@playwright/mcp) [D] |
| `chrome-devtools-mcp` | 1.16.0 | ^20.19, ^22.12 o >=23 | 11,6 MB | [npm](https://www.npmjs.com/package/chrome-devtools-mcp) [D] |
| `puppeteer` | 26.1.0 | >=22.12 | `puppeteer-core` 6,6 MB | [npm](https://www.npmjs.com/package/puppeteer) [D] |
| `pixelmatch` | 8.0.0 | — | 37 KB | [npm](https://www.npmjs.com/package/pixelmatch) [D] |

**Playwright (biblioteca)**
- [D] La 1.66 trae Chromium 160.0.8195.19, Firefox 162.0 y WebKit 27.2 — [Release notes](https://playwright.dev/docs/release-notes)
- [D] Instalación: `npx playwright install --with-deps chromium` instala navegador y dependencias del sistema; `--only-shell` instala solo el «chromium headless shell», que es el que se usa por defecto en modo headless. Con `channel: 'chromium'` se usa el nuevo modo headless (el Chrome real) — [Browsers](https://playwright.dev/docs/browsers)
- [D] Caché de navegadores: Linux `~/.cache/ms-playwright`, Windows `%USERPROFILE%\AppData\Local\ms-playwright`; se cambia con `PLAYWRIGHT_BROWSERS_PATH`. Se puede usar el Chrome ya instalado con `channel: 'chrome'` — [Browsers](https://playwright.dev/docs/browsers)
- [D] Tamaño: los navegadores ocupan «a few hundred megabytes»; el ejemplo en macOS muestra ~281 MB para Chromium — [Browsers](https://playwright.dev/docs/browsers)
- [P] En esta máquina Linux: `chromium-*` ocupa 364-390 MB por revisión y `chromium_headless_shell-*` 254-262 MB (`du -sh ~/.cache/ms-playwright/*`).
- [D] Teclado: `locator.press('Shift+ArrowLeft')` produce una pulsación; nombres de tecla como `ArrowDown`, `Enter`, `Backspace`. Ratón: `click({ position: { x, y } })`, `page.mouse.down()`, `page.mouse.up()`, `page.mouse.wheel()`; arrastre manual con `hover()`, `mouse.down()`, `mouse.move()`, `mouse.up()` — [Input](https://playwright.dev/docs/input)
- [P] `page.keyboard.press('ArrowRight')`, `keyboard.down/up('Space')` y `page.mouse.click(100, 100)` llegaron a un `keydown` registrado en `window` de una página con canvas (el estado del juego cambió de x=200 a x=210).
- [D] `page.evaluate(fn, arg)` devuelve el valor de la función ejecutada en la página. `page.addInitScript()` se evalúa «after the document was created but before any of its scripts were run» y en cada navegación — [Page API](https://playwright.dev/docs/api/class-page)
- [D] Evento `console`: se emite cuando el JavaScript de la página llama a la API de consola. Evento `pageerror`: «Emitted when an uncaught exception happens within the page». Evento `crash`: cuando la página se cae. `page.consoleMessages()` y `page.pageErrors()` devuelven los últimos 200 — [Page API](https://playwright.dev/docs/api/class-page)
- [D] `page.screenshot()` acepta `path`, `type` (png por defecto), `clip`, `fullPage` y `animations: "disabled"` (detiene animaciones CSS, transiciones y Web Animations). `page.waitForFunction()` retorna cuando la función devuelve un valor verdadero — [Page API](https://playwright.dev/docs/api/class-page)
- [D] Desde la 1.62 Playwright incluye el servidor MCP y `playwright-cli` (`npx playwright mcp`, `npx playwright cli`); desde la 1.56 existen los Playwright Test Agents (planner, generator, healer) — [Release notes](https://playwright.dev/docs/release-notes)

**Playwright MCP (`@playwright/mcp`)**
- [D] Alta: `npx @playwright/mcp@latest`; en Claude Code, `claude mcp add playwright npx @playwright/mcp@latest`. Requiere Node 20 o superior — [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)
- [D] Abre el navegador con ventana por defecto; `--headless` lo oculta. Otras opciones: `--browser`, `--isolated`, `--no-sandbox`, `--viewport-size`, `--caps` (vision, pdf, devtools) — [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)
- [D] Trabaja sobre el árbol de accesibilidad, «not pixel-based input». Herramientas: `browser_navigate`, `browser_click`, `browser_press_key`, `browser_snapshot`, `browser_take_screenshot`, `browser_console_messages`, `browser_evaluate`, `browser_wait_for` (hasta 30 s), `browser_network_requests`. Con `--caps vision` se añaden `browser_mouse_click_xy`, `browser_mouse_move_xy`, `browser_mouse_drag_xy`, entre otras — [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)
- [D] El README indica que con un agente de código puede convenir CLI + skills porque gasta menos tokens, y que MCP «remains relevant for specialized agentic loops». También: Playwright MCP «is **not** a security boundary» — [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)

**Chrome DevTools MCP**
- [D] Alta con `npx chrome-devtools-mcp@latest`; requiere Node LTS y Chrome estable actual; admite oficialmente Google Chrome y Chrome for Testing. Opciones: `--headless`, `--isolated`, `--slim`, `--executablePath`. Recoge estadísticas de uso por defecto (`--no-usage-statistics` las desactiva) — [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp)
- [D] 68 herramientas; las útiles aquí: `press_key`, `click`, `drag`, `type_text`, `navigate_page`, `wait_for`, `evaluate_script`, `list_console_messages`, `take_screenshot`, `take_snapshot`, `emulate`, `screencast_start/stop`. `click_at` (coordenadas) exige `--experimentalVision=true` — [Tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md)

**Puppeteer**
- [D] Versión 26.1.0; arranca en headless por defecto; `headless: 'shell'` usa `chrome-headless-shell`, más rápido cuando no hace falta todo Chrome — [Puppeteer headless modes](https://pptr.dev/guides/headless-modes)

### Inferences
- [E] Un canvas no expone su contenido en el árbol de accesibilidad, así que `browser_snapshot` y `take_snapshot` ven poco o nada del juego; con MCP harían falta las herramientas por coordenadas (`--caps vision`, `click_at`) o `browser_evaluate` sobre un gancho de pruebas.
- [E] Para este producto conviene exponer al agente una sola herramienta propia, `probar_juego(html) → informe JSON`, implementada con la biblioteca Playwright, en lugar de dejar que el modelo pulse teclas una a una vía MCP: el informe es determinista, barato y repetible, y sigue siendo trabajo real del agente (decide si reparar, qué reparar y cuándo parar).
- [E] Instalación mínima para Tiza: `npm i playwright` y `npx playwright install --only-shell chromium` (unos 260 MB), o cero descarga usando el Chrome instalado con `channel: 'chrome'`.
- [P] `playwright-core` 1.66.0 funcionó con un headless shell más antiguo de la caché (revisión 1234, la 1.66 espera la 1259) pasando `executablePath`; sirve como salida de emergencia si no hay red para descargar.

### Gaps
- No verifiqué los requisitos de sistema para Windows ni las versiones de Playwright para Python; la página de navegadores remite a [Installation](https://playwright.dev/docs/intro) para los sistemas operativos admitidos.
- No hay tamaños de descarga oficiales por plataforma; las cifras de disco son de una sola máquina Linux.
- Chrome DevTools MCP no aclara en el README si descarga Chrome o usa el instalado.
- No probé ninguno de los dos servidores MCP; solo la biblioteca.

## 3. ¿Cómo hacer comprobable un juego de canvas (gancho de pruebas, semilla, paso fijo, bot, aceleración de tiempo, `page.clock`)?

### Takeaway
Si el juego usa paso fijo y expone su estado en `window.__game`, el reloj falso de Playwright permite simular 10 segundos de partida en unos 30 ms de tiempo real con resultado idéntico al de tiempo real. `page.clock` controla temporizadores, `requestAnimationFrame`, `Date` y `performance`, pero no las animaciones CSS, y `fastForward` no sirve para «jugar» porque dispara cada temporizador una sola vez.

### Cited Findings

**API de reloj (añadida en la v1.45)**
- [D] Sustituye `Date`, `Temporal.Now`, `setTimeout`/`clearTimeout`, `setInterval`/`clearInterval`, `requestAnimationFrame`/`cancelAnimationFrame`, `requestIdleCallback`/`cancelIdleCallback`, `performance` y `Event.timeStamp` — [Clock guide](https://playwright.dev/docs/clock)
- [D] `install`: «Install fake implementations for the following time-related functions»; debe llamarse antes que cualquier otra llamada de reloj o el comportamiento es indefinido — [Clock guide](https://playwright.dev/docs/clock), [Clock API](https://playwright.dev/docs/api/class-clock)
- [D] `runFor`: «Advance the clock, firing all the time-related callbacks» — [Clock API](https://playwright.dev/docs/api/class-clock)
- [D] `fastForward`: «Advance the clock by jumping forward in time. Only fires due timers at most once»; la guía lo compara con reabrir un portátil — [Clock API](https://playwright.dev/docs/api/class-clock)
- [D] `pauseAt`: salta a un instante y pausa el tiempo. `resume`: el tiempo vuelve a correr. `setFixedTime`: fija `Date.now` pero mantiene los temporizadores en marcha. `setSystemTime`: cambia la hora sin disparar temporizadores — [Clock API](https://playwright.dev/docs/api/class-clock)
- [D] La documentación no enumera qué queda fuera del control del reloj — [Clock guide](https://playwright.dev/docs/clock)

**Prueba local con un juego de caída libre en canvas (paso fijo 1/60 s, acumulador, `window.__game`)**
- [P] Con `clock.install()` antes de cargar la página y `clock.pauseAt()`, el bucle `requestAnimationFrame` se detiene: tras 500 ms reales el contador de cuadros no cambió, y `performance.now()` devolvió el tiempo falso (1000).
- [P] `clock.runFor(1000)` tardó 8 ms reales y ejecutó 63 cuadros y 60 pasos de física; `runFor(9000)` tardó 20 ms. Diez segundos de juego en 28 ms.
- [P] Bajo el reloj falso, `requestAnimationFrame` se dispara cada 16 ms falsos (marcas 1000, 1008, 1024, 1040, 1056), es decir 62,5 cuadros por segundo y no 60.
- [P] El resultado fue el mismo con reloj falso y en tiempo real: el objeto tocó suelo en 1,4333 s simulados en ambos casos (en tiempo real la prueba tardó 1465 ms y 88 cuadros).
- [P] `clock.fastForward(10000)` ejecutó un solo cuadro; con el acumulador limitado a 0,25 s el juego avanzó 15 pasos y el objeto no llegó al suelo.
- [P] Las animaciones CSS no siguen el reloj falso: una animación `@keyframes` de 10 s marcaba 234,98 px tras 1 s falso y 236,66 px tras 10 s falsos; avanzó según el tiempo real transcurrido.

**Paso fijo**
- [D] «The problem is that the behavior of your physics simulation depends on the delta time you pass in»; la solución es acumular el tiempo de cada cuadro y consumirlo en pasos de `dt` fijo (`while ( accumulator >= dt )`), interpolando el dibujo con `alpha = accumulator / dt`. Si la simulación se atrasa aparece la «spiral of death»; se evita limitando los pasos por cuadro — [Gaffer On Games, «Fix Your Timestep!»](https://gafferongames.com/post/fix_your_timestep/)

### Inferences
- [E] Contrato mínimo que el generador debe cumplir para que el juego sea comprobable: `window.__game` con `estado` (`inicio`, `jugando`, `ganado`, `perdido`), posiciones y velocidades de las entidades, `dt`, escala `pxPorMetro`, constantes declaradas (`g`) y contadores (`pasos`, `puntaje`); lógica con paso fijo y acumulador; movimiento del juego dibujado en canvas por `requestAnimationFrame`, no con animaciones CSS.
- [E] Bot de solución: el generador entrega junto al juego un guion `solucion = [{t, tecla}]` o una función `window.__game.bot()`; el arnés lo reproduce con `keyboard.press` intercalado con `clock.runFor` y exige llegar a `estado === 'ganado'`. Eso prueba que el juego se puede completar. Una segunda pasada sin entradas debe terminar en `perdido` o seguir en `jugando`, nunca en `ganado` (prueba negativa).
- [E] Semilla determinista: inyectar con `page.addInitScript` un generador pseudoaleatorio con semilla que reemplace `Math.random` antes de los scripts del juego. Técnica estándar, sin probar aquí.
- [E] Usar siempre `runFor` (no `fastForward`) para avanzar la partida, y un límite de pasos por cuadro en el juego que no descarte tiempo cuando el arnés avanza en bloques grandes.
- [E] Como `performance` está en la lista de sustituidos, los motores que miden con `performance.now()` deberían quedar bajo control del reloj; con Phaser, Pixi u otros motores está sin probar.

### Gaps
- [NP] Comportamiento del reloj falso con Web Animations API, `<video>`/`<audio>`, `AudioContext.currentTime`, temporizadores en Web Workers y WebGL.
- [NP] Rendimiento de `runFor` con juegos pesados (muchas entidades o canvas grande); la cifra de 28 ms es de un juego trivial.
- [NP] Comportamiento en Windows y con el nuevo modo headless (`channel: 'chromium'`).

## 4. ¿Cómo verificar objetivamente las afirmaciones de física (gravedad)?

### Takeaway
Se mide el tiempo de caída desde una altura h leyendo el estado del juego y se compara con t = √(2h/g); con Euler semi-implícito a 60 Hz el error es de ±8,3 ms como máximo (medio paso), menos del 1 % para caídas de un segundo o más. La comprobación más estricta es la segunda diferencia de posiciones, que devuelve g·dt² exacto con cualquiera de las dos variantes de Euler.

### Cited Findings

**Valores de referencia**
- [D] Gravedad superficial: Luna 1,62 m/s², Tierra 9,80 m/s², razón 0,165. Aceleración superficial: Luna 1,62, Tierra 9,78, razón 0,166 — [NASA NSSDCA Moon Fact Sheet, D. R. Williams, act. 11 ene 2024](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html)
- [D] Sin resistencia del aire, «all objects fall toward the center of Earth with the same constant acceleration, independent of their mass»; g = 9,81 m/s², varía de 9,78 a 9,83 según latitud y altitud, y se redondea a 9,8 — [OpenStax University Physics vol. 1, 3.5 Free Fall](https://openstax.org/books/university-physics-volume-1/pages/3-5-free-fall)
- [D] Ecuaciones con a = −g: v = v₀ − gt; y = y₀ + v₀t − ½gt²; v² = v₀² − 2g(y − y₀) — [OpenStax](https://openstax.org/books/university-physics-volume-1/pages/3-5-free-fall)
- [D] Apolo 15: David Scott soltó un martillo de 1,32 kg y una pluma de halcón desde unos 1,6 m y tocaron el suelo lunar a la vez; «all objects released together fall at the same rate regardless of mass» — [NASA NSSDCA, Apollo 15 Hammer-Feather Drop](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_15_feather_drop.html)

**Integrador**
- [D] Euler semi-implícito: vₙ₊₁ = vₙ + a·Δt; xₙ₊₁ = xₙ + vₙ₊₁·Δt (la posición usa la velocidad nueva). «The semi-implicit Euler is a first-order integrator, just as the standard Euler method», y es simpléctico, a diferencia del estándar — [Wikipedia, Semi-implicit Euler method](https://en.wikipedia.org/wiki/Semi-implicit_Euler_method)

**Fórmulas derivadas para caída desde el reposo con paso fijo dt (cálculo propio)**
- [E] Exacto: y(t) = ½gt²; t = √(2h/g). Para h = 10 m: 1,4286 s en la Tierra y 3,5136 s en la Luna.
- [E] Semi-implícito: yₙ = g·dt²·n(n+1)/2 = ½g·tₙ² + ½g·dt·tₙ. La posición va adelantada en ½g·dt·t (error relativo dt/t).
- [E] Euler explícito (posición primero): yₙ = g·dt²·n(n−1)/2 = ½g·tₙ² − ½g·dt·tₙ. La posición va atrasada lo mismo.
- [E] Tiempo de llegada medido (primer paso con y ≥ h): semi-implícito entre t − dt/2 y t + dt/2; explícito entre t + dt/2 y t + 3dt/2. A 60 Hz eso es ±8,3 ms y de +8,3 a +25 ms.
- [E] Segunda diferencia: yₙ₊₁ − 2yₙ + yₙ₋₁ = g·dt² exactamente en ambas variantes, así que g se recupera de tres posiciones consecutivas con precisión de coma flotante.
- [E] Si se estima g como 2h/t², el error relativo en g es aproximadamente el doble del error relativo en t.
- [E] Razón de tiempos Luna/Tierra para la misma altura: √(9,80/1,62) = 2,46. La aceleración es unas 6 veces menor, pero el objeto tarda unas 2,5 veces más, no 6.

**Error numérico (simulación propia en Python; error respecto a √(2h/g))**
| g (m/s²) | h (m) | t exacto (s) | Semi-implícito 60 Hz | Semi-implícito 120 Hz | Explícito 60 Hz |
|---|---|---|---|---|---|
| 9,8 | 1 | 0,4518 | 0,4500 (−0,39 %) | 0,4500 (−0,39 %) | 0,4667 (+3,30 %) |
| 9,8 | 5 | 1,0102 | 1,0167 (+0,64 %) | 1,0083 (−0,18 %) | 1,0333 (+2,29 %) |
| 9,8 | 10 | 1,4286 | 1,4333 (+0,33 %) | 1,4250 (−0,25 %) | 1,4500 (+1,50 %) |
| 9,8 | 20 | 2,0203 | 2,0167 (−0,18 %) | 2,0167 (−0,18 %) | 2,0333 (+0,64 %) |
| 1,62 | 1 | 1,1111 | 1,1167 (+0,50 %) | 1,1083 (−0,25 %) | 1,1333 (+2,00 %) |
| 1,62 | 10 | 3,5136 | 3,5167 (+0,09 %) | 3,5167 (+0,09 %) | 3,5333 (+0,56 %) |

- [P] En el navegador, con el juego de prueba (g = 9,8, h = 10 m, dt = 1/60): llegada en 1,4333 s (86 pasos), +0,33 % sobre 1,4286 s; posición tras 1 s = 4,9817 m frente a 4,9 m exactos, que coincide con ½g·dt·t = 0,0817 m.
- [P] Masas 1 y 100 con a = F/m dieron el mismo tiempo (1,4333 s); razón Luna/Tierra medida 2,4535 frente a 2,4595 teórica (−0,25 %).

### Inferences
- [E] Comprobaciones propuestas para un juego de gravedad, todas leídas de `window.__game`:
  1. Segunda diferencia de `y` en caída libre igual a `g_declarada · pxPorMetro · dt²` con tolerancia relativa de 1e-6.
  2. Tiempo de caída desde h dentro de `√(2h/g) ± 1,5·dt` (admite ambas variantes de Euler); usar alturas con caída de al menos 1 s para que el error relativo quede bajo el 2 %.
  3. Dos objetos con masas distintas soltados a la vez llegan con diferencia de 0 pasos (tolerancia 1 paso).
  4. Razón de tiempos Luna/Tierra entre 2,41 y 2,51 (2,46 ± 2 %).
  5. Los números que el juego muestra al alumno coinciden con la hoja de datos: 9,8 (o 9,81) y 1,62 m/s²; «en la Luna pesas cerca de la sexta parte» (0,165).
- [E] La escala es parte de la afirmación: «g = 9,8 m/s²» solo se puede comprobar si el juego declara cuántos píxeles son un metro. Sin `pxPorMetro` el comprobador solo puede validar razones (Luna/Tierra, independencia de la masa).
- [E] Si el juego modela aire (pluma que cae más lento en la Tierra), la prueba de independencia de la masa debe ejecutarse con la resistencia desactivada o en el escenario lunar, y el texto debe decir «sin aire».

### Gaps
- No busqué una fuente educativa sobre ideas erróneas de gravedad en primaria (por ejemplo, «en la Luna no hay gravedad»); solo queda respaldada la de «lo pesado cae más rápido».
- [NP] Tolerancias con paso variable (juegos que usan el delta de cada cuadro): el error depende de la secuencia de cuadros y no tiene cota simple; por eso se exige paso fijo.
- [NP] Juegos con rebotes, rozamiento o lanzamientos parabólicos; las fórmulas de arriba cubren solo caída vertical desde el reposo.

## 5. ¿Cómo verificar la exactitud educativa en un tema no físico (ciclo de vida del frijol) y qué dice el currículo peruano?

### Takeaway
Hay fuentes sólidas para armar una hoja de datos: la escala fenológica del CIAT (V0 germinación a R9 maduración) para el orden de las etapas y un texto universitario de biología para las condiciones de germinación (agua, oxígeno y temperatura adecuada; la luz no es requisito general y actúa después de emerger). El Programa Curricular de Primaria del MINEDU no menciona «gravedad», «ciclo de vida», «semilla» ni «germinación» en Ciencia y Tecnología; los anclajes más cercanos son el desarrollo de los seres vivos (ciclo III) y fuerzas y movimiento (ciclo IV).

### Cited Findings

**Etapas del frijol común (*Phaseolus vulgaris*)**
- [D] Escala del CIAT: 10 etapas en dos fases. Vegetativa: V0 germinación, V1 emergencia, V2 hojas primarias, V3 primera hoja trifoliada, V4 tercera hoja trifoliada. Reproductiva: R5 prefloración, R6 floración, R7 formación de vainas, R8 llenado de vainas, R9 maduración. Una etapa termina cuando la planta (o el 50 % de las plantas del lote) muestra la siguiente — [Fernández y Gepts, CIAT, 1984, resumen en AGRIS/FAO](https://agris.fao.org/search/es/records/67235e9d8aa2fad1ce46e8fb); manual completo de Fernández, Gepts y López (1986) en [CGSpace](https://hdl.handle.net/10568/69648)
- [D] La duración de cada etapa depende del genotipo y del clima; un documento del CIAT cita inicio de floración a los 49 días en Popayán (24 °C) y a los 99 días en Obonuco (13 °C) — [CIAT vía CORE](https://core.ac.uk/download/132691059.pdf) (dato tomado del resumen del buscador, no leí el PDF)

**Germinación del frijol y condiciones**
- [D] Requisitos: «Water is always needed to allow vigorous metabolism to begin», además de oxígeno y «proper temperature»; la luz no figura como requisito general (solo «Correct photoperiod (often)») — [Kimball, Biology, LibreTexts, CC BY 3.0](https://bio.libretexts.org/Bookshelves/Introductory_and_General_Biology/Biology_(Kimball)/16:_The_Anatomy_and_Physiology_of_Plants/16.04:_Plant_Development_-_Fundamentals/16.4B:_Germination_of_Seeds)
- [D] Secuencia en el frijol: «The primary root emerges through the seed coats while the seed is still buried in the soil»; luego el hipocótilo sale y empuja hacia arriba formando un arco; el arco se endereza al salir del suelo y «This response is triggered by light»; los dos cotiledones protegen la plúmula, se separan y dejan ver el epicótilo con dos hojas primarias; los cotiledones «transfer their food stores to the developing plant» — [Kimball, LibreTexts](https://bio.libretexts.org/Bookshelves/Introductory_and_General_Biology/Biology_(Kimball)/16:_The_Anatomy_and_Physiology_of_Plants/16.04:_Plant_Development_-_Fundamentals/16.4B:_Germination_of_Seeds)
- [D] «Sunlight is essential for plant survival»; las plantas toman agua y minerales del suelo, no «comida»; fabrican sus azúcares por fotosíntesis — [Beyond Penguins and Polar Bears, Ohio State University](https://beyondpenguins.ehe.osu.edu/?p=2290)
- [D, fragmento de buscador] El exceso de riego impide que llegue oxígeno a la semilla, que se hincha pero no germina y se pudre; la mayoría de las semillas germina mejor a oscuras y algunas (lechuga, amapola) necesitan luz — [University of Minnesota, 9.2 Seed physiology](https://open.lib.umn.edu/horticulture/chapter/9-2-seed-physiology/) (la página devolvió 403 al abrirla; texto visto solo en el resultado de búsqueda)

**Ideas erróneas frecuentes**
- [D] Los niños «do not differentiate between the conditions necessary for plant growth» y las de la germinación; «many are sure that seeds will not grow in the dark because they need sunlight» y lo mantienen aun cuando se les cuestiona — [Vanderbilt, Modeling Nature, 2005](https://vanderbilt.edu/modeldata/curriculum_seeds_bigideas_cfgg.htm)
- [D] Ideas de alumnos frente a concepto científico: el suelo da comida a la planta (toma agua y minerales, no comida); la planta obtiene energía del suelo por la raíz (viene de la luz por fotosíntesis); la luz solo sirve para dar calor (la absorben los cloroplastos); las plantas no están vivas; árboles, pasto y verduras no son plantas. Basado en Barman et al. (2006) y Keeley et al. (2005-2008) — [Ohio State University](https://beyondpenguins.ehe.osu.edu/?p=2290)
- [D, fragmento de buscador] Como los alumnos siembran en tierra y riegan, no se dan cuenta de que el suelo no es necesario para que la semilla germine — [NSTA, Needs of Seeds](https://www.nsta.org/lesson-plan/needs-seeds-0) (atribución probable; no abrí la página)

**Currículo peruano (Programa Curricular de Educación Primaria, RM 281-2016-ED, modificado por RM 159-2017-ED)**
- [D] Documento oficial: [programa-curricular-educacion-primaria.pdf](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf) (130 MB; lo descargué y busqué en el texto completo). Competencia «Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo», páginas 286-291.
- [D] Búsqueda literal en todo el documento: «ciclo de vida» 0 apariciones, «semilla» 0, «germina» 0, «frijol» 0, «caída libre» 0. «Gravedad» aparece una vez, en el glosario de Educación Física («eje de la gravedad»); «ciclo vital» una vez, en Personal Social — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] Estándar del ciclo III (1.° y 2.°): explica las relaciones entre «la estructura de los seres vivos con sus funciones y su desarrollo» (p. 286) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] 1.er grado: «Describe las características y necesidades de los seres vivos. Ejemplo: El estudiante describe qué necesitan los seres vivos para vivir: alimentos, oxígeno, etc.»; «Justifica por qué el agua, el aire y el suelo son importantes para los seres vivos» (p. 286) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] 2.° grado: «Compara las semejanzas externas de los progenitores y sus descendientes durante el desarrollo» (ejemplo con renacuajos, p. 286); «Describe el suelo como fuente esencial de nutrientes y sustrato para muchos seres vivos. Ejemplo: El estudiante describe que las plantas necesitan el suelo para crecer» (p. 287) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] Estándar del ciclo IV (3.° y 4.°): relaciones «entre las fuerzas con el movimiento de los cuerpos» (p. 288) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] 3.er grado: «Describe los órganos que conforman los sistemas de plantas y animales»; «Relaciona el desplazamiento, el cambio de dirección o la modificación de la forma de los objetos por la aplicación de fuerzas sobre ellos» (p. 288) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] 4.° grado: «Relaciona los cambios en el equilibrio, la posición y la forma de los objetos por las fuerzas aplicadas sobre ellos»; «Justifica por qué los individuos se reproducen con otros de su misma especie» (pp. 288-289) — [MINEDU](https://www.minedu.gob.pe/curriculo/pdf/programa-curricular-educacion-primaria.pdf)
- [D] Existe una versión anterior en el mismo sitio con redacción distinta; en 3.er grado dice: «el niño explica que las plantas necesitan aire, agua, luz, tierra» (p. 172) — [programa-nivel-primaria-ebr.pdf](https://www.minedu.gob.pe/curriculo/pdf/programa-nivel-primaria-ebr.pdf)

### Inferences
- [E] Hoja de datos sugerida para el comprobador del frijol, en lenguaje de primaria: (1) orden: semilla → germinación (sale primero la raíz) → plántula (el tallo sale en forma de gancho y se endereza; se abren los cotiledones y las dos primeras hojas) → planta adulta con hojas de tres foliolos → floración → vaina (el fruto, con semillas dentro) → semilla madura, y el ciclo vuelve a empezar; (2) para germinar: agua, aire (oxígeno) y temperatura templada; (3) no hace falta luz ni tierra para germinar; sí hace falta luz para seguir creciendo; (4) la semilla trae su reserva de alimento en los cotiledones; (5) demasiada agua la ahoga.
- [E] Reglas automáticas posibles: el orden de etapas que el juego acepta como correcto coincide con la hoja; ninguna pantalla afirma que la semilla necesita sol o tierra para germinar; ninguna pantalla dice que la planta «come tierra»; regar en exceso no cuenta como acierto.
- [E] Cuidado con el choque entre la ciencia y la redacción del currículo: el ejemplo de 2.° grado dice que las plantas necesitan el suelo para crecer. El juego puede decir «la planta toma agua y minerales del suelo» sin afirmar que el suelo es imprescindible para germinar; así no contradice ni al currículo ni a la botánica.
- [E] No conviene afirmar que el juego «cumple el currículo en gravedad» o «en ciclo de vida»; lo defendible es citar la competencia «Explica el mundo físico…» y los estándares de ciclo III (desarrollo de los seres vivos) y ciclo IV (fuerzas y movimiento).
- [E] Para temas sin hoja de datos preparada, el planificador puede redactar una y marcar cada hecho como «verificado con fuente» o «sin verificar»; solo los verificados deberían convertirse en reglas que reprueban.

### Gaps
- No leí el manual completo del CIAT; las definiciones morfológicas de cada etapa (V0 a R9) quedan sin verificar más allá de sus nombres.
- No hallé una fuente primaria con la temperatura de germinación del frijol; el único dato (suelo de 60 a 85 °F, atribuido a Alabama Cooperative Extension) viene de una guía de jardinería citada por el buscador.
- No revisé otros documentos del MINEDU (cuadernos de trabajo, Aprendo en Casa, «Orientaciones para la enseñanza del área de Ciencia y Tecnología», [repositorio](https://repositorio.minedu.gob.pe/handle/20.500.12799/6399)), donde sí podrían aparecer la germinación o el ciclo de vida de las plantas.
- La copia en gob.pe del programa ([parte 3](https://cdn.www.gob.pe/uploads/document/file/8099835/6790803-programa-curricular-educacion-primaria_part_3.pdf)) devolvió 403; usé la de minedu.gob.pe.
- La búsqueda en el currículo es sobre texto extraído con `pdftotext`; uní las palabras cortadas con guion, pero un término dentro de una imagen no aparecería.

## 6. ¿Puede un LLM con visión juzgar capturas para detectar defectos visuales o de animación? ¿Qué alternativas baratas hay?

### Takeaway
Un modelo con visión puede opinar sobre una captura, pero la documentación de Anthropic advierte que la localización espacial y el conteo son aproximados y que no procesa animaciones (solo el primer cuadro), así que el movimiento hay que demostrarlo con código. La diferencia de píxeles entre dos cuadros y la comprobación de límites de sprites desde el estado del juego cuestan milisegundos y cero tokens.

### Cited Findings
- [D] Limitaciones declaradas: puede equivocarse con imágenes de baja calidad, rotadas o menores de 200 px; «Claude's coordinate and localization outputs are approximate»; los conteos son aproximados, sobre todo con muchos objetos pequeños. «Always carefully review and verify Claude's image interpretations» — [Claude Docs, Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- [D] Formatos JPEG, PNG, GIF y WebP; «Animations are unsupported, and only the first frame is used» — [Claude Docs, Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- [D] Costo: cada imagen cuesta ⌈ancho/28⌉ × ⌈alto/28⌉ tokens visuales; 1000×1000 px son 1296 tokens. Ejemplo oficial: con Haiku 4.5 a 1 USD por millón de tokens de entrada, unos 1,30 USD por cada mil imágenes de ese tamaño — [Claude Docs, Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- [D] En el arnés de Anthropic, el evaluador con capturas dejó pasar «small layout issues» — [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Hay «limitations to Claude's vision and to browser automation tools making it difficult to identify every kind of bug»; por ejemplo, Claude no ve los `alert` nativos del navegador a través de Puppeteer MCP — [Anthropic](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [D] La retroalimentación visual con capturas «can be helpful» y se puede automatizar con Playwright MCP, pero el juez LLM «is generally not a very robust method» — [Claude blog](https://claude.com/blog/building-agents-with-the-claude-agent-sdk)
- [D] Estudio BlindTest (2024): cuatro modelos de visión de entonces acertaron en promedio el 58,57 % en 7 tareas geométricas simples (si dos círculos se solapan, si dos líneas se cruzan, contar círculos); el mejor, Sonnet-3.5, 74,01 % — [Rahmanzadehgervi et al., «Vision language models are blind», ACCV 2024](https://arxiv.org/abs/2407.06581)
- [D] `page.screenshot({ animations: 'disabled' })` detiene animaciones CSS, transiciones y Web Animations para capturas estables — [Playwright Page API](https://playwright.dev/docs/api/class-page)
- [P] Diferencia de píxeles con `getImageData`: entre el cuadro inicial y el cuadro tras 1 s simulado cambiaron 820 de 120 000 píxeles del canvas (un cuadrado de 20×20 que se desplazó). Con el reloj en pausa, dos lecturas separadas por 500 ms reales fueron iguales.

### Inferences
- [E] Comprobaciones baratas, en orden de valor: (a) cero `pageerror` y cero `console.error` durante la partida; (b) canvas no vacío (más de un color); (c) con el juego corriendo y sin entradas, la diferencia de píxeles entre dos cuadros supera un umbral mínimo si el diseño promete movimiento; (d) al pulsar una tecla de control, cambia la posición del jugador en `window.__game` y también cambian píxeles; (e) todas las entidades visibles tienen su caja dentro del viewport (`0 ≤ x`, `x + ancho ≤ canvas.width`, igual en y); (f) el texto de la interfaz no se sale del canvas (`measureText`).
- [E] Uso razonable del modelo con visión: una sola llamada por iteración con 2 o 3 capturas (inicio, mitad, final), preguntas cerradas con respuesta sí/no y evidencia («¿se lee el texto de instrucciones?», «¿algo tapa al personaje?»), y veredicto no bloqueante salvo que coincida con una regla de código. A 1296 tokens por captura de 1000×1000 el costo es marginal.
- [E] Las cifras de BlindTest son de modelos de 2024; los actuales probablemente rinden mejor, pero no encontré una medición equivalente reciente, así que no conviene basar el veredicto en geometría fina vista por el modelo.

### Gaps
- No hay datos publicados sobre la fiabilidad de modelos de visión juzgando capturas de juegos educativos; el umbral de píxeles cambiados que separa «se mueve» de «ruido» hay que calibrarlo con los juegos propios.
- [NP] Diferencia de píxeles sobre `page.screenshot()` con `pixelmatch`; solo probé `getImageData` dentro de la página.
- [NP] Detección de parpadeo, saltos de animación o sprites mal recortados; ninguna de las técnicas baratas descritas los cubre.

## 7. ¿Qué política de reintentos es razonable y qué práctica conocida la respalda?

### Takeaway
La práctica documentada es poner un tope de iteraciones, obtener el veredicto del entorno y no asumir que la última versión es la mejor: Anthropic vio casos en que una iteración intermedia superaba a la final. Para este producto encaja un tope de 3 reparaciones, conservar siempre la versión con mejor puntaje y, si ninguna pasa las pruebas bloqueantes, entregar una plantilla ya probada con los datos del tema.

### Cited Findings
- [D] Es habitual incluir «stopping conditions (such as a maximum number of iterations) to maintain control» — [Anthropic, Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [D] Iteraciones observadas: 5 a 15 en diseño de frontend; 3 rondas construir/QA en el DAW (la tercera ronda de construcción duró 10,9 min frente a 2 h 7 min de la primera) — [Anthropic, Harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] «I regularly saw cases where I preferred a middle iteration over the last one» — [Anthropic, Harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [D] Lista de funciones marcadas al inicio como fallidas; los agentes solo pueden cambiar el campo `passes`, y «It is unacceptable to remove or edit tests because this could lead to missing or buggy functionality» — [Anthropic, Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [D] Confirmar cada avance en git «allowed the model to use git to revert bad code changes and recover working states of the code base» — [Anthropic, Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [D] Al fallar un umbral, el generador recibe «detailed feedback on what went wrong»; la mejor retroalimentación es decir «which rules failed and why» — [Anthropic, Harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps), [Claude blog](https://claude.com/blog/building-agents-with-the-claude-agent-sdk)
- [D] Contra el «early victory» del verificador: criterios concretos, comprobaciones exhaustivas y pruebas negativas — [Claude blog, multi-agent](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)
- [D] Playwright 1.66 añade reintentos condicionales según el mensaje de error en su ejecutor de pruebas — [Release notes](https://playwright.dev/docs/release-notes)

### Inferences

Todo lo que sigue es una propuesta de especificación [E], sin probar de extremo a extremo.

**Etapas, herramientas y datos que pasan entre ellas**
| Etapa | Quién | Entrada | Salida | Mensaje al docente |
|---|---|---|---|---|
| 1. Planificar | LLM planificador (1 llamada) | Petición en español | `contrato.json`: objetivo de aprendizaje, grado, mecánica, controles, condición de victoria, hoja de datos con fuente por hecho, lista de pruebas | «Preparando el reto» |
| 2. Generar | LLM generador | `contrato.json` + plantilla base con paso fijo y `window.__game` | `juego.html` + `solucion.json` (guion del bot) | «Construyendo el juego» |
| 3. Probar | Código (Playwright), expuesto como herramienta `probar_juego` | `juego.html`, `solucion.json`, `contrato.json` | `informe.json`: lista de pruebas con `id`, `pasa`, `bloqueante`, `esperado`, `medido`; errores de consola; 3 capturas | «Probando el juego» |
| 4. Juzgar | LLM evaluador con contexto nuevo (1 llamada) | `contrato.json`, texto visible del juego, capturas, `informe.json` | Hallazgos de exactitud y claridad, cada uno con evidencia y gravedad | «Revisando el contenido» |
| 5. Decidir | Agente orquestador | `informe.json` + hallazgos + historial de puntajes | `entregar`, `reparar` (con lista priorizada de fallos) o `plantilla` | — |
| 6. Reparar | LLM generador | Código actual + solo las reglas fallidas con esperado/medido | Nuevo `juego.html`; vuelve a la etapa 3 | «Corrigiendo un detalle» |

**Pruebas bloqueantes (si falla una, no se entrega esa versión)**
1. Carga sin `pageerror` ni `console.error`, y `window.__game` existe.
2. Canvas no vacío y entidades dentro del viewport.
3. Cada control declarado cambia el estado del juego.
4. El bot llega a `ganado` dentro del tiempo simulado previsto; sin entradas no se llega a `ganado`.
5. Reglas de la hoja de datos (física medida dentro de tolerancia, orden de etapas correcto, ninguna afirmación prohibida).

**Decisiones que toma el agente**
- Qué fallos atacar primero (bloqueantes antes que estéticos) y cuántos por reparación.
- Reparar sobre la versión actual o volver a la mejor versión anterior cuando una reparación rompe algo que ya pasaba (regresión).
- Regenerar desde cero cuando el fallo es estructural (no existe el gancho, el bucle no arranca) en lugar de parchear.
- Rendirse y pasar a la plantilla cuando el mismo fallo bloqueante se repite dos veces seguidas.

**Criterios de parada y presupuesto**
- Parar con éxito: todas las bloqueantes pasan y el evaluador no reporta errores graves de contenido.
- Tope: 1 generación + 3 reparaciones (4 versiones). Las fuentes muestran rendimientos decrecientes por ronda.
- Tope de tiempo de pared por petición (por ejemplo 3 a 4 minutos) para que el docente no espere a ciegas; el tiempo de prueba es despreciable gracias al reloj falso, casi todo se va en llamadas al modelo.
- Regresión: tras cada reparación se ejecuta la batería completa, no solo la prueba que falló. El generador no puede editar `contrato.json` ni las pruebas.

**Respaldo cuando la última versión todavía falla**
1. Entregar la versión con mejor puntaje que pase todas las bloqueantes, aunque no sea la última.
2. Si ninguna las pasa: plantilla conocida y ya probada (clasificar, ordenar etapas, soltar y medir) rellenada con la hoja de datos del tema. Mensaje honesto: «No logré terminar el juego a medida; te dejo una versión más sencilla que sí funciona».
3. Nunca entregar una versión que falle una regla de exactitud educativa.

**Cuántos agentes**
- Un solo bucle de control con dos contextos LLM separados (generador y evaluador) y un planificador de una llamada. El probador es código, no un agente.
- No se justifican más: el trabajo no es paralelizable, el contexto es pequeño y el multiagente multiplica los tokens por 3 a 10.
- Si el tiempo aprieta, el planificador se puede fusionar con el generador; lo que no conviene fusionar es generador y evaluador.
