# Guía de ingeniería de Tiza Engine 1.0.0-rc.1

## Ejecutar sin cuentas de IA

Esta versión usa Node 24 y npm. Las pruebas de navegador usan Chrome, Edge en Windows o Chromium de Playwright.

```sh
npm ci
npx playwright install chromium
npm run build
npm run crear:spec -- specs/ejemplo-frijol.json
```

Con Chromium instalado por Playwright define `PLAYWRIGHT_BUNDLED=1` en el entorno de esos procesos. En PowerShell se usa `$env:PLAYWRIGHT_BUNDLED='1'`. El comando `crear:spec` trabaja sobre los datos que le pasas, sin cargar `.env`, invocar al diseñador remoto ni publicar en Firebase. Un resultado válido deja el HTML y las evidencias en `salidas/<id>/`.

La demo de Vercel usa el catálogo explícito de [plantillas autorizadas](../src/demo/catalogo.js). Su ruta POST rechaza un entorno configurado con proveedores reales. Los prompts, las sesiones de herramientas de desarrollo y las claves privadas no forman parte de los HTML. La verificación de entrega comprueba los bytes remotos cada vez que se usa una URL.

## Extender el motor

1. Para otro tema con las mismas reglas elige un esquema en [plugins](../src/motor/plugins/). Prepara una configuración con textos, fuentes y recursos pertinentes. [La prueba de números pares](../pruebas/fixtures/secuencia.js) ilustra un tercer tema con datos sintéticos. Para hacerlo seleccionable en el modo simulado local usa `specs/ejemplo-<tema>.json` y `datos/hoja-<tema>.json`. El identificador se toma del archivo y de la mecánica declarada.
2. Para reglas nuevas incorpora una carpeta de código revisado en `src/motor/plugins/<id>/`. Usa la interfaz de [GamePlugin](../src/motor/core/types.d.ts). El manifiesto declara `id`, versión semántica, compatibilidad `1.x`, dependencias y capacidades. El empaquetador acepta un único archivo `index.js` o varios módulos CommonJS locales. Los nombres admitidos, en orden, son `shared`, `schema`, `validator`, `simulation`, `bot`, `renderer` e `index`. La única dependencia física admitida actualmente es Planck.
3. El estado de simulación debe poder serializarse como JSON y los pasos usan 1/60 s. Define un bot, acciones físicas y comprobaciones independientes. Mantén la simulación libre de DOM y de reloj real. Añade una configuración de referencia y generadores específicos en `pruebas/properties.js`. Verifica el navegador, el replay y los límites de tamaño antes de incorporar un ejemplo a la demo pública.

Una petición en lenguaje natural sólo puede elegir reglas instaladas. Sin un proveedor, el modo de texto local selecciona ejemplos por palabras clave. El motor no convierte instrucciones arbitrarias en código ejecutable.

## Decisiones de arquitectura

| Decisión | Motivo y alcance |
| --- | --- |
| CommonJS y tipos progresivos | El validador de contratos se comprueba con TypeScript y los plugins conservan la interfaz de JavaScript. |
| Replay de entradas antes del paso | Los estados se comparan sin volver a pedir acciones al bot. Si difiere un checkpoint de Chromium, se repite en detalle el intervalo afectado. |
| Parches de datos | Sólo se admite `replace` sobre escalares existentes y autorizados. Se preservan las victorias previamente aprobadas. Una victoria con respuestas incorrectas no acredita la validez del escenario. |
| Caché de éxitos | La clave incluye código, datos, lockfile, entorno y entradas de etapa. Las pruebas de navegador añaden la huella del ejecutable. La caducidad es por contenido. |
| SQLite WAL con un coordinador local | El registro se mantiene en disco y los archivos grandes se referencian por digest. Vercel se mantiene sin estado. Para varios servidores haría falta coordinación distribuida. |
| Observabilidad local | Cada generación y etapa produce un span de OpenTelemetry. `TIZA_OTEL_CONSOLE=1` habilita la exportación de trazas de diagnóstico a consola. El despliegue normal no necesita un colector externo. |

## Operar y recuperar

El servidor conserva la base, la caché y los objetos en `.tiza/`. Con las rutas predeterminadas también requiere `salidas/` y `public/juegos/`. Se puede usar `TIZA_DATA_DIR` para agrupar todo en un volumen persistente. El servidor está pensado para un entorno de confianza. Los pedidos, las configuraciones y las capturas son datos de trabajo privados. El registro estructurado de tiempos se limita a datos técnicos en `metricas.jsonl`. El archivo `registro.jsonl` contiene marcas de tiempo y decisiones. La base SQLite conserva los eventos completos de la interfaz.

Usa una clave de idempotencia por operación. El servidor responde con el identificador existente al recibir de nuevo el mismo pedido y la misma clave. Al reiniciar recupera los pendientes y reutiliza las etapas confirmadas compatibles. Una publicación externa interrumpida entre la confirmación del proveedor y la escritura local puede requerir reconciliación. Comprueba primero la URL en ese caso. El adaptador local escribe en la misma ruta por identificador.

Consulta [el contrato](CONTRATO.md) para los endpoints y [las pruebas](PRUEBAS.md) para reproducir defectos. Los percentiles por pedido resumen duraciones de etapas. El RSS corresponde al proceso Node. Las métricas de una etapa recuperada identifican su origen para distinguir las llamadas originales de las reutilizadas.

## Compatibilidad y versiones

La versión candidata del paquete Tiza es `1.0.0-rc.1`. Los commits incrementales siguen Conventional Commits en inglés y describen el cambio. La versión del paquete se consulta en la etiqueta de Git y en el [historial de versiones](../CHANGELOG.md). El empaquetado de una etiqueta exige que coincidan el nombre `v<versión>`, `package.json` y las dos versiones raíz de `package-lock.json`. OpenTelemetry usa la versión del paquete. El runtime de simulación es 1.1.0 y los dos plugins de referencia son 1.0.0. El formato de traza es 1 y el esquema de SQLite es 1. Se conservan los ejemplos originales y sus hashes de estado final en [las pruebas de replay](../pruebas/unit/replay.test.js). Una traza sólo se ejecuta si coinciden formato, runtime, plugin, semilla, configuración y frecuencia. El lector rechaza inconsistencias en los hashes de estados. No modifica trazas antiguas en silencio.

Los cambios incompatibles requieren una migración explícita y pruebas contra el corpus. La primera apertura local importa resultados anteriores de `salidas/` y conserva el estado de SQLite en reinicios posteriores. Una base de versión superior se rechaza para evitar que una instalación antigua la modifique.

El [registro de mediciones](PROGRESO.md) detalla los tiempos de verificación y los puntos de revisión por versión.

## Distribución y rollback

1. Conserva el commit de origen y detén el servidor antes de copiar la base SQLite, sus archivos WAL si existen, los objetos, las salidas y las publicaciones. Haz el respaldo fuera del árbol de trabajo.
2. Ejecuta `npm ci`, `npm run build`, `npm test`, `npm run test:replay` y `npm run test:nightly`. Comprueba las mediciones con `npm run benchmark`.
3. Desde un árbol limpio, `npm run release` genera un ZIP de los archivos versionados en Git y un SHA-256 en `.tiza/release/`. Para conservar los bytes del commit en Windows y Linux, se desactiva la conversión de saltos de línea durante el empaquetado y se usa ZIP sin compresión. La prueba de distribución compara los resultados con ambas configuraciones de `core.autocrlf`. Los secretos, el caché y las salidas locales quedan fuera. La acción manual de GitHub o una etiqueta de versión genera un candidato tras superar las pruebas.
4. Para volver atrás, detén el servidor y abre el commit anterior en un directorio independiente con `git worktree add --detach ../tiza-anterior <commit>`. Usa allí `npm ci` y restaura una copia compatible del respaldo. Comprueba el replay y las rutas locales antes de redirigir tráfico. Conserva la copia fallida para diagnóstico. Las publicaciones externas tienen su propio historial y requieren un rollback independiente.
