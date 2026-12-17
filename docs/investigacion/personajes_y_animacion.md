# Personajes y animación para juegos educativos generados por agentes (presupuesto cero)

Fecha de las notas: 11-dic-2026. Etiquetas de cada afirmación:
**[documentado]** = lo dice la fuente enlazada · **[medido]** = prueba propia hecha en esta sesión (se indica máquina y comando) · **[estimado]** = cálculo/extrapolación propia · **[no probado]** = plausible pero sin verificar.

Máquina de las pruebas locales: portátil Linux, CPU Intel i5-12500H (16 hilos), iGPU Intel Iris Xe, dGPU NVIDIA RTX 3050 Ti Mobile, Blender 5.3.1 (snap). Scripts de prueba (temporales, pueden borrarse): `/tmp/claude-1000/s/652646942331/scratchpad/blender_test/bean.py` y `/tmp/claude-1000/s/652646942331/scratchpad/svg_test/bean.svg`.

---

## 1. Escena de germinación del frijol (semilla → raíz → brote → hojas → flor → vaina): ¿qué ruta da más calidad por hora de trabajo? Espera añadida y bytes por juego

### Takeaway
SVG escrito por el agente con animación CSS por etapas gana con claridad: un SVG de 2,9 KB (1,1 KB gzip) hecho de un solo intento quedó legible y correcto, sin paso de render ni librería; el mismo intento único en Blender tardó 8–135 s de render según hardware y salió con un defecto visual (hojas invisibles) que exige un bucle de verificación. No se encontró ningún pack CC0 con las etapas de germinación ya dibujadas.

### Cited Findings

**Ruta SVG + CSS (prueba propia)**
- [medido] Un SVG inline con 5 etapas animadas por CSS (`stroke-dashoffset` para raíz/tallo, `scale` para hojas/flor/vaina, con `prefers-reduced-motion`) ocupa 2 886 bytes sin comprimir y 1 056 bytes con gzip; rasterizado se ve una planta reconocible con semilla, 3 raíces, 4 hojas, flor y vaina. Escrito a mano por un LLM en un único intento, sin correcciones — archivo local `/tmp/claude-1000/s/652646942331/scratchpad/svg_test/bean.svg` (sin URL: es una prueba local; técnica de `pathLength`/`stroke-dashoffset` y CSS en SVG documentada en [MDN](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pathLength)).
- [medido] No se necesita ninguna librería de runtime: 0 bytes adicionales. Si se quisiera una, anime.js 5.0.1 pesa 131 KB (46 KB gzip) y GSAP 3.15.1 73 KB (28 KB gzip) — [jsDelivr anime.js](https://cdn.jsdelivr.net/npm/animejs@latest/dist/bundles/anime.umd.min.js), [jsDelivr GSAP](https://cdn.jsdelivr.net/npm/gsap@latest/dist/gsap.min.js).

**Ruta Blender headless (prueba propia, `blender -b --python bean.py -- <ENGINE> <out> 512 4`)**
Escena procedural mínima generada 100 % por script: 15 objetos (semilla, 2 raíces y tallo como curvas NURBS con `bevel_factor_end` animado, 4 hojas con shape key "Folded"→abierta, 5 pétalos, vaina), cámara ortográfica, fondo transparente, 24 fotogramas a 512×512, PNG RGBA, 16 muestras.

| Configuración (todo [medido], sin `DISPLAY`) | s/fotograma | Render 24 f | Tiempo total de proceso |
|---|---|---|---|
| EEVEE, Vulkan, NVIDIA RTX 3050 Ti | 0,33 | 7,8 s | 10,1 s |
| EEVEE, Vulkan, NVIDIA, con `DISPLAY` y export GLB (1.ª ejecución) | 0,48 | 11,5 s | 17,8 s |
| EEVEE, OpenGL, NVIDIA (`--gpu-backend opengl`) | 1,13 | 27,1 s | 29,3 s |
| EEVEE, Vulkan, iGPU Intel Iris Xe (`VK_DRIVER_FILES=intel_icd.json`) | 1,13 | 27,2 s | 29,4 s |
| EEVEE, Vulkan por CPU (lavapipe/llvmpipe, sin GPU) | 4,45 | 106,8 s | 111,3 s |
| EEVEE, OpenGL por CPU (Mesa llvmpipe, sin GPU) | 5,50 | 132,1 s | 135,0 s |
| Cycles CPU, 16 muestras, sin denoise | 0,37 | 8,9 s | 11,1 s |
| Workbench, Vulkan NVIDIA | 0,14 | 3,4 s | 5,6 s |

- [medido] Construir la escena por script tarda 0,12–0,19 s; el resto es arranque de Blender (≈2–6 s) y render — prueba local con [Blender 5.3.1](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/index.md).
- [medido] Tamaños de salida de esos 24 fotogramas: PNG sueltos 3,29 MB (≈137 KB/fotograma); hoja de sprites 6×4 a 256 px: 108 KB en PNG, 22,8 KB en WebP q80; hoja 6×4 a 512 px en WebP q80: 42,3 KB; vídeo WebM VP9 con alfa (12 fps, 2 s): 10,4 KB; MP4 H.264 sobre blanco: 6,2 KB; GLB con animaciones: 123 KB (11 KB con gzip) — prueba local, codificado con ffmpeg (`libvpx-vp9 -pix_fmt yuva420p -crf 34`, `libx264 -crf 26`, `libwebp -quality 80`).
- [medido] Defecto del primer intento: las 4 hojas no se ven en el render porque el script las creó de canto respecto a la cámara; el script no falló, solo el resultado visual es incorrecto. Se detecta únicamente mirando la imagen — prueba local.
- [medido] El GLB exportado contiene animación de `scale` y `weights` (shape keys) de hojas, pétalos y vaina, pero **ninguna** animación de raíz ni tallo: el crecimiento por `bevel_factor_end` de curvas se pierde — prueba local; coherente con el manual: "A glTF animation changes the transforms of objects or pose bones, or the values of shape keys" y "curves and other non-mesh data are not preserved" — [Manual Blender, glTF 2.0](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/scene_gltf2.rst).
- [medido] Si se entrega GLB hay que sumar el visor: three.js 0.187.0 = `three.module.min.js` 392 KB + `three.core.min.js` 422 KB (el primero importa el segundo) = 814 KB (≈195 KB gzip) + `GLTFLoader.js` 120 KB (26 KB gzip); o `<model-viewer>` 4.4.0 = 1,07 MB (289 KB gzip), paquete autocontenido — [three.module.min.js](https://cdn.jsdelivr.net/npm/three@latest/build/three.module.min.js), [three.core.min.js](https://cdn.jsdelivr.net/npm/three@latest/build/three.core.min.js), [GLTFLoader.js](https://cdn.jsdelivr.net/npm/three@latest/examples/jsm/loaders/GLTFLoader.js), [model-viewer.min.js](https://cdn.jsdelivr.net/npm/@google/model-viewer@latest/dist/model-viewer.min.js).

**Ruta pack de sprites CC0**
- [documentado] Kenney "Foliage Sprites": 50 archivos, CC0, follaje genérico (plano y sombreado) pensado como billboards, no etapas de crecimiento — [kenney.nl/assets/foliage-sprites](https://kenney.nl/assets/foliage-sprites), [OpenGameArt](https://opengameart.org/content/foliage-sprites).
- [documentado] Kenney "Tiny Farm" (130+ sprites PNG y tilemap, CC0) y "Pixel Platformer: Farm Expansion" (cultivos e invernadero, CC0) son pixel art de granja, no ciclo de vida botánico — [OpenGameArt Tiny Farm](https://opengameart.org/content/tiny-farm), [itch.io Farm Expansion](https://kenney-assets.itch.io/pixel-platformer-farm-expansion).
- [documentado] Existen packs de cultivos por etapas de otros autores en OpenGameArt (p. ej. "Farming crops 16x16") pero la licencia varía por envío y no se verificó — [OpenGameArt](https://opengameart.org/content/farming-crops-16x16).

### Inferences
- [estimado] Espera añadida por juego: SVG ≈ solo el tiempo de generación del LLM (≈1 000–1 500 tokens de salida, del orden de 10–40 s) y 0 s de render; pack CC0 ≈ 0 s (búsqueda en índice local) pero sin garantía de que exista el asset; Blender ≈ generación de un script bpy de ~150 líneas + 10–30 s de render con GPU (o ~2 min sin GPU con EEVEE) + al menos una iteración de "renderizar, mirar, corregir", es decir, del orden de 1–4 min por escena.
- [estimado] Bytes para el alumno: SVG ≈ 1–5 KB; hoja de sprites WebP renderizada ≈ 20–45 KB; vídeo ≈ 6–15 KB para 2 s (crece con duración y detalle); GLB ≈ 123 KB + 0,9–1,1 MB de visor 3D. El orden de magnitud entre SVG y 3D en tiempo real es ~×300.
- La ruta GLB es la peor para dispositivos escolares modestos: más bytes, requiere WebGL y además pierde la animación más importante de la escena (crecimiento del tallo), que habría que rehacer con shape keys o esqueleto.
- Para el frijol, el SVG tiene una ventaja didáctica extra: cada etapa es un grupo con clase propia, así que el juego puede pausar, etiquetar y hacer clicable cada parte; un vídeo o secuencia de PNG es opaco para la lógica del juego.
- Si se quiere "look 3D" en el demo, lo más barato es pre-renderizar a mano 1–2 escenas estrella con Blender (WebM/hoja WebP de 10–45 KB) y servirlas como assets fijos, no generarlas por petición.
- Cycles en CPU con pocas muestras (0,37 s/fotograma) es más rápido que EEVEE sin GPU (4,5–5,5 s/fotograma) en esta escena; en un servidor sin GPU, Cycles es la opción sensata.

### Gaps
- No se midió una escena Blender con materiales/texturas realistas ni a resoluciones mayores; los tiempos subirán. La escena de prueba es deliberadamente trivial.
- No se probó un portátil sin GPU dedicada ni integrada moderna; los datos "sin GPU" son rasterizado por software en una CPU de 16 hilos, que en un portátil más débil será peor.
- No se encontró un pack CC0 con las seis etapas de germinación del frijol; no se revisó OpenGameArt a fondo (el sitio devolvió 403 a la herramienta).
- El tiempo de generación del LLM es una estimación sin fuente; depende del modelo que use el equipo.

---

## 2. ¿Pueden los LLM generar de forma fiable personajes/ilustraciones SVG decentes? Evidencia y límites

### Takeaway
Sí para ilustraciones planas sencillas y esquemáticas; la evidencia publicada indica que la calidad cae de forma sistemática al aumentar la complejidad, y que los modelos propietarios grandes van claramente por delante. Para el demo conviene acotar el estilo (formas geométricas, pocos trazos, paleta fija) y validar con un render.

### Cited Findings
- [documentado] SVGenius (benchmark, 2025): 2 377 consultas, 24 dominios, 8 categorías de tarea, 18 métricas, 22 modelos evaluados; "all models exhibit systematic performance degradation with increasing complexity"; "proprietary models significantly outperform open-source counterparts"; el entrenamiento orientado a razonamiento ayuda más que escalar; la transferencia de estilo es lo más difícil — [arXiv 2506.03139](https://arxiv.org/abs/2506.03139).
- [documentado] Los autores de InternSVG sostienen que los métodos basados en LLM progresan en Text-to-SVG pero "struggle to generalize to long sequences and complex SVG content" — [arXiv 2510.11341](https://arxiv.org/pdf/2510.11341v2).
- [documentado] Una revisión de 2026 describe la generación de SVG como difícil porque la corrección se reparte entre fidelidad visual, precisión geométrica y editabilidad estructural — [arXiv 2606.15932](https://arxiv.org/pdf/2606.15932).
- [documentado] Simon Willison usa desde oct-2024 "un pelícano en bicicleta en SVG" como prueba informal de cada modelo; en 2026 reporta resultados buenos incluso en modelos locales (radios, cadena y cuadro correctos), pero él mismo avisa de que no es un benchmark robusto y de que sus ejemplos publicados probablemente contaminan los datos de entrenamiento — [simonwillison.net, etiqueta pelican-riding-a-bicycle](https://simonwillison.net/tags/pelican-riding-a-bicycle/), [post original](https://simonwillison.net/2024/oct/25/pelicans-on-a-bicycle/).
- [medido] Punto de datos propio: una planta de frijol con 5 etapas animadas salió bien al primer intento en 2,9 KB (ver sección 1) — archivo local, sin URL.

### Inferences
- Lo que funciona: objetos y escenas de composición simple (planta, planeta, luna, cohete, manzana que cae), personajes tipo "mascota geométrica" (círculos, elipses, ojos grandes). Lo que falla: anatomía humana/animal detallada, poses complejas, coherencia de un mismo personaje entre varias poses y estilos "ilustración editorial".
- Mitigaciones baratas: (a) plantilla de personaje parametrizada escrita una vez a mano (cuerpo/ojos/boca/color) que el agente solo rellena; (b) restringir a primitivas y `viewBox` fijo; (c) rasterizar y pasar la imagen a un modelo con visión para una revisión, o al menos validar que el XML parsea y que los elementos caen dentro del `viewBox`; (d) emoji vectoriales con licencia abierta como "actores" cuando el dibujo sea difícil (ver sección 4).
- [no probado] La consistencia entre juegos mejora si el SVG se genera a partir de una biblioteca interna de símbolos (`<symbol>`/`<use>`) en vez de dibujar cada vez desde cero.

### Gaps
- No hay benchmark publicado específico de "personajes para niños" ni de SVG animado; la evidencia es sobre iconos/ilustraciones estáticas.
- No se obtuvieron puntuaciones por modelo de SVGenius (solo el resumen), así que no se puede decir qué modelo concreto conviene.
- Solo se hizo un intento propio (n=1); no mide fiabilidad.

---

## 3. ¿Es práctico incrustar sprites/audio en base64 dentro de un único HTML?

### Takeaway
Sí para el volumen de este proyecto (decenas a cientos de KB): los límites de los navegadores están muy por encima y el sobrecoste del 33 % casi desaparece si el HTML se sirve con gzip. Abierto desde disco (`file://`) ese sobrecoste sí se paga en almacenamiento y memoria.

### Cited Findings
- [documentado] "Browsers are not required to support any particular maximum length of data. Chromium and Firefox limit data URLs to 512MB, and Safari (WebKit) limits them to 2048MB"; Firefox 97 subió el límite de 256 KB a 32 MB y Firefox 136 a 512 MB — [MDN, data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data).
- [documentado] Problemas señalados por MDN: errores de sintaxis silenciosos (parámetros inválidos se ignoran sin error) y que la navegación de nivel superior a URLs `data:` está bloqueada en navegadores modernos — [MDN, data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data).
- [medido] Sobrecoste real: hoja WebP de 22 832 bytes → 30 444 en base64 (+33,3 %) → 20 708 tras gzip del texto base64 (−9 % respecto al binario); WebM de 10 413 → 13 884 en base64 → 9 481 con gzip; GLB de 123 072 → 164 096 en base64 — prueba local sobre los archivos de la sección 1.
- [documentado] El exportador glTF de Blender tiene un modo "glTF Embedded" (base64 dentro del JSON) que el propio manual califica de "the least efficient of the available forms, and should only be used when required" — [Manual Blender, glTF 2.0](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/scene_gltf2.rst).

### Inferences
- Un juego con SVG inline + 1–2 hojas de sprites WebP + 3–5 efectos de sonido cortos cabe holgadamente por debajo de 1 MB en un solo HTML; lo que rompe el presupuesto son los motores (Phaser 1,56 MB, Rive wasm 2,4 MB) y el 3D, no los assets.
- [no probado] En `file://` los módulos ES con `import` relativo y `fetch()` de archivos locales suelen fallar por política de origen, así que todo (JS, wasm, GLB, audio) debe ir inline; three.js r187 viene partido en dos módulos (`three.module` importa `./three.core.js`), lo que obliga a empaquetar con un bundler antes de incrustar.
- [no probado] En tabletas/Chromebooks de gama baja, decodificar varios MB de base64 al arrancar añade pausa perceptible; conviene mantener el HTML total por debajo de ~1–2 MB.
- El SVG no necesita base64: va como marcado inline y comprime mejor.

### Gaps
- No se midió tiempo de carga ni memoria en un dispositivo escolar real.
- No se probó audio inline (formato/tamaño típico de un efecto en Opus/MP3) ni wasm de Rive/dotLottie como data URL.

---

## 4. Packs reutilizables y trampas de licencia para un repositorio público (CC0 vs CC-BY vs CC-BY-SA vs GPL)

### Takeaway
Limitar el demo a CC0 (Kenney, packs CC0 de Quaternius/KayKit) y a iconos Apache-2.0/CC-BY con un `CREDITS.md` evita casi todos los problemas; lo que hay que esquivar es CC-BY-SA (OpenMoji), GPL en arte, unDraw (prohíbe redistribuir en packs e integraciones automáticas), los runtimes de Spine y dar por CC0 todo lo de Quaternius o Poly Pizza sin mirar cada ficha.

### Cited Findings

**Kenney**
- [documentado] "Yes, all game assets on the asset pages are public domain licensed (CC0)"; "Attribution is not required"; "You're free to use them, even in commercial projects" — [kenney.nl/support](https://kenney.nl/support).
- [documentado] "Planets": 50 assets 2D, CC0, publicado el 28-jul-2022; zip de 7 MB — [kenney.nl/assets/planets](https://kenney.nl/assets/planets), [itch.io](https://kenney-assets.itch.io/planets).
- [documentado] "Toon Characters 1": 270 archivos, CC0 — [kenney.nl/assets/toon-characters-1](https://www.kenney.nl/assets/toon-characters-1).
- [documentado] "Space Kit" (3D): 150 archivos, CC0; "Simple Space" (2D) enlazado como relacionado — [kenney.nl/assets/space-kit](https://kenney.nl/assets/space-kit), [kenney.nl/assets/simple-space](https://kenney.nl/assets/simple-space).
- [documentado] "Foliage Sprites": 50 archivos, CC0 — [kenney.nl/assets/foliage-sprites](https://kenney.nl/assets/foliage-sprites).

**Quaternius (3D)**
- [documentado] Ya no es todo CC0: "each kit uses either CC0 or the QAL License", indicado en la ficha de cada kit; "attribution is not necessary. However, credit is always appreciated"; "QAL does not allow direct reselling"; formatos citados: .blend y FBX — [quaternius.com/faq](https://quaternius.com/faq.html).
- [documentado] "Stylized Nature MegaKit": 116 modelos, CC0 en itch.io, formatos FBX/OBJ/glTF; descargas de 99 MB (Standard), 172 MB (Pro) y 684 MB (Source) — [quaternius.itch.io](https://quaternius.itch.io/stylized-nature-megakit), [quaternius.com](https://quaternius.com/packs/stylizednaturemegakit.html).
- [documentado] "150+ LowPoly Nature Models" (incluye Ultimate Nature Pack, zip de 21 MB) en .blend/FBX/OBJ, CC0 — [quaternius.itch.io](https://quaternius.itch.io/150-lowpoly-nature-models).
- [documentado, fuente secundaria] "Ultimate Space Kit": 92 modelos, con .blend/FBX/OBJ/glTF; Sketchfab muestra el campo de licencia como "CC Attribution" aunque la descripción dice CC0 (conflicto a revisar) — [Sketchfab](https://sketchfab.com/3d-models/ultimate-space-kit-84c108ff2bcf4d4cbf2adff74a942822), [BlenderNation Bazaar](https://bazaar.blendernation.com/listing/ultimate-space-kit/).

**itch.io (filtro CC0)**
- [documentado] 3 038 resultados bajo "Creative Commons Zero v1.0 Universal"; entre los primeros: KayKit Character Pack: Adventurers, KayKit Forest Nature Pack, KayKit Space Base Bits (Kay Lousberg), Universal Base Characters y Universal Animation Library (Quaternius), Ninja Adventure (pixel-boy). La licencia la declara cada autor — [itch.io/game-assets/assets-cc0](https://itch.io/game-assets/assets-cc0).

**OpenGameArt (mezcla de licencias)**
- [documentado, vía extracto de búsqueda; la página devolvió 403] El FAQ cubre CC0, CC-BY, CC-BY-SA, GPL y OGA-BY; formato de crédito sugerido: `"[asset name]" by [author name] licensed [license(s)]: [asset url]`; CC-BY-SA obliga a que las obras derivadas usen la misma licencia; para CC0 pide (cortesía) enlazar la fuente — [opengameart.org/content/faq](https://opengameart.org/content/faq).
- [documentado, vía extracto de búsqueda] OGA-BY 3.0 es, en esencia, CC-BY sin la cláusula contra medidas tecnológicas (DRM); existe porque muchos artistas consideran que esa restricción va contra el espíritu de CC-BY — [OGA-BY 3.0 FAQ](https://opengameart.org/content/oga-by-30-faq).

**Emoji e ilustraciones**
- [documentado] OpenMoji: CC BY-SA 4.0; atribución sugerida "All emojis designed by OpenMoji – the open-source emoji and icon project. License: CC BY-SA 4.0"; las obras remezcladas/derivadas deben distribuirse bajo la misma licencia; SVG y PNG (72×72 y 618×618), color y negro — [openmoji.org/faq](https://openmoji.org/faq/).
- [documentado] Noto Emoji: fuentes bajo SIL OFL 1.1; "Tools and most image resources are under the Apache license, version 2.0"; banderas en dominio público; incluye SVG y PNG — [github.com/googlefonts/noto-emoji](https://github.com/googlefonts/noto-emoji).
- [documentado] Twemoji (fork mantenido jdecked/twemoji): código MIT, gráficos CC-BY 4.0 (archivo LICENSE-GRAPHICS); el README insiste en que la atribución es "critical" — [github.com/jdecked/twemoji](https://github.com/jdecked/twemoji).
- [documentado] unDraw: uso gratuito comercial y no comercial, sin atribución, **pero** la licencia no incluye "the right to compile assets, vectors or images from unDraw to replicate a similar or competing service", excluye distribuir los assets "in packs or otherwise", cubre medios "automated and non-automated ... to link, embed, scrape, search or download", y prohíbe usarlos para entrenar IA; el resumen de la página pide no crear integraciones — [undraw.co/license](https://undraw.co/license).

**Poly Pizza (3D low-poly)**
- [documentado, fuentes secundarias; la página oficial de licencia dio 404] Mezcla por modelo de CC0 y CC-BY; CC-BY exige crédito del tipo `"[Título]" by [Usuario] (poly.pizza) CC-BY`; formatos GLB/glTF/OBJ; hay API con clave gratuita según una guía de terceros, mientras la página de prensa oficial aún dice que la API "is coming" — [poly.pizza/docs/press](https://poly.pizza/docs/press), [guía de terceros](https://tessl.io/registry/skills/github/jasonkneen/tiny-world-builder/poly-pizza-api).

**Blender y GPL**
- [documentado, vía extracto de búsqueda; blender.org devolvió 403] Lo que se crea con Blender es "your sole property"; la GPL se aplica a la aplicación, no a las obras; en cambio los scripts Python que usan la API de Blender, si se publican, deben ir bajo licencia compatible con GPL — [blender.org/about/license](https://www.blender.org/about/license/), [blender.org/support/faq](https://www.blender.org/support/faq/), [manual](https://docs.blender.org/manual/en/latest/getting_started/about/license.html).
- [documentado] ahujasid/blender-mcp es GPL-3.0-or-later desde la versión 2.4.0 (MIT hasta la 2.3.4) — [github.com/ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp).

### Inferences
- Regla práctica para el repo: (1) solo CC0, Apache-2.0, MIT, OFL y CC-BY; (2) un `CREDITS.md`/`ASSETS.md` con nombre, autor, URL y licencia de cada asset aunque sea CC0 (cuesta poco y cubre CC-BY y Apache); (3) el mismo crédito incrustado en un comentario o pantalla "Créditos" del HTML generado, porque el archivo viaja solo y el repo no lo acompaña.
- CC-BY-SA (OpenMoji) dentro de un juego generado: usar los emoji sin modificar junto a código propio probablemente es una "colección", pero recolorear/recombinar los SVG crea obra derivada bajo CC BY-SA; para un pipeline que edita SVG es más limpio usar Noto Emoji (Apache-2.0) o Twemoji (CC-BY 4.0).
- Los scripts `bpy` que escriba el agente o el equipo, si se publican en el repo, deberían licenciarse GPL-compatible; los PNG/WebM/GLB resultantes no heredan GPL. Si el resto del repo es MIT, aislar esos scripts en una carpeta con su propio LICENSE.
- unDraw no encaja: el pipeline lo incrustaría de forma automatizada y lo redistribuiría, justo lo que la licencia excluye.
- Quaternius ya no es sinónimo de CC0: comprobar la ficha de cada kit (CC0 vs QAL) antes de copiarlo al repo.
- Para un índice de assets consultable por el agente, Kenney es lo más seguro: una sola licencia, sin atribución, y packs coherentes de estilo.

### Gaps
- No se leyó directamente el FAQ de OpenGameArt ni la página de licencia de Blender (403); las citas vienen de extractos de búsqueda.
- No se obtuvo el texto de la licencia QAL de Quaternius ni cuáles kits la usan.
- No se confirmaron formatos de archivo (PNG/SVG vectorial) ni tamaño por sprite de los packs de Kenney; solo número de archivos y tamaño de un zip.
- Kenney no declara expresamente la "redistribución"; se deduce de CC0, no de una frase de su página.
- No se verificó la licencia de Poly Pizza en fuente primaria.

---

## 5. Generación de imágenes gratis con cuota vigente (finales de 2026)

### Takeaway
La API de Gemini no ofrece generación de imágenes en el nivel gratuito según su página oficial de precios; la única cuota gratuita documentada en fuente primaria que se encontró es Cloudflare Workers AI (10 000 "neurons" al día), suficiente para del orden de cien a doscientas imágenes FLUX.1 schnell diarias.

### Cited Findings
- [documentado] Página oficial de precios de la API de Gemini: todos los modelos de imagen listados figuran como "Not available" en la columna Free Tier — Nano Banana 3 (0,0336 USD por imagen 1K), Nano Banana 2.1 (0,0336 USD 1K), Gemini 3.1 Flash Image (0,067 USD 1K), 3.1 Flash Lite Image (0,0336 USD 1K), Gemini 3 Pro Image (0,134 USD 1K/2K), Gemini 2.5 Flash Image (0,039 USD) — [aistudio.google.com/docs/pricing](https://aistudio.google.com/docs/pricing) (redirigida desde ai.google.dev/gemini-api/docs/pricing).
- [documentado] Hilos del foro oficial de desarrolladores confirman límite 0 para modelos de imagen en proyectos gratuitos — [discuss.ai.google.dev](https://discuss.ai.google.dev/t/free-tier-api-image-generation/177423), [discuss.ai.google.dev](https://discuss.ai.google.dev/t/does-gemini-2-5-flash-image-preview-have-free-tier/100509).
- [documentado, fuente no fiable] Un blog de terceros afirma 500 peticiones/día gratis con Gemini 2.5 Flash Image, pero admite que Google no lo confirma; contradice la página oficial — [blog.laozhang.ai](https://blog.laozhang.ai/en/posts/gemini-image-generation-free-limit-2026).
- [documentado] Cloudflare Workers AI: 10 000 Neurons al día sin coste en el plan Workers Free, con reinicio a las 00:00 UTC; `@cf/black-forest-labs/flux-1-schnell` cuesta 4,80 neurons por tesela de 512×512 y 9,60 por paso — [developers.cloudflare.com/workers-ai/platform/pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).
- [documentado, fuentes secundarias contradictorias] Pollinations: unas fuentes dicen uso anónimo sin clave (~1 petición cada 15 s) y endpoint antiguo `/prompt/` aún activo; otras dicen que la API nueva exige clave o incluso tarjeta — [comparativa de terceros](https://toolfreebie.com/?p=333), [Novita](https://blogs.novita.ai/free-ai-image-generation-api-no-key-required/), [freetier.co](https://freetier.co/directory/products/pollinationsai).

### Inferences
- [estimado] Con FLUX.1 schnell en Cloudflare a 4 pasos: 512×512 ≈ 4,8 + 38,4 = 43 neurons (≈230 imágenes/día); 1024×1024 ≈ 19,2 + 38,4 = 58 neurons (≈170 imágenes/día). Suficiente para un demo, no para producción.
- Las imágenes raster generadas no resuelven la animación ni la transparencia limpia (hay que recortar fondo) y pesan 50–300 KB cada una; sirven como fondos o ilustración estática, no como sustituto de sprites animados.
- Para un demo, depender de una cuota gratuita externa añade un punto de fallo (429, cambios de política); el SVG generado por el propio LLM no tiene esa dependencia.

### Gaps
- No se verificó en fuente primaria la licencia de las salidas de FLUX.1 schnell ni las condiciones de uso de las imágenes generadas en Cloudflare; hay que leer los términos antes de publicar.
- No se comprobó la cuota gratuita de la app de consumo de Gemini/AI Studio (interfaz web), que es distinta de la API y no es automatizable.
- No se verificaron en fuente primaria Together AI, Hugging Face ni Pollinations; las cifras que circulan son de agregadores.
- La parte final de la página de precios de Google (sección Imagen) no se llegó a leer.

---

## 6. Ruta 1 en detalle: animación 2D en el navegador — licencias, tamaños y si caben en un único HTML

### Takeaway
CSS/SVG/Canvas nativos cuestan 0 bytes y bastan para el demo; de las librerías, solo las de JS puro con licencia MIT (anime.js, lottie-web, Kaplay, PixiJS) se incrustan sin fricción. Rive y Lottie necesitan además una herramienta de autoría que un agente no maneja, y Spine exige licencia de pago del editor.

### Cited Findings

Tamaños [medido] descargando la última versión de npm desde jsDelivr el 11-dic-2026 (bruto / gzip -9); licencia según `package.json`:

| Librería (versión) | Bruto | gzip | Licencia | Fuente |
|---|---|---|---|---|
| GSAP 3.15.1 (`gsap.min.js`) | 73 KB | 28 KB | "Standard 'no charge' license" (propietaria, Webflow) | [jsDelivr](https://cdn.jsdelivr.net/npm/gsap@latest/dist/gsap.min.js) |
| anime.js 5.0.1 (UMD min) | 131 KB | 46 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/animejs@latest/dist/bundles/anime.umd.min.js) |
| lottie-web 5.13.0 (`lottie.min.js`) | 306 KB | 76 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/lottie-web@latest/build/player/lottie.min.js) |
| lottie-web light (`lottie_light.min.js`, solo SVG) | 168 KB | 46 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/lottie-web@latest/build/player/lottie_light.min.js) |
| dotLottie web (wasm del reproductor) | 1,23 MB | 492 KB | — | [jsDelivr](https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@latest/dist/dotlottie-player.wasm) |
| Rive `@rive-app/canvas` 2.59.0 (`rive.js` + `rive.wasm`) | 748 KB + 2,41 MB | 166 KB + 1,0 MB | MIT | [rive.js](https://cdn.jsdelivr.net/npm/@rive-app/canvas@latest/rive.js), [rive.wasm](https://cdn.jsdelivr.net/npm/@rive-app/canvas@latest/rive.wasm) |
| Rive `canvas-lite` (wasm) | 923 KB | 380 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/@rive-app/canvas-lite@latest/rive.wasm) |
| Spine `spine-canvas` 4.3.13 | 195 KB | 57 KB | Spine Runtimes License | [jsDelivr](https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@latest/dist/iife/spine-canvas.min.js) |
| PixiJS 8.23.0 | 913 KB | 255 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/pixi.js@latest/dist/pixi.min.js) |
| Phaser 4.3.0 | 1,56 MB | 408 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/phaser@latest/dist/phaser.min.js) |
| Kaplay 3001.0.19 | 189 KB | 70 KB | MIT | [jsDelivr](https://cdn.jsdelivr.net/npm/kaplay@latest/dist/kaplay.js) |

- [documentado] GSAP: licencia vigente desde el 30-abr-2025 (modificada el 30-may-2025), copyright Webflow; uso comercial sin coste incluidos los plugins antes de pago (SplitText, MorphSVG); usos prohibidos: emplearla "in tools that allow users to build visual animations without code" que compitan con el constructor visual de Webflow; no es MIT ni código abierto; el FAQ dice que el código GSAP generado por IA no es uso prohibido; la página no aclara de forma expresa la redistribución dentro de un producto — [gsap.com/community/standard-license](https://gsap.com/community/standard-license/).
- [documentado] lottie-web: licencia MIT (copyright Bodymovin, 2015) — [LICENSE.md](https://raw.githubusercontent.com/airbnb/lottie-web/master/LICENSE.md).
- [documentado] Runtime web de Rive: licencia MIT (copyright Rive) — [LICENSE](https://raw.githubusercontent.com/rive-app/rive-wasm/master/LICENSE).
- [documentado] Rive, plan gratuito: "Export .riv files with a splash screen" / "Free exports play a Rive splash screen"; planes de pago desde 9 USD por puesto y mes (Cadet), 32 USD (Voyager), 120 USD (Enterprise) — [rive.app/pricing](https://rive.app/pricing); un anuncio anterior de Rive decía que exportar a productos exigía plan de pago (contradicción a tener en cuenta) — [rive.app/blog/rive-s-new-9-mo-plan](https://rive.app/blog/rive-s-new-9-mo-plan).
- [documentado] Spine Runtimes: se permite integrarlos, pero "each user of the Products must obtain their own Spine Editor license" y la redistribución debe incluir la licencia y el aviso de copyright — [LICENSE de spine-runtimes](https://raw.githubusercontent.com/EsotericSoftware/spine-runtimes/4.2/LICENSE).

### Inferences
- Orden de preferencia para el demo: (1) SVG inline + CSS `@keyframes`/transiciones; (2) Web Animations API o `requestAnimationFrame` sobre Canvas para física simple (caída libre, órbitas) escrita por el agente; (3) hojas de sprites CC0 con `steps()` en CSS o `drawImage`; (4) anime.js o Kaplay si se necesita línea de tiempo o motor; evitar el resto.
- GSAP es técnicamente pequeña y gratuita, pero su licencia propietaria con cláusula de terminación y sin permiso explícito de redistribución es un riesgo innecesario para un repo público que incrusta la librería en cada HTML generado; anime.js (MIT) cubre lo mismo.
- Lottie y Rive no aportan aquí: sus animaciones se crean en After Effects o en el editor de Rive, no por código, y el wasm de Rive (0,9–2,4 MB) pesa más que todo el juego; el splash obligatorio del plan gratuito de Rive tampoco conviene en un producto para aulas.
- Spine queda descartado con presupuesto cero por la exigencia de licencia del editor.
- Para la escena de gravedad (planeta/luna con objetos que caen) no hace falta 3D: círculos SVG o sprites de "Planets" de Kenney + integración de `y += v·dt; v += g·dt` en Canvas muestran la diferencia de g entre Tierra y Luna con unas pocas decenas de líneas.

### Gaps
- No se midió el rendimiento en dispositivos de gama baja (SVG con muchos nodos animados puede ir peor que Canvas).
- No se comprobó si el wasm de Rive o dotLottie puede cargarse desde una data URL en un HTML offline.
- El tamaño del runtime JS de dotLottie (además del wasm) no se midió.
- No se leyó el texto completo de la licencia de GSAP; el resumen procede de su página de licencia y FAQ.

---

## 7. Ruta 3 en detalle: Blender headless (`blender --background --python script.py`) — qué es realista, requisitos y decisión go/no-go; servidores MCP

### Takeaway
Técnicamente funciona hoy: Blender 5.3.1 renderiza EEVEE sin pantalla en Linux y un script bpy de ~150 líneas genera la escena en décimas de segundo. Pero para el demo es **no-go como paso del pipeline por petición** (más espera, más bytes, necesita bucle de verificación visual y una instalación de ~450 MB con GPU), y como mucho "go" para pre-renderizar a mano una o dos escenas vistosas. Los servidores MCP de Blender no ayudan a un pipeline headless.

### Cited Findings

**Versión, tamaño, licencia**
- [documentado] Versión estable actual: Blender 5.3, publicada el 10-nov-2026; 5.2 LTS (14-jul-2026) con soporte hasta julio de 2028; 4.5 LTS con soporte hasta julio de 2027; 5.4 en alfa — [índice de notas de versión](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/index.md).
- [medido] El paquete snap de Blender 5.3.1 (compilado el 08-dic-2026) ocupa 451 MB — salida de `snap info blender` en la máquina de pruebas; paquete en [snapcraft.io/blender](https://snapcraft.io/blender).
- [documentado, vía extracto de búsqueda] Las obras creadas con Blender son propiedad de quien las crea y la GPL no se les aplica; los scripts que usan la API Python, si se publican, deben ser GPL-compatibles — [blender.org/about/license](https://www.blender.org/about/license/), [blender.org/support/faq](https://www.blender.org/support/faq/).

**Línea de comandos y requisitos de EEVEE**
- [documentado] Render sin interfaz: `blender -b file.blend -o //render -F PNG -x 1 -a`; "Arguments are executed in the order they are given!" (salida y formato antes de `-a`/`-f`); `-E CYCLES` elige motor, `blender -E help` los lista; no hace falta servidor X en Linux — [manual, command line render](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/advanced/command_line/render.rst).
- [documentado] "Being a rasterization engine, EEVEE only uses the power of the GPU to render"; "There is no plan to support CPU (software) rendering as it would be very inefficient"; "Headless rendering is not supported on headless Windows systems"; sin soporte multi-GPU — [manual, limitaciones de EEVEE](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/eevee/limitations/limitations.rst).
- [documentado] El render OpenGL realmente headless en Linux se introdujo en 2022 reintentando con la plataforma EGL "surfaceless" (`EGL_MESA_platform_surfaceless`); solo en Linux — [commit "Introduce headless OpenGL rendering on Linux"](https://lists.blender.org/pipermail/bf-blender-cvs/2022-August/176810.html).
- [medido] En Blender 5.3.1 sobre Linux, EEVEE renderizó sin `DISPLAY` ni `WAYLAND_DISPLAY` usando Vulkan por defecto (NVIDIA e Intel) y también sobre rasterizado por CPU de Mesa (lavapipe en Vulkan, llvmpipe en OpenGL con `--gpu-backend opengl`): funciona pese a no estar "soportado", a 4,5–5,5 s por fotograma de 512×512 frente a 0,33 s con la RTX 3050 Ti y 1,13 s con la Iris Xe — prueba local (tabla de la sección 1); opción `--gpu-backend` documentada en `blender --help`.
- [documentado, fuente comercial a tratar con cautela] Un proveedor de granjas de render afirma que EEVEE sin contexto gráfico por hardware falla o cae a OpenGL por software "very slow or crashes" — [irendering.net](https://irendering.net/eevee-next-headless-dilemma-cloud-render-farm-guide/).

**Qué puede guionizar un agente con bpy**
- [medido] Con un solo script y sin `.blend` previo se creó: escena vacía (`read_factory_settings(use_empty=True)`), materiales Principled, curvas NURBS con grosor y crecimiento animado (`bevel_factor_end`), mallas con shape keys animadas, primitivas con escala animada, cámara ortográfica, luz, fondo transparente, render de animación y export GLB (`bpy.ops.export_scene.gltf(export_format='GLB', export_animations=True, export_morph=True)`); todo corrió a la primera sin errores de API en 5.3.1 — prueba local, script `/tmp/claude-1000/s/652646942331/scratchpad/blender_test/bean.py`.
- [medido] Que el script corra no implica que la imagen sea correcta: las hojas quedaron invisibles por orientación (ver sección 1) — prueba local.
- [documentado] Export glTF: anima solo transformaciones de objetos/huesos y valores de shape keys; "Animation of other properties, like physics, lights, or materials, will be ignored"; curvas y datos no-malla no se conservan; las instancias de Geometry Nodes se exportan con una opción marcada como experimental; luces de área e iluminación del mundo se ignoran; texturas deben ser PNG/JPEG; hay compresión Draco y Meshopt; modos de animación Actions / NLA Tracks / Scene — [manual, glTF 2.0](https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/scene_gltf2.rst).
- [documentado] Con "Apply Modifiers" activado las shape keys no se exportan (limitación conocida de la API) — [issue #73724](https://projects.blender.org/blender/blender/issues/73724).

**Servidores MCP de Blender**
- [documentado] ahujasid/blender-mcp (38,4 k estrellas): un add-on abre un servidor de sockets TCP dentro de una sesión de Blender en marcha y un servidor MCP le envía órdenes; herramienta `execute_blender_code` para Python arbitrario; integra Poly Haven, Sketchfab, Poly Pizza y generadores (Hyper3D Rodin, Hunyuan3D, Meshy, Tripo); puede ver capturas de la escena para verificar — [github.com/ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp).
- [documentado] Advertencias del propio proyecto: ejecutar código arbitrario es "powerful but potentially dangerous"; "The addon's socket server has no authentication or encryption"; solo una instancia de servidor MCP a la vez; operaciones complejas hay que trocearlas; el servidor arranca "when Blender opens" y se controla desde la barra lateral del visor 3D — [github.com/ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp).
- [documentado, sin verificar] Existe al menos un servidor de terceros orientado a headless ("blender-headless-mcp") — [glama.ai](https://glama.ai/mcp/servers/ysrg2003/blender-headless-mcp).

### Inferences
- Argumentos para **no-go** en el pipeline por petición: (a) ×300 en bytes si se entrega 3D en tiempo real y pérdida de la animación de curvas en glTF; (b) la calidad depende de un bucle "render → mirar → corregir" que añade minutos y un modelo con visión; (c) hay que instalar y mantener ~450 MB y una GPU o aceptar ~2 min por escena en EEVEE sin ella; (d) el resultado de un script de primer intento (formas básicas, materiales planos) no es mejor que un SVG bien hecho, solo distinto.
- Argumentos para un **go acotado**: como herramienta interna de pre-render de 1–2 "escenas héroe" del demo (p. ej. Tierra y Luna con una pelota cayendo), exportadas a WebM con alfa u hoja WebP de 10–45 KB e incrustadas como assets fijos; coste: 1–3 h de una persona, cero dependencia en tiempo de generación.
- Si aun así se quisiera automatizar, lo robusto es `blender -b --python` con plantillas parametrizadas escritas y verificadas a mano (el agente solo pasa parámetros: número de hojas, colores, gravedad), no bpy libre generado por el LLM; y shape keys o escala en lugar de `bevel_factor_end` si el destino es GLB.
- Blender MCP está pensado para trabajo interactivo con la GUI abierta; para un pipeline por lotes añade un servidor de sockets sin autenticación y licencia GPL-3.0 sin aportar nada sobre invocar `blender -b`. Su único valor aquí sería la autoverificación visual, que también puede hacerse renderizando un fotograma y dándoselo al modelo.
- En un servidor sin GPU, Cycles por CPU con pocas muestras o Workbench son más predecibles que EEVEE por software; Workbench usó contexto GPU en la prueba, así que la opción segura sin GPU es Cycles.
- Para el alumno, un pre-render (vídeo u hoja de sprites) no exige WebGL ni three.js; `<model-viewer>`/three.js solo tendrían sentido si el objetivo didáctico es rotar un objeto 3D.

### Gaps
- No se pudo abrir blender.org (403): faltan el tamaño oficial de descarga del instalador/tarball de 5.3 y los requisitos mínimos oficiales de GPU (versión de OpenGL/Vulkan).
- No se probó Geometry Nodes por script (solo curvas y shape keys) ni una escena planeta/luna con física; se considera factible pero sin medir.
- No se probó en Windows/macOS ni en un servidor realmente sin GPU ni controladores; el manual dice que EEVEE headless no está soportado en Windows.
- Los tiempos incluyen compilación de shaders del primer fotograma; no se separó ese coste.
- No se evaluó blender-mcp en ejecución ni el servidor "headless" de terceros.
- No se estimó con datos cuántas iteraciones necesita de media un LLM para dejar correcta una escena bpy; solo hay un caso (1 defecto en 1 intento).
