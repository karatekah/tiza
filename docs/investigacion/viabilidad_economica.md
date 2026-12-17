# Viabilidad económica y operativa: pipeline de agentes LLM que genera minijuegos educativos con presupuesto S/ 0

Fecha de consulta de todas las fuentes: 11 dic 2026. Etiquetas por afirmación: **[D]** documentado en página oficial vigente · **[D-3º]** documentado solo por terceros · **[E]** estimación propia (cálculo a partir de cifras documentadas) · **[NP]** no probado · **[NC]** no confirmado para fines de 2026.

Advertencia de método: las páginas se leyeron con una herramienta que resume el HTML; donde el resumen fue ambiguo lo indico. Todo número de cuota debe releerse en la consola del proveedor antes de depender de él.

---

## 1. Niveles gratuitos de API LLM vigentes en diciembre de 2026

### Takeaway
El panorama cambió respecto a 2025: **GitHub Models fue retirado (30 jul 2026), Mistral "Free mode" ya no incluye uso de API, Hugging Face no da créditos de inferencia a cuentas gratis y OpenRouter ya no lista los modelos gratis clásicos (Qwen coder, DeepSeek, Llama)**. Las opciones gratuitas con respaldo oficial hoy son Gemini API (free tier, cifras solo visibles en AI Studio), Cerebras (Free Trial, la más generosa documentada), Groq (plan Free, cifras exactas no confirmadas), OpenRouter (50 req/día) y Cloudflare Workers AI (10 000 Neurons/día, ~1–2 juegos/día).

### Cited Findings

**Google Gemini API**
- [D] Modelos con free tier ("Free of charge" en entrada y salida): Gemini 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite, 3.1 Flash-Lite, 3 Flash Preview, 2.5 Flash-Lite, Gemini 4 Hydrogen (más variantes Live/TTS/Transcribe). Los Gemini 4 Carbon, Neon y Argon figuran como "Not available" en free tier. — [Pricing](https://aistudio.google.com/docs/pricing) (destino de la redirección de ai.google.dev/gemini-api/docs/pricing)
- [D] Uso de datos: tarjeta Free dice "Content used to improve our products"; la de pago, "Content **not** used to improve our products". — [Pricing](https://aistudio.google.com/docs/pricing)
- [D] La página de rate limits **no publica RPM/TPM/RPD del free tier para los modelos de texto Flash**; remite a "can be viewed in Google AI Studio". Sí dice: "Rate limits are applied per project, not per API key" y "Specified rate limits are not guaranteed and actual capacity may vary". — [Rate limits](https://aistudio.google.com/docs/rate-limits)
- [D] Requisito del nivel Free: "Active project or free trial; some projects need verification"; la facturación (prepago mínimo USD 5) solo se exige para Tier 1. No se menciona tarjeta para Free. — [Rate limits](https://aistudio.google.com/docs/rate-limits)
- [D] Perú aparece en la lista de países disponibles para Gemini API y AI Studio; la página no menciona restricciones del free tier por región. — [Available regions](https://aistudio.google.com/docs/available-regions)
- [D] Structured outputs (JSON Schema) disponibles; combinarlos con function calling está en Preview y "available only to Gemini 4 and Gemini 3 series models" (se nombran gemini-4-hydrogen y gemini-3.8-flash). Esquemas complejos pueden dar `400 INVALID_ARGUMENT`; `minLength`/`maxLength` no se fuerzan. — [Structured output](https://aistudio.google.com/docs/structured-output)
- [D-3º] Velocidad Gemini 3.8 Flash (high): entre ~137 y ~305 tokens/s según la captura; tiempo hasta el primer token de respuesta 13–25 s con razonamiento alto (22,75 s vía Google AI Studio en una de las vistas). Cifras inconsistentes entre páginas del mismo sitio. — [Artificial Analysis](https://artificialanalysis.ai/models/gemini-3-8-flash)

**Groq**
- [D] Existe plan Free; pasar a Developer exige método de pago ("To upgrade from the Free tier to the Developer tier, you'll need to provide a valid payment method"), de lo que se infiere que Free no pide tarjeta. Al bajar de plan se vuelve a "Free tier rate limits and restrictions". — [Billing FAQs](https://console.groq.com/docs/billing-faqs)
- [NC] Límites exactos del plan Free: la página de rate limits muestra una sola tabla y el texto dice "the limits shown below are the base limits for the Developer plan" (aunque hay pestañas "Free Plan Limits"/"Developer Plan Limits"). Tabla visible: `openai/gpt-oss-120b` 30 RPM, 1K RPD, 8K TPM, 200K TPD; `openai/gpt-oss-20b` igual; `qwen/qwen3.8-27b` 30 RPM, 1K RPD, 8K TPM, 200K TPD. Los valores reales de la organización están en console.groq.com/settings/limits. — [Rate limits](https://console.groq.com/docs/rate-limits)
- [D] En 429 se devuelve cabecera `retry-after` (segundos), solo cuando se excede el límite. — [Rate limits](https://console.groq.com/docs/rate-limits)
- [D] Velocidades declaradas (T/s) y salida máxima: gpt-oss-120b 500 T/s, 65 536 tokens de salida; gpt-oss-20b 1000 T/s; llama-3.3-70b-versatile 280 T/s, 32 768; llama-3.1-8b-instant 560 T/s; qwen/qwen3.8-27b (preview) 450 T/s, 16 384; muse-spark-open (preview) 350 T/s. Los modelos preview "may be discontinued at short notice". — [Models](https://console.groq.com/docs/models)
- [D] Structured outputs estrictos (`json_schema`, `strict: true`) en gpt-oss-20b, gpt-oss-120b, qwen3.8-27b y muse-spark-open; el resto solo JSON Object Mode. "Streaming and tool use are not currently supported with Structured Outputs." — [Structured outputs](https://console.groq.com/docs/structured-outputs)

**OpenRouter**
- [D] Modelos `:free`: 20 solicitudes/minuto; 50 solicitudes/día si se han comprado menos de 10 créditos, 1000/día con ≥10 créditos comprados (el umbral efectivo es 9). — [Limits](https://openrouter.ai/docs/api-reference/limits)
- [D] Modelos gratis listados hoy con uso para código/agentes: `meta/muse-ember-1.1:free` (1M ctx), `recursive/flint-v1.1:free` (262K, "coding agents"), `nvidia/nemotron-3-ultra-550b-a55b:free` (1M), `nvidia/nemotron-3.5-lightning:free` (1M), `google/gemma-4-31b-it:free` y `google/gemma-4-26b-a4b-it:free` (262K). No aparecen Qwen coder, DeepSeek, gpt-oss, Llama, Devstral ni Kimi en el filtro gratis. — [Models, max_price=0](https://openrouter.ai/models?max_price=0)

**Cerebras**
- [D] Límites "Free Trial": `gpt-oss-120b` 5 RPM, 30K TPM sin caché (90K total), 1M TPH, 1M TPD; `qwen-3.8-27b` 300 RPM, 150K TPM sin caché (750K total, subido temporalmente desde 450K), sin tope horario ni diario; `inkling-2-small` (preview) 15 RPM, 30K/150K TPM, 1M TPD. — [Rate limits](https://inference-docs.cerebras.ai/support/rate-limits)
- [D] Velocidad y contexto (gratis/pago): gpt-oss-120b "~3000" T/s, 65k/131k; qwen-3.8-27b "~1850" T/s, 64k/128k; inkling-2-small "~1,500" T/s, 64K/256K. — [Models overview](https://inference-docs.cerebras.ai/models/overview)
- [D] "Add a valid payment method to receive a one-time $5 promotional credit… You will not be charged or automatically enrolled in paid usage." "Free accounts have lower per-minute limits than paid accounts." — [Pricing](https://www.cerebras.ai/pricing), [Quickstart](https://inference-docs.cerebras.ai/quickstart)

**Mistral**
- [D] "Free mode" incluye una asignación mensual para probar Vibe y Studio "but no API usage"; sin pay-as-you-go las llamadas con API key "fail with HTTP status 402 (code 2314)". — [Tiers](https://docs.mistral.ai/deployment/laplateforme/tier/)
- [D] Codestral 25.08 está en la tabla de deprecados (retiro 31 dic 2026); los Devstral figuran como deprecados/retirados. — [Models overview](https://docs.mistral.ai/getting-started/models/models_overview/)
- [D-3º] Guías de terceros discrepan (una afirma que el free tier de API seguía en oct 2026; otra que el crédito de USD 10/mes desapareció el 7 oct 2026). Se impone la doc oficial. — [aifreeapi](https://www.aifreeapi.com/en/posts/mistral-api-free-tier), [pricingsaas](https://pricingsaas.com/companies/mistral/diffs/2026W48)

**GitHub Models**
- [D] El servicio fue "fully retired as of July 30, 2026" (playground, catálogo, API de inferencia y BYOK). No hay cuota gratuita. — [GitHub Docs](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models)

**Cloudflare Workers AI**
- [D] Plan Free: "10,000 Neurons per day at no charge"; al excederlo "further operations will fail with an error"; reinicio 00:00 UTC. — [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [D] Coste por millón de tokens: `@cf/openai/gpt-oss-120b` 31 818 Neurons entrada / 68 182 salida; `@cf/qwen/qwen2.5-coder-32b-instruct` 60 000 / 90 909; `@cf/meta/llama-3.3-70b-instruct-fp8-fast` 26 668 / 204 805. — [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)

**Hugging Face Inference Providers**
- [D] Cuentas Free: créditos mensuales "None"; solo pueden usar Inference Providers comprando créditos. PRO: USD 2/mes. `hf-inference` se centra en CPU (embeddings, modelos pequeños históricos). — [Pricing and Billing](https://huggingface.co/docs/inference-providers/pricing)

### Inferences
- [E] Cloudflare Workers AI rinde ~2 juegos/día con gpt-oss-120b: un juego de 60k tokens de entrada + 30k de salida ≈ 1 909 + 2 045 ≈ 3 950 Neurons; con llama-3.3-70b ≈ 7 740 Neurons (1 juego/día). Sirve solo como último respaldo.
- [E] OpenRouter gratis sin créditos: 50 req/día ÷ ~8 llamadas por juego ≈ 6 juegos/día en total, compartidos entre desarrollo y demo.
- [E] Cerebras `qwen-3.8-27b` es la opción gratuita documentada con más holgura (300 RPM, sin tope diario), pero el aumento de TPM es "temporal" y el nombre "Free Trial" sugiere que puede caducar.
- Gemini: como los límites son por proyecto y no por clave, crear varias claves en el mismo proyecto no amplía la cuota.
- No enviar datos personales de alumnos ni docentes al free tier de Gemini (contenido usado para mejorar productos).

### Gaps
- RPM/RPD/TPM reales del free tier de Gemini para 3.8 Flash / 4 Hydrogen: no están en la doc; hay que leerlos en AI Studio con la cuenta del equipo.
- Tabla del plan Free de Groq: no confirmada; puede que la cuenta gratis tenga límites menores a los 8K TPM mostrados.
- Si Cerebras exige tarjeta para el Free Trial o solo para el crédito de USD 5; duración del Free Trial.
- Disponibilidad en Perú de Groq, Cerebras, OpenRouter y Cloudflare: no verificada (solo Gemini lo documenta).
- Soporte de tool calling/JSON estricto de los modelos `:free` de OpenRouter: no verificado [NP].

---

## 2. Anthropic (créditos, Agent SDK, `claude -p`) y Gemini CLI

### Takeaway
La API de Claude **no tiene nivel gratuito ni créditos para cuentas nuevas**; la única vía sin gasto nuevo es que un integrante ya tenga plan **Max (USD 100/mes de crédito API), Ultra (USD 200) o Team**, cuyos créditos sí cubren API y Agent SDK. Usar el login de suscripción (OAuth de Free/Pro/Max/Ultra) para atender a usuarios de un producto **no está permitido**. Gemini CLI fue reemplazado por Antigravity CLI para cuentas sin pago; su cuota gratuita es semanal y sin cifra publicada.

### Cited Findings
- [D] "The Claude API has no free tier or self-serve trial, and new accounts don't include free credits." Compra mínima USD 5. — [Pricing FAQ](https://platform.claude.com/docs/en/about-claude/pricing)
- [D] Planes Max, Ultra y Team incluyen créditos mensuales de API: USD 100 (Max), USD 200 (Ultra), hasta USD 500 agrupados (Team). Cubren Claude API, Managed Agents, **Claude Agent SDK** y playground; no cubren Claude Code. No requieren método de pago en la Console. "Free, Pro, and Enterprise plans aren't eligible." Nuevos suscriptores pueden reclamar tras 7 días. Caducan cada ciclo; al agotarse, las solicitudes se detienen (no se cobra al plan). — [API credits for subscribers](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers)
- [D] Precios relevantes: Claude Haiku 5.5 USD 0,10/0,50 por MTok (prompts ≤100k tokens); Sonnet 5.5 USD 2/10; Opus 5.5 USD 4/20. Los modelos 4.7+ usan un tokenizador que produce ~30 % más tokens. — [Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [D] Agent SDK: "Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK. Use the API key authentication methods…". Uso regido por los Commercial Terms. — [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)
- [D] "OAuth authentication is intended exclusively for purchasers of Claude Free, Pro, Max, Ultra, Team, and Enterprise subscription plans and is designed to support ordinary use of Claude Code and other native Anthropic applications." "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users." Los límites anunciados de los planes "assume ordinary, individual usage of Claude Code and the Agent SDK". Anthropic puede aplicar medidas sin aviso. — [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- [D] `claude -p` (modo no interactivo) admite `--output-format json|stream-json` y `--json-schema`; `--bare` "doesn't use your subscription login" y exige `ANTHROPIC_API_KEY`; `--bare` será el modo por defecto de `-p` en una versión futura. — [Headless](https://code.claude.com/docs/en/headless)
- [D] Gemini CLI: "Gemini CLI was replaced by Antigravity CLI on June 18th, 2026" (usuarios sin pago y Google One). La página aún lista 1000 solicitudes/usuario/día con login de Google y 250/día con API key sin pago (solo modelos Flash). — [Gemini CLI quotas](https://geminicli.com/docs/resources/quota-and-pricing)
- [D] Antigravity plan gratuito: "Access to Gemini 4 Hydrogen", "A meaningful quota, refreshed weekly", "A weekly rate limit"; todos los planes tienen "scheduled tasks and the CLI". No menciona uso headless ni uso de datos. — [Antigravity plans](https://antigravity.google/docs/plans)
- [D-3º] Un rastreador reporta que la doc de precios de Anthropic cambió el 7 dic 2026 de ofrecer créditos de prueba a negarlos (coincide con la doc oficial actual). — [usagepricing](https://www.usagepricing.com/blueprint/activity/anthropic-2026-12-07-api-free-credits-removed)

### Inferences
- **Permitido**: que cada integrante use Claude Code / `claude -p` con su propia suscripción como herramienta de desarrollo (escribir el pipeline, depurar). **No permitido**: que el backend del producto, al atender a docentes, llame a Claude con credenciales OAuth de una suscripción Free/Pro/Max/Ultra de un integrante (eso es "route requests through… plan credentials on behalf of their users"). Para el producto hace falta API key.
- [E] Si alguien del equipo tiene Max/Ultra con ≥7 días, el crédito incluido hace viable Claude sin gasto nuevo: un juego de 60k entrada + 30k salida cuesta ≈ USD 0,021 con Haiku 5.5, ≈ USD 0,42 con Sonnet 5.5 y ≈ USD 0,84 con Opus 5.5 (sin caché). USD 100 ≈ 4 700 juegos con Haiku o ≈ 240 con Sonnet.
- Si solo tienen Pro, Claude queda fuera del producto con S/ 0.
- Antigravity CLI como motor del producto es arriesgado: cuota semanal opaca y términos de automatización no publicados.

### Gaps
- Cifra de la cuota semanal gratuita de Antigravity y si su modo headless puede usarse dentro de un servicio: sin fuente oficial (solo hilos de foro).
- No se revisaron los Consumer Terms completos de Anthropic; la conclusión se basa en la página Legal and compliance y la nota del Agent SDK.
- Qué planes tiene realmente el equipo (dato a preguntar).

---

## 3. Modelos locales (Ollama / llama.cpp) en portátil sin GPU

### Takeaway
En 8–16 GB caben modelos de 2–14 B de parámetros (Qwen2.5-Coder 7b/14b, Gemma 4 e2b/e4b/12b); los modelos de código actuales (qwen3-coder 30b, qwen3-coder-next de 52 GB) no caben. En CPU la velocidad plausible es de un dígito de tokens/s, suficiente quizá para una especificación JSON corta fuera de la demo, **no** para generar 5–30k tokens de código en vivo.

### Cited Findings
- [D] `qwen2.5-coder` en Ollama: 1.5b 986 MB, 3b 1,9 GB, 7b 4,7 GB, 14b 9,0 GB, 32b 20 GB; contexto 32K; etiqueta "tools". — [Ollama tags](https://ollama.com/library/qwen2.5-coder/tags)
- [D] Modelos de código más recientes: `qwen3-coder` solo en 30b y 480b; `qwen3-coder-next` (80B totales, 3B activos) con etiqueta mínima de 52 GB; `kimi-k2.7-code` (actualizado hace 6 meses, sin tamaños listados). `deepseek-coder`/`deepseek-coder-v2` no se actualizan desde hace ~2 años y no tienen etiqueta tools. — [Ollama search](https://ollama.com/search?q=coder), [qwen3-coder-next](https://ollama.com/library/qwen3-coder-next)
- [D] `gemma4`: e2b 4,6–7,5 GB, e4b 6,6–9,5 GB, 12b 7,7–8,0 GB, 26b 16–19 GB, 31b 19–20 GB; contexto 128K (e2b/e4b) y 256K; function calling nativo y modos de thinking. LiveCodeBench v6: 31B 80,0 %, 26B 77,1 %, E4B 52,0 %, E2B 44,0 %; Codeforces ELO 2150 / 1718 / 940 / 633. Sin cifra para 12B. — [Ollama gemma4](https://ollama.com/library/gemma4)
- [D] Ollama fuerza salida estructurada pasando un JSON Schema en `format` (también vía API compatible con OpenAI con `response_format`); recomienda temperatura 0 e incluir el esquema en el prompt. No disponible en Ollama cloud. — [Structured outputs](https://docs.ollama.com/capabilities/structured-outputs)
- [D-3º, fiabilidad baja] Un blog reporta ~3,8 tokens/s para Qwen 2.5 7B Q4_K_M en un Xeon de 4 núcleos solo CPU. — [dev.to](https://dev.to/manoir_yantai_f22f01340f0/-running-llms-on-cpu-in-2026-real-benchmarks-from-a-4-core-xeon-server-a-4-4pll)
- [D-3º, fiabilidad baja; páginas no abiertas, solo extractos de búsqueda] Otros blogs dan ~8 tokens/s (Mistral 7B Q4_K_M, Ryzen 7 PRO 6850U) y ~18 t/s (7B) / ~10,5 t/s (13–14B) en un Ryzen 9 7950X de escritorio. — [itsfoss](https://itsfoss.com/testing-local-llms-without-gpu), [techplained](https://www.techplained.com/run-llms-without-gpu)
- [D] Licencias de los runtimes: Ollama MIT, llama.cpp MIT. — [ollama/ollama](https://github.com/ollama/ollama), [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp)

### Inferences
- [E] Tiempo en CPU a 4–8 tokens/s: especificación JSON de 1 500 tokens ≈ 3–6 min; código de 10 000 tokens ≈ 21–42 min; 30 000 tokens ≈ 1–2 h. Inviable en demo en vivo y casi inviable para iterar.
- [E] Memoria: en 8 GB solo es prudente un modelo ≤4,7 GB (qwen2.5-coder:7b o gemma4:e2b) y compite con Chromium (0,4–1 GB) y el sistema; en 16 GB cabe qwen2.5-coder:14b (9 GB) o gemma4:12b, con poco margen si además corre el navegador.
- [E] Calidad: los modelos que caben (E4B 52 % en LiveCodeBench; 7b–14b de 2024) son razonables para rellenar un JSON validado por esquema (el esquema fuerza la forma, no el acierto pedagógico), pero poco fiables para escribir un juego completo sin errores. Arquitectura sugerida por esto: plantillas de juego fijas escritas a mano + LLM que solo produce la especificación JSON.
- El modo local es un respaldo "sin red" para la etapa de spec, no el camino principal.

### Gaps
- No encontré benchmark reproducible de Qwen2.5-Coder 14B ni de Gemma 4 en portátil solo CPU; medir con `llama-bench -ngl 0` u `ollama run --verbose`.
- Calidad real de estos modelos para specs de juegos en español: no probada.
- Licencias de los pesos (Qwen, Gemma 4): la página de Ollama no las muestra; no verificadas.

---

## 4. Frameworks de agentes compatibles con niveles gratuitos

### Takeaway
Todos los candidatos son de código abierto y gratuitos; el coste es el tiempo de aprendizaje. Para un flujo lineal (spec → código → probar → revisar ×3 → publicar), un bucle propio con llamadas HTTP y JSON estructurado es lo más barato de depurar; ADK es la opción "framework" más alineada con el free tier de Gemini.

### Cited Findings
- [D] Google ADK: Apache-2.0; disponible en Python, TypeScript, Go, Java (y Kotlin); conectores de modelo para Gemini (AI Studio o Agent Platform), LiteLLM, Ollama, Claude, vLLM, entre otros. — [google/adk-python](https://github.com/google/adk-python), [ADK models](https://adk.dev/agents/models/)
- [D] Claude Agent SDK: Python y TypeScript; ejecuta el binario de Claude Code; requiere API key para productos; uso regido por los Commercial Terms (el repo Python figura como MIT). — [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview), [repo](https://github.com/anthropics/claude-agent-sdk-python)
- [D] OpenAI Agents SDK: MIT, Python. — [openai/openai-agents-python](https://github.com/openai/openai-agents-python)
- [D] LangGraph: MIT, Python. — [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph)
- [D] Vercel AI SDK: TypeScript; la API de GitHub devuelve licencia "NOASSERTION" (leer el archivo LICENSE). — [vercel/ai](https://github.com/vercel/ai)
- [D] LiteLLM (puente multi-proveedor): Python; licencia "NOASSERTION" en la API de GitHub. — [BerriAI/litellm](https://github.com/BerriAI/litellm)
- [D] Restricciones que afectan al diseño del bucle: en Groq, structured outputs no admite streaming ni tool use a la vez; en Gemini, structured outputs + function calling está en Preview. — [Groq](https://console.groq.com/docs/structured-outputs), [Gemini](https://aistudio.google.com/docs/structured-output)

### Inferences
- Un bucle propio (una función por etapa, salida JSON validada, reintentos) evita depender de que el framework soporte bien a cada proveedor gratuito y facilita cambiar de proveedor ante un 429.
- Si se necesitan "agentes" explícitos, ADK con Gemini da nombres de agente/herramienta visibles con poco código; Claude Agent SDK solo tiene sentido si hay créditos Max/Ultra/Team.
- Separar "llamada con esquema estricto" (spec, veredicto de revisión) de "llamada de texto libre" (código) esquiva las incompatibilidades streaming/tools/JSON.

### Gaps
- No verifiqué en esta sesión la documentación de OpenAI Agents SDK sobre uso con otros proveedores, ni la de LangGraph/Vercel AI SDK sobre proveedores gratuitos concretos [NP].
- Tiempo real de puesta en marcha de cada framework: no medido.

---

## 5. Coste operativo de Playwright/Chromium y dónde ejecutarlo

### Takeaway
Chromium headless pide cientos de MB de disco y del orden de 0,4–1 GB de RAM, lo que descarta Render gratis (512 MB) y hace que los hostings gratuitos viables exijan tarjeta (Cloud Run) o tengan límites de duración (Vercel Hobby, 300 s). Lo más seguro con S/ 0 es **ejecutar el backend en un portátil del equipo y exponerlo con túnel**, sabiendo que **los Quick Tunnels de Cloudflare no soportan SSE**.

### Cited Findings
- [D] Playwright: los navegadores "will take a few hundred megabytes of disk space"; ejemplo: Chromium ~281 MB, Firefox 187 MB, WebKit 180 MB. `npx playwright install --with-deps --only-shell` instala solo el headless shell. Caché en Linux `~/.cache/ms-playwright`, Windows `%USERPROFILE%\AppData\Local\ms-playwright`. Puede usar Chrome/Edge ya instalados con `channel`. Licencia Apache-2.0. — [Playwright browsers](https://playwright.dev/docs/browsers), [repo](https://github.com/microsoft/playwright)
- [D-3º] Medición (jun 2025): pico de memoria 1 094 MB con Chromium estándar, 706 MB headless, 690 MB configuración mínima. — [datawookie](https://datawookie.dev/blog/2025/06/playwright-browser-footprint/)
- [D-3º, solo extracto] Otra comparación (2026, 5 ejecuciones): 416–532 MB y 1,3–1,65 s de CPU en una página de 20 tarjetas. — [GoLogin](https://gologin.com/blog/browser-automation-tools/)
- [D] Vercel: el Chrome de Puppeteer pesa ~280 MB en Linux; para Chromium en funciones se recomienda `@sparticuz/chromium` con "1,600 MB or more" de memoria. Hobby: 2 GB / 1 vCPU, duración máxima 300 s (incluye respuestas en streaming), bundle 250 MB. — [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
- [D] Render free: 0,1 CPU / 512 MB RAM; se suspende tras 15 min sin tráfico entrante; despertar ≈ 1 minuto; 750 horas de instancia/mes; sistema de archivos efímero. — [Render free](https://render.com/docs/free)
- [D] Fly.io: "$1 of credit with no credit card"; "$5 of usage every month once you add a card"; máximo 3 Machines en plan Free; máquina mínima `shared-cpu-1x` 256 MB a USD 2,19/mes. — [Fly pricing](https://docs.fly.io/about/pricing)
- [D] Cloud Run free tier (facturación por solicitud): 2 millones de solicitudes, 360 000 GB-segundo y 180 000 vCPU-segundo al mes, 1 GB de salida desde Norteamérica. "A Google Cloud billing account is required to access the Google Cloud Free Tier"; la prueba gratuita (USD 300, 90 días) exige tarjeta u otro medio de pago. Cloud Build: 2 500 minutos/mes. — [Free cloud features](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [D] Hugging Face Spaces: "Static Spaces are free for everyone. Gradio and Docker Spaces run on compute and require a paid plan to create" (PRO). CPU Basic (2 vCPU, 16 GB) no tiene coste horario, pero crear el Space de cómputo requiere plan de pago. — [Spaces overview](https://huggingface.co/docs/hub/spaces-overview)
- [D] GitHub Actions: runners estándar gratis en repos públicos; GitHub Free incluye USD 12/mes de cómputo en privados y 500 MB de artefactos. Codespaces: 120 horas-núcleo y 15 GB-mes gratis por cuenta personal; máquina mínima de 2 núcleos. — [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Codespaces billing](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)
- [D] Cloudflare Quick Tunnel (TryCloudflare): sin cuenta ni dominio; "up to 200 in-flight requests", el exceso devuelve 429; **"Quick Tunnels do not support Server-Sent Events (SSE)"**; el hostname cambia en cada arranque; "for testing and development". — [TryCloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)
- [D] Túnel con nombre de Cloudflare: "you must add a website to Cloudflare" antes de publicar (hace falta un dominio propio). — [Create tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)
- [D] ngrok free: 1 GB de transferencia/mes, 20 000 solicitudes HTTP/mes, 3 endpoints y 3 agentes, 4 000 solicitudes/min; página intersticial ante tráfico HTML de navegador (se evita con la cabecera `ngrok-skip-browser-warning` o tras aceptar, cookie de 7 días); un dominio dev asignado que se mantiene entre reinicios; "needs no credit card". — [ngrok free plan limits](https://ngrok.com/docs/pricing-limits/free-plan-limits/)
- [D] Tailscale Funnel: "available for all plans"; solo puertos 443, 8443 y 10000; solo TLS; nombre `*.ts.net`; límites de ancho de banda no configurables y sin cifra; en beta. — [Tailscale Funnel](https://tailscale.com/kb/1223/funnel)

### Inferences
- [E] Render gratis no puede correr Chromium (512 MB y 0,1 CPU frente a 400–1 000 MB medidos por terceros). Fly sin tarjeta (USD 1) tampoco es base estable.
- [E] Cloud Run con 1 vCPU y 2 GiB: el tope gratuito equivale a ~50 horas activas/mes (180 000 vCPU-s; 360 000 GB-s ÷ 2), suficiente para una demo, pero exige cuenta de facturación con tarjeta: no cumple "S/ 0 sin riesgo" si el equipo no quiere registrar tarjeta.
- [E] Codespaces de 2 núcleos da ~60 h/mes gratis y puede correr backend + Chromium con puerto reenviado; es el plan B "en la nube" más realista sin tarjeta (rendimiento y RAM por medir).
- [E] Vercel Hobby es arriesgado para el pipeline completo: 300 s de tope frente a un juego con 3 iteraciones que puede superarlo.
- Portátil + túnel: usar ngrok (dominio estable, sin tarjeta) o Tailscale Funnel; si se usa Cloudflare Quick Tunnel, el progreso debe ir por polling o WebSocket, no por SSE. Servir el front desde hosting estático y llamar a la API del túnel con `fetch` (añadiendo la cabecera de ngrok) evita la página intersticial; `EventSource` no permite cabeceras personalizadas, así que conviene streaming con `fetch` o WebSocket [NP].
- Reutilizar un único navegador y abrir un contexto/página por juego reduce RAM y arranques.

### Gaps
- No hay cifra oficial de RAM por instancia ni de tiempo de arranque de Chromium en Playwright; medir en los portátiles.
- No verifiqué si SSE/WebSocket atraviesan sin cortes ngrok gratis y Tailscale Funnel [NP].
- RAM de la máquina de 2 núcleos de Codespaces: la página de facturación no la indica.
- Si GitHub Actions es apto como "backend bajo demanda" (latencia de arranque del runner): no medido.

---

## 6. Hosting gratuito para la app docente y el streaming de progreso

### Takeaway
El front estático y los juegos publicados caben holgadamente en hosting estático gratuito (GitHub Pages, Cloudflare Workers/Pages, Static Spaces de Hugging Face). El streaming de progreso depende de dónde viva el backend: Cloudflare Workers gratis no corta streams mientras el cliente siga conectado; Vercel Hobby los corta a 300 s; Render gratis añade ~1 min de arranque en frío.

### Cited Findings
- [D] Cloudflare Workers Free: 100 000 solicitudes/día (reinicio a medianoche UTC; exceso → Error 1027), 10 ms de CPU por solicitud (la espera de `fetch()` no cuenta), 128 MB por isolate, 50 subsolicitudes; sin límite duro de duración mientras el cliente siga conectado, incluidas respuestas en streaming; Static Assets: 20 000 archivos por versión, 25 MiB por archivo. — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [D] Vercel Hobby: funciones gratis dentro de límites; duración máxima 300 s incluyendo respuestas en streaming; runtime Edge debe empezar a responder en 25 s y puede transmitir hasta 300 s. — [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
- [D] Render free: suspensión a los 15 min sin tráfico, ~1 min para despertar; mensajes WebSocket cuentan como tráfico y una conexión WebSocket nueva despierta el servicio; SSE no se menciona. — [Render free](https://render.com/docs/free)
- [D] GitHub Pages figura como gratuito en la página de facturación de Actions. — [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [D] Static Spaces de Hugging Face son gratis para todos. — [Spaces overview](https://huggingface.co/docs/hub/spaces-overview)

### Inferences
- Arquitectura de mínimo riesgo: front + juegos publicados en hosting estático; backend (LLM + Playwright) en portátil con túnel; canal de progreso por WebSocket o por polling cada 1–2 s (funciona incluso con Quick Tunnel).
- Publicar cada juego como un único HTML autocontenido simplifica el "bundle and publish": basta subir un archivo (o un commit a un repo con Pages).
- Un Worker gratuito puede actuar de proxy/orquestador ligero hacia APIs LLM (la espera de red no consume los 10 ms de CPU), pero no puede ejecutar Chromium.

### Gaps
- Límites concretos de GitHub Pages (tamaño, builds/hora, latencia de publicación) y de Cloudflare Pages: no consultados.
- Latencia entre "push" y juego visible en Pages: medir; puede ser el paso más lento de "publicar".

---

## 7. Puntos típicos de fallo en demos en vivo y mitigaciones

### Takeaway
Los fallos documentados que más probablemente frenen la demo son cuotas (429, tope diario agotado durante las pruebas previas), capacidad no garantizada del free tier, arranques en frío y latencia hasta el primer token. La mitigación con respaldo oficial es reintentar con backoff exponencial y jitter respetando `retry-after`; el resto (proveedor de respaldo, ejecución pregenerada, vídeo) es práctica de ingeniería, no documentación de proveedor.

### Cited Findings
- [D] Gemini recomienda "implementing an exponential backoff strategy" con jitter aleatorio y número máximo de reintentos para 429 y 5xx; reintentar solo errores transitorios (429, 408, 5xx). — [Troubleshooting](https://aistudio.google.com/docs/troubleshooting)
- [D] Gemini: "Specified rate limits are not guaranteed and actual capacity may vary". — [Rate limits](https://aistudio.google.com/docs/rate-limits)
- [D] Groq: 429 con cabecera `retry-after`; modelos preview pueden retirarse con poco aviso. — [Rate limits](https://console.groq.com/docs/rate-limits), [Models](https://console.groq.com/docs/models)
- [D] Topes diarios duros: OpenRouter 50 solicitudes/día en modelos gratis; Workers AI falla al pasar 10 000 Neurons hasta las 00:00 UTC (19:00 de Lima). — [OpenRouter](https://openrouter.ai/docs/api-reference/limits), [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [D] Anthropic con créditos de plan: al agotarse, "API requests stop until your next monthly API credits arrive". — [API credits](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers)
- [D] Túneles: Quick Tunnel devuelve 429 por encima de 200 solicitudes en curso, no soporta SSE y cambia de URL en cada arranque; ngrok gratis devuelve 403 al agotar 20 000 solicitudes/mes. — [TryCloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/), [ngrok](https://ngrok.com/docs/pricing-limits/free-plan-limits/)
- [D] Arranque en frío: Render ~1 min tras 15 min de inactividad. — [Render free](https://render.com/docs/free)
- [D-3º] Latencia de cola: 13–25 s hasta el primer token de respuesta en Gemini 3.8 Flash con razonamiento alto. — [Artificial Analysis](https://artificialanalysis.ai/models/gemini-3-8-flash)
- [D] Claude Code emite eventos `system/api_retry` con `retry_delay_ms` y categoría de error (`rate_limit`, `overloaded`…), útil para mostrar reintentos en la interfaz. — [Headless](https://code.claude.com/docs/en/headless)

### Inferences
- Cadena de respaldo sugerida (por holgura documentada): Cerebras qwen-3.8-27b → Gemini Flash → Groq gpt-oss-120b → OpenRouter `:free`; todas hablan JSON por HTTP, así que una capa fina de "proveedor" basta.
- Mitigaciones sin fuente oficial pero prudentes: guardar en disco cada ejecución completa (spec, código, capturas, veredictos) y poder reproducirla como "replay" con los mismos eventos de progreso; tener 3–5 juegos ya publicados; grabar un vídeo de una ejecución real; llevar datos móviles como red alternativa; bajar el nivel de razonamiento del modelo para recortar el primer token; fijar timeouts por etapa y un máximo de iteraciones.
- Con Quick Tunnel la URL cambia al reiniciar: preferir ngrok (dominio estable) para QR o enlaces impresos.

### Gaps
- No encontré una fuente oficial que documente "ejecución en caché/pregenerada" o "vídeo de respaldo" como mitigación; se presentan como inferencia.
- Frecuencia real de 429 en cada free tier: sin datos públicos fiables; hay que medirla.

---

## 8. Presupuesto aproximado de tiempo y tokens por juego, y qué medir

### Takeaway
Con velocidades documentadas, generar 5–30k tokens tarda segundos en Cerebras/Groq y 1–4 min en Gemini Flash; el cuello de botella real en gratis no es la velocidad sino el **TPM y los topes diarios** (p. ej. 8K TPM implicaría ≥4–11 min por juego). Estimación de extremo a extremo: ~1–3 min por juego en el mejor caso gratuito y 5–12 min en el peor; todo debe validarse con mediciones locales.

### Cited Findings
- [D] Velocidades de salida declaradas: Cerebras gpt-oss-120b ~3000 T/s y qwen-3.8-27b ~1850 T/s; Groq gpt-oss-120b 500 T/s, qwen3.8-27b 450 T/s, llama-3.3-70b 280 T/s. — [Cerebras](https://inference-docs.cerebras.ai/models/overview), [Groq](https://console.groq.com/docs/models)
- [D-3º] Gemini 3.8 Flash: 137–305 T/s; primer token 13–25 s (high). — [Artificial Analysis](https://artificialanalysis.ai/models/gemini-3-8-flash)
- [D] Límites que acotan el ritmo: Cerebras Free Trial qwen-3.8-27b 300 RPM / 150K TPM sin caché, gpt-oss-120b 5 RPM / 30K TPM / 1M TPD; Groq (tabla base Developer) 30 RPM / 8K TPM / 200K TPD; OpenRouter 20 RPM / 50 req/día. — [Cerebras](https://inference-docs.cerebras.ai/support/rate-limits), [Groq](https://console.groq.com/docs/rate-limits), [OpenRouter](https://openrouter.ai/docs/api-reference/limits)
- [D] Salida máxima por llamada en Groq: gpt-oss-120b 65 536 tokens; qwen3.8-27b 16 384. Contexto gratis en Cerebras: 64–65k. — [Groq](https://console.groq.com/docs/models), [Cerebras](https://inference-docs.cerebras.ai/models/overview)

### Inferences

**Supuestos [E] (no medidos):** por juego, 1 llamada de spec (1,5–2k tokens de salida), 1 de código (4–15k), hasta 3 ciclos de revisión (0,5–1k cada uno) + corrección (2–8k cada uno si se reescribe el archivo; menos si se devuelven parches). Total de salida 5–30k tokens (dato del encargo); entrada acumulada 20–60k tokens porque el código se reenvía en cada revisión/corrección. Cada prueba en navegador: 5–20 s (arranque + jugar con guion + capturas) — sin fuente, a medir. Publicación: 5–60 s — a medir.

**Presupuesto de tokens por etapa [E]:**

| Etapa | Entrada (tokens) | Salida (tokens) | Llamadas |
|---|---|---|---|
| Spec JSON | 1–2k | 1,5–2k | 1 |
| Código del juego | 3–5k | 4–15k | 1 |
| Revisión tras prueba (×0–3) | 5–17k c/u | 0,5–1k c/u | 0–3 |
| Corrección (×0–3) | 5–17k c/u | 2–8k c/u | 0–3 |
| **Total** | **~20–60k** | **~5–30k** | **2–8** |

**Tiempo por juego [E]:**

| Ruta | Generación LLM (30k salida) | Espera por límites | Navegador (1–4 pruebas) | Total estimado |
|---|---|---|---|---|
| Cerebras qwen-3.8-27b (~1850 T/s) | ~16 s + latencias de red | despreciable (150K TPM) | 5–80 s | ~1–2 min |
| Groq gpt-oss-120b (500 T/s) | ~60 s | si aplica 8K TPM: 90k tokens ÷ 8k ≈ 11 min; con 35k tokens ≈ 4–5 min | 5–80 s | ~2 min sin tope; 5–12 min con 8K TPM |
| Gemini 3.8 Flash (137–305 T/s) | ~100–220 s + 13–25 s × 2–8 llamadas (primer token) | desconocida (cuota no publicada) | 5–80 s | ~3–8 min |
| Claude Haiku 5.5 con créditos de plan | velocidad no consultada | según tier Start | 5–80 s | no estimado |
| Local CPU (4–8 T/s) | 1–2 h | ninguna | 5–80 s | inviable para código; 3–6 min solo para la spec |

**Capacidad diaria [E]** (suponiendo ~90k tokens totales y ~8 llamadas por juego en el peor caso): Groq con 200K TPD ≈ 2 juegos/día (≈ 5–8 si el juego es pequeño); Cerebras gpt-oss-120b con 1M TPD ≈ 11 juegos/día; Cerebras qwen-3.8-27b sin tope diario; OpenRouter gratis ≈ 6 juegos/día; Workers AI ≈ 2 juegos/día.

**Palancas de diseño derivadas:** pedir parches en lugar de reescrituras completas; limitar el juego a un HTML de tamaño acotado; usar plantillas y generar solo la spec (reduce la salida a ~2k tokens y hace viables todos los proveedores, incluso el local); cortar a 1–2 iteraciones en la demo.

### Mediciones que el equipo debe tomar en sus máquinas [NP]
1. Segundos de extremo a extremo por juego (mediana y p90) sobre N ≥ 10 ejecuciones consecutivas, por proveedor.
2. Tokens de entrada y salida por etapa (leer `usage` de cada respuesta) y número real de llamadas por juego.
3. Frecuencia de 429 y de 5xx en N ejecuciones seguidas; valor de `retry-after`; tiempo perdido en reintentos.
4. Cuotas reales de la cuenta: Gemini (AI Studio → rate limits), Groq (settings/limits), Cerebras; hora local de reinicio diario.
5. Latencia hasta el primer token y tokens/s efectivos desde la red del local (y con datos móviles).
6. Arranque de Chromium en frío y en caliente (`chromium.launch()`), tiempo por prueba de juego, RAM pico (suma de procesos) con 1 y con 2 instancias.
7. Tasa de aprobados: de N juegos generados, cuántos pasan la prueba automática a la primera, tras 1, 2 y 3 correcciones, y cuántos son jugables según una persona.
8. Tasa de JSON inválido o que no cumple el esquema por proveedor/modelo.
9. Si se evalúa modelo local: tokens/s (`ollama run --verbose` o `llama-bench -ngl 0`), RAM residente, y validez de 10 specs.
10. Túnel: latencia añadida, si el canal de progreso (SSE/WebSocket/polling) llega sin cortes durante 5 min, y comportamiento al reconectar.
11. Tiempo de publicación hasta que la URL del juego responde 200.
12. Consumo del portátil en batería con backend + Chromium durante 30 min (riesgo de estrangulamiento térmico).

### Gaps
- Velocidad de salida de los modelos Claude y de los modelos `:free` de OpenRouter: no consultada.
- Si TPM en Groq cuenta entrada + salida y si rechaza solicitudes individuales mayores al TPM: no verificado; probar con una llamada de >8k tokens.
- Ninguna de las cifras de tiempo total está medida; son cálculos a partir de velocidades declaradas por los proveedores, que suelen ser optimistas frente a la experiencia en free tier.
