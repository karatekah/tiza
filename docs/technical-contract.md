# Tiza technical contract

**English** · [Español](CONTRATO.md) · [Home](../README.md) · [Tests](testing.md)

Tiza uses Node.js 24, CommonJS and a [web client](../src/web/) with no build step. The [local server](../src/servidor.js) and [Vercel functions](../api/) share the engine and [creation loop](../src/agentes/bucle.js). They differ in how they send progress, store requests and publish games.

## Teacher API

Send a `POST /api/pedidos` request with `Content-Type: application/json`. This example body works in both environments.

```json
{ "pedido": "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria" }
```

| Operation | Local server | Vercel demo |
| --- | --- | --- |
| `GET /api/estado` | Provider, model, simulation flags, publishing mode and queue status. | `demo: true`, `simulado: true` and `publicacion: "vercel"`. |
| `POST /api/pedidos` | Returns `{id}` and queues the request. The API accepts up to 2,000 characters. | Up to 600 characters and one supported topic. Returns an `X-Pedido` header and an `application/x-ndjson` stream. |
| `GET /api/pedidos/:id` | `id`, `pedido`, `estado`, `etapa`, `eventos` and `resultado` when available. The client polls every 1.5 seconds while processing. | No such route. Read the POST response stream. |
| `GET /api/pedidos` | Request summaries. The server recovers saved results on restart. | Returns `[]`. Each tab keeps up to three requests in `sessionStorage` if space permits. |

The form accepts 600 characters. The local server returns 400 for an empty or oversized request and 404 for an unknown ID. On [Vercel](../api/pedidos.js), handle HTTP errors before streaming separately from errors inside the stream.

- **400** for an empty or oversized request, **415** for a non-JSON content type and **422** if the topic does not clearly match either gravity or beans.
- **503** if a model key is present. The public deployment only accepts the simulated provider.
- With **200**, read one complete JSON line at a time. Expect `{evento}` objects followed by `{resultado}` or `{error}`. A disconnected stream without a final result does not confirm delivery.

## Creation loop

`crearJuego(pedido, { id, dir, alEvento, urlDe, demo })` returns a promise. The options control where files go and how results reach the client. Each event includes `t`, `etapa` and `texto_docente`. Some stages also include `tipo` and `datos`.

1. The [planner](../src/agentes/planificador.js) writes `contrato.json` with the grade, objective, mechanic, controls, win condition, reference data, misconceptions and checks.
2. The [designer](../src/agentes/disenador.js) supplies JSON configuration for the selected plugin. Each attempt produces `spec-N.json`.
3. The tools validate and simulate the game. The bot tries to win and a second run receives no input. The report identifies checks by stage and ID. A blocking failure stops that version before packaging.
4. The packager embeds the selected plugin, its dependencies, the core, the configuration and artwork in one HTML file. Playwright uses a controlled clock, keyboard and mouse to test rendering, controls, victory, console errors and network activity. It captures the start, gameplay and final screens.
5. The [evaluator](../src/agentes/evaluador.js) reviews the content when a model and enough time are available. Only the Gemini integration accepts screenshots. Simulated mode skips model review.
6. The loop accepts a version that passes blocking checks and has no serious content findings. It allows up to three repairs after the first attempt. The designer receives the base configuration and prioritized failures. In simulated mode it restores the example values.
7. If issues remain, the loop can choose an eligible earlier version with no serious accuracy issues or test a fallback example. A missing essential tool or a failed fallback can end the run with `estado: "error"`.
8. The publisher prepares the link and QR code. The final check opens the file offline. When a served URL is available, the verifier also opens it online and compares the content.

The [provider](../src/agentes/proveedor.js) tries configured keys in order — Gemini, Cerebras and OpenRouter. Without keys, the local process matches keywords to an example and can use the first available example for an unknown topic. The public demo filters topics before starting the loop. Process variables take precedence over [`.env`](../.env.example). The default local `TOPE_MS` budget is 240,000 ms. The [Vercel request function](../vercel.json) has a separate 180-second limit.

### Local configuration

The examples work without keys. To enable a provider, copy `.env.example` to `.env` only if the latter does not exist. Set one of `GEMINI_API_KEY`, `CEREBRAS_API_KEY` or `OPENROUTER_API_KEY`. Restart the server and check `GET /api/estado`. This endpoint reports the configuration without calling the provider. Each request result records `llamadas_a_modelo` and `revisado_por_modelo`.

Set `GEMINI_MODEL`, `CEREBRAS_MODEL` or `OPENROUTER_MODEL` to select a model explicitly. Otherwise the provider queries its model list. `LLM_TIMEOUT_MS` limits each call and `LLM_REINTENTOS` counts total attempts per provider, including the first. Keep keys and credential files out of the repository.

## Engine and tools

See the runnable [gravity](../specs/ejemplo-gravedad.json) and [bean](../specs/ejemplo-frijol.json) examples. They share `mecanica`, `titulo`, `grado`, `objetivo`, `instrucciones`, `mensajes`, `arte` and `fuentes`. Each mechanic's schema defines the remaining fields and ranges.

| Interface | Responsibility |
| --- | --- |
| [Registry](../src/motor/mecanicas/index.js) | Exposes `suelta_y_acierta` and `cuida_y_ordena` in Node. Each browser module registers itself in `globalThis.JUEGO_MECANICAS`. |
| `M.validar(spec)` and `M.verificar(spec, estadoFinal)` | Check the rules and measurements against [reference data](../datos/). Each check includes `id`, `pasa`, `bloqueante`, `esperado`, `medido` and `detalle`. |
| `M.crear(spec, deps)` | Creates a deterministic game. `paso()` advances 1/60 s. `estado()` returns a serializable phase, level, time, score, mistakes, measurements and entities. |
| `M.bot(estado, spec)` and `M.entrada(juego, evento)` | The bot suggests `{tecla}`, `{clic: {x,y}}` or `null`. Input accepts `{tipo: "tecla", tecla}` or `{tipo: "puntero", x, y}` in canvas coordinates. |
| `M.dibujar(ctx, estado, spec, util)` | Draws on a logical 960 × 540 canvas in the browser. The [core](../src/motor/nucleo.js) exposes `window.__game` with `version`, `spec`, `estado()`, `sugerencia()` and `pasos`. The initial phase is `inicio`. |

The [tools](../src/herramientas/) export CommonJS functions. These calls illustrate their main signatures. The loop decides which steps to run based on previous results.

```js
validar_spec(spec)
simular_partida(spec)
empaquetar(spec, rutaSalida)
await probar_juego(rutaHtml, { dirCapturas })
await publicar({ id, rutaHtml, slug, demo })
await verificar_entrega({ rutaHtml, url })
```

Validation, simulation, browser testing and delivery verification return `pasa` and `pruebas`. A report can pass with warnings if no blocking checks fail. Simulation adds `mediciones` and `estadoFinal`. The browser test adds `capturas`, `erroresConsola` and `textoVisible`. The packager returns `{ruta, bytes}` and the publisher returns `url`, `url_descarga`, `modo`, `qr_data_url` and `ms`.

## Publishing and reports

- **Local.** The server uses `PORT` or 3000. It serves `/juegos/<id>/` from `public/juegos/<id>/` and `/salidas/` from `salidas/`. Append `?descargar=1` to force a download. The standalone CLI checks the local file without assuming a server is running.
- **Optional Firebase Hosting.** `FIREBASE_PROJECT` with `GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_TOKEN` enables deployment of [`public/`](../firebase.json). The publisher queues deployments and falls back to local hosting on failure. Inspect `resultado.publicacion.modo`. End-to-end validation of this deployment is pending.
- **Vercel.** [`api/juego.js`](../api/juego.js) rebuilds `/juegos/<tema>` and `/descargas/<tema>.html` from the template. Valid topics are `gravedad` and `frijol`. The optional `grado` parameter accepts values such as `3.º de primaria`. The request function sends screenshots inline and deletes the temporary directory when finished.

Locally, `salidas/<id>/` contains `registro.jsonl`, per-attempt reports and files, the selected `spec.json` and `resultado.json`. Status moves from `en_curso` to `listo` or `error`. Before sharing, check `url_jugar`, `url_descarga`, `respaldo`, `version_entregada`, `nota` and `informe.no_ejecutadas`. A `listo` result can include warnings. `entrega_verificada` is `true` on a successful final check, `false` on failure and `null` if skipped. `revisado_por_modelo` indicates whether a model reviewed the game.

## Engine 1.0

The [engineering guide](ENGINE.md) and [detailed contract](CONTRATO.md) cover the SQLite server, JSON Patch, versioned replay, metrics and local-only generation. A failed publication clears the URL and QR code and preserves the verified offline file.
