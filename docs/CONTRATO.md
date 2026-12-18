# Contrato técnico de Tiza

[English](technical-contract.md) · **Español** · [Inicio](es/README.md) · [Pruebas](PRUEBAS.md)

Tiza usa Node.js 24, CommonJS y una [interfaz web](../src/web/) sin compilación. El [servidor local](../src/servidor.js) y las [funciones de Vercel](../api/) comparten el motor y el [ciclo de creación](../src/orquestador/workflow.js). Difieren en el transporte de los eventos, la persistencia y la publicación.

## API del docente

Envía un `POST /api/pedidos` con `Content-Type: application/json`. Ejemplo de cuerpo válido en ambos entornos.

```json
{ "pedido": "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria" }
```

| Operación | Servidor local | Demo en Vercel |
| --- | --- | --- |
| `GET /api/estado` | Proveedor, modelo, modo simulado, publicación y cola. | `demo: true`, `simulado: true` y `publicacion: "vercel"`. |
| `POST /api/pedidos` | Devuelve `{id}` y pone el trabajo en cola. Admite hasta 2000 caracteres en la API. | Hasta 600 caracteres y un solo tema compatible. Devuelve `X-Pedido` y un flujo `application/x-ndjson`. |
| `GET /api/pedidos/:id` | `id`, `pedido`, `estado`, `etapa`, `eventos` y, cuando corresponda, `resultado`. La web consulta cada 1,5 segundos mientras se procesa. | No existe esta ruta. El cliente lee la respuesta al POST. |
| `GET /api/pedidos` | Resúmenes del servidor. Al reiniciar, recupera los resultados y reanuda los pendientes. | Devuelve `[]`. La pestaña conserva hasta tres pedidos en `sessionStorage` si hay espacio. |

El formulario admite 600 caracteres. El servidor local devuelve 400 si el pedido está vacío o es demasiado largo y 404 si el identificador no existe. En [Vercel](../api/pedidos.js), el cliente debe distinguir los errores HTTP previos al flujo de los errores que llegan dentro de él.

- **400** para pedidos vacíos o demasiado largos, **415** para un cuerpo sin tipo JSON y **422** si el tema no corresponde de forma inequívoca a gravedad o frijol.
- **503** si se detecta una clave de modelo. El despliegue público solo acepta el proveedor simulado.
- Con estado **200**, lee una línea JSON completa cada vez. Llegan objetos `{evento}` y al final `{resultado}` o `{error}`. Un flujo interrumpido sin resultado no confirma la entrega.

## Ciclo de creación

`crearJuego(pedido, { id, dir, alEvento, urlDe, demo })` devuelve una promesa. Las opciones permiten a cada entorno definir dónde se escriben los archivos y cómo llegan al cliente. Cada evento incluye `t`, `etapa` y `texto_docente`. Según la etapa también contiene `tipo` y `datos`.

1. El [planificador](../src/agentes/planificador.js) prepara `contrato.json` con grado, objetivo, mecánica, controles, condición de victoria, datos, ideas erróneas y pruebas.
2. El [diseñador](../src/agentes/disenador.js) entrega una configuración JSON para el plugin elegido. Cada intento genera `spec-N.json`.
3. Las herramientas validan y simulan. El bot intenta ganar y una segunda partida se queda sin entradas. El informe conserva las pruebas de cada etapa por separado. Un fallo bloqueante detiene esa versión antes del empaquetado.
4. El empaquetador incrusta el plugin seleccionado, sus dependencias declaradas, el núcleo, la configuración y el arte en un HTML. Playwright usa un reloj controlado, teclado y ratón. Comprueba el lienzo, las acciones, la victoria, la consola y la red. Guarda capturas de inicio, partida y final.
5. El [evaluador](../src/agentes/evaluador.js) revisa el contenido cuando dispone de modelo y tiempo. Solo Gemini admite capturas en esta integración. En modo simulado no hay una revisión del contenido por modelo.
6. El ciclo acepta una versión que supere las comprobaciones bloqueantes y no tenga observaciones graves de contenido. Puede hacer hasta tres reparaciones después del intento inicial. El diseñador recibe la versión base y los fallos prioritarios. En modo simulado recupera los valores del ejemplo.
7. Si persisten problemas, el ciclo puede seleccionar una versión anterior apta sin errores graves de exactitud o probar un ejemplo de respaldo. Si falta una herramienta imprescindible o tampoco pasa el respaldo, devuelve `estado: "error"`.
8. El publicador prepara la URL y el QR. La última comprobación abre el archivo sin conexión. Si dispone de una URL servida, también la abre con conexión y compara el contenido.

El [proveedor](../src/agentes/proveedor.js) sigue el orden Gemini, Cerebras y OpenRouter según las claves disponibles. Sin claves, el modo local elige una plantilla por palabras clave y puede recurrir al primer ejemplo si no reconoce el tema. La demo pública filtra el tema antes de llamar al ciclo. El entorno del proceso tiene prioridad sobre [`.env`](../.env.example). El presupuesto local `TOPE_MS` es de 240 000 ms por defecto. La función de pedidos de [Vercel](../vercel.json) tiene un límite independiente de 180 segundos.

### Configuración local

Para probar los ejemplos no necesitas claves. Si quieres activar un proveedor, copia `.env.example` a `.env` solo si aún no existe y completa una de las variables `GEMINI_API_KEY`, `CEREBRAS_API_KEY` u `OPENROUTER_API_KEY`. Reinicia el servidor y consulta `GET /api/estado`. Esta consulta identifica la configuración sin gastar una llamada al proveedor. El resultado de cada pedido registra `llamadas_a_modelo` y `revisado_por_modelo`.

Puedes fijar el modelo con `GEMINI_MODEL`, `CEREBRAS_MODEL` u `OPENROUTER_MODEL`. Si se omite, el proveedor consulta su lista de modelos. `LLM_TIMEOUT_MS` limita cada llamada y `LLM_REINTENTOS` cuenta los intentos totales por proveedor, incluido el primero. Mantén las claves y los archivos de credenciales fuera del repositorio.

## Motor y herramientas

Las configuraciones de [gravedad](../specs/ejemplo-gravedad.json) y [frijol](../specs/ejemplo-frijol.json) son ejemplos ejecutables. Comparten `mecanica`, `titulo`, `grado`, `objetivo`, `instrucciones`, `mensajes`, `arte` y `fuentes`. El esquema de cada mecánica define el resto de campos y sus rangos.

| Interfaz | Responsabilidad |
| --- | --- |
| [Registro](../src/motor/mecanicas/index.js) | Expone `suelta_y_acierta` y `cuida_y_ordena` en Node. En el navegador, cada módulo se registra en `globalThis.JUEGO_MECANICAS`. |
| `M.validar(spec)` y `M.verificar(spec, estadoFinal)` | Comprueban las reglas y las mediciones frente a las [hojas de datos](../datos/). Cada prueba incluye `id`, `pasa`, `bloqueante`, `esperado`, `medido` y `detalle`. |
| `M.crear(spec, deps)` | Crea un juego determinista. `paso()` avanza 1/60 s. `estado()` devuelve fase, nivel, tiempo, aciertos, errores, mediciones y entidades serializables. |
| `M.bot(estado, spec)` y `M.entrada(juego, evento)` | El bot sugiere `{tecla}`, `{clic: {x,y}}` o `null`. La entrada recibe `{tipo: "tecla", tecla}` o `{tipo: "puntero", x, y}` en coordenadas del lienzo. |
| `M.dibujar(ctx, estado, spec, util)` | Dibuja en el navegador sobre un lienzo lógico de 960 × 540. El [núcleo](../src/motor/nucleo.js) expone `window.__game` con `version`, `spec`, `estado()`, `sugerencia()` y `pasos`. La fase inicial es `inicio`. |

Las [herramientas](../src/herramientas/) exportan funciones CommonJS. Estas llamadas muestran las firmas principales. El ciclo decide qué pasos ejecutar según los resultados.

```js
validar_spec(spec)
simular_partida(spec, { grabar: true })
empaquetar(spec, rutaSalida)
await probar_juego(rutaHtml, { dirCapturas, trace })
await publicar({ id, rutaHtml, slug, demo })
await verificar_entrega({ rutaHtml, url })
```

La validación, la simulación, la prueba en navegador y la verificación devuelven `pasa` y `pruebas`. Un informe puede pasar con advertencias si ninguna prueba bloqueante falla. La simulación añade `mediciones` y `estadoFinal`. La prueba en navegador añade `capturas`, `erroresConsola` y `textoVisible`. El empaquetador devuelve `{ruta, bytes}` y el publicador devuelve `url`, `url_descarga`, `modo`, `qr_data_url` y `ms`.

## Publicación e informes

- **Local.** El servidor escucha en `PORT` o 3000. Sirve `/juegos/<id>/` desde `public/juegos/<id>/` y `/salidas/` desde `salidas/`. `?descargar=1` fuerza la descarga. El comando independiente comprueba el archivo local sin dar por disponible un servidor.
- **Firebase Hosting opcional.** `FIREBASE_PROJECT` con `GOOGLE_APPLICATION_CREDENTIALS` o `FIREBASE_TOKEN` activa el despliegue de [`public/`](../firebase.json). El publicador serializa los despliegues y vuelve al modo local si fallan. Comprueba `resultado.publicacion.modo`. Falta validar este despliegue de extremo a extremo.
- **Vercel.** [`api/juego.js`](../api/juego.js) reconstruye `/juegos/<tema>` y `/descargas/<tema>.html` desde la plantilla. Los temas son `gravedad` y `frijol`. El parámetro opcional `grado` admite valores como `3.º de primaria`. La función de pedidos envía las capturas como datos en línea y elimina su directorio temporal al terminar.

En local, `salidas/<id>/` contiene `registro.jsonl`, los informes y archivos por intento, la configuración elegida en `spec.json` y `resultado.json`. El registro técnico por evento conserva etapa, momento y decisión. Los eventos completos de la interfaz se recuperan de la base de datos. El estado pasa de `en_curso` a `listo` o `error`. Antes de compartir un juego, comprueba `url_jugar`, `url_descarga`, `respaldo`, `version_entregada`, `nota` e `informe.no_ejecutadas`. El estado `listo` puede incluir avisos. `entrega_verificada` vale `true` si la comprobación final pasó, `false` si falló o no se pudo ejecutar. `revisado_por_modelo` indica si hubo revisión con modelo.

## Verificación de entrega (0.1.1)

Cada prueba se identifica por la pareja `etapa` e `id`. El adaptador de herramientas devuelve `success`, `status`, `durationMs`, `data`, `checks` y `errors`. Un informe incompleto, contradictorio o sin navegador bloquea la verificación. El resultado distingue `resultados.generacion`, `resultados.archivo` y `resultados.publicacion`. La publicación puede quedar en `null` si el servidor local está apagado. Una URL fallida se retira junto con su QR y se conserva la descarga local verificada.

## Replay v1 (0.2.0)

`src/motor/replay` exporta `recordGame(spec, options)`, `replayGame(spec, trace)`, `compareReplay(a,b)` y `compareInBrowser(page,spec,trace)`. Cada evento se aplica antes del paso `tick`, empezando por cero. Se guardan estado inicial, checkpoints cada 60 pasos, estado y tick finales y hashes SHA-256. Una configuración, versión, semilla o tasa de pasos incompatible impide reproducir. Los estados discretos exigen igualdad y las magnitudes físicas admiten error absoluto de 1e-9.

## Plugins y controles (0.3.0)

El registro descubre directorios de `src/motor/plugins` con manifiesto 1.x y dependencias admitidas. `src/motor/core/types.d.ts` describe el contrato. `window.__game.grabar()` antes de Jugar habilita captura en memoria. `window.__game.grabacion()` devuelve entradas y pasos completos para `traceFromInputs(spec, datos)`. Solo se empaquetan la mecánica seleccionada y sus dependencias.

## Ejecución y parches (0.4.0)

`crearJuego(pedido,{dir,id,recuperar:true,signal,topeMs})` reanuda etapas confirmadas del mismo pedido si coinciden las entradas, el código y el entorno. El límite de la demo es 165 s. Los parches llevan `baseHash`, `reason` y hasta 16 operaciones `replace` sobre escalares autorizados existentes. Se rechazan rutas repetidas, bases desactualizadas, ciclos y regresiones. Máximo tres reparaciones. Si falla el enlace en la demo se entrega `archivo_base64` con la copia offline verificada antes de borrar el directorio temporal.

## Plantillas y caché (0.5.0)

`npm run crear:spec -- ./mi-juego.json` usa el esquema de un plugin registrado y genera sólo el HTML local verificado, sin pedir ni cargar credenciales. El equivalente en JavaScript es `crearJuego(titulo,{spec,soloArchivo:true})`. No reemplaza una configuración inválida por otra temática. `src/demo/catalogo.js` limita la demo pública a sus ejemplos autorizados. El motor acepta otras temáticas y plugins locales. Los resultados compatibles se reutilizan por contenido, excepto la comprobación de enlaces publicados.

## Pruebas por propiedades (0.6.0)

La generación con `grabar:true` evalúa el bot ideal y cinco perfiles de control antes del navegador. Un fallo de determinismo o de integridad del motor bloquea la entrega. Los defectos de configuración detectados al validar o simular se entregan al reparador con las pruebas y la evidencia disponible. La campaña de desarrollo usa `fast-check` sin llamar al modelo. Tras reducir un fallo de validación atribuible a datos, el diseñador recibe el caso con `soloLocal:true`. Si hay una plantilla compatible, busca un cambio de un solo campo. El informe conserva `clase`, la traza disponible y la propuesta en `reparacion`. Sólo marca `aceptada:true` si pasan la validación, la repetición de las entradas originales, el perfil reducido y la simulación. El hallazgo sigue bloqueando CI y el parche queda para revisión.

## Backend persistente (0.7.0)

El servidor local acepta `Idempotency-Key` en `POST /api/pedidos`. Repetir clave y texto devuelve el mismo id. Cambiar el pedido con la misma clave da 409. Bajo `/api/pedidos/:id` usa `POST /cancelar`, `POST /reintentar`, `GET /versiones`, `GET /metricas` y `GET /replay`. La cancelación termina en `error`. El reintento conserva el identificador y el historial. Los trabajos `en_curso` se reanudan al arrancar. Al restaurar una publicación local se comparan los SHA-256 de la página y la descarga con el HTML de origen. Se vuelven a generar si faltan o han cambiado. La comprobación de la URL se ejecuta de nuevo incluso si la publicación ya se confirmó. SQLite y objetos por contenido residen en `.tiza/`. Un solo proceso coordina cada base. `TIZA_DATA_DIR` reubica también salidas y juegos. Vercel sigue sin base ni workers persistentes.
