# Tiza Engine 1.0.0-rc.1 · Registro de implementación

El trabajo parte de `584c048`. Cada punto de revisión tiene su propia versión en `package.json` y conserva los ejemplos de partida. Las etiquetas de Git identifican las primeras siete fases. En la fase 7, `ae1f7e2` inicia la preparación de la candidata. La etiqueta `v1.0.0-rc.1` incluye también las correcciones posteriores. Consulta el [historial de versiones](../CHANGELOG.md).

| Versión | Commit | Comportamiento verificado |
| --- | --- | --- |
| 0.1.1 | `9f15c40` | Rechazo de informes contradictorios y de una URL que entrega otro HTML. |
| 0.2.0 | `b855139` | Replay de 19 entradas de Frijol y 11 de Gravedad, con detección de entradas borradas, alteradas y desplazadas. |
| 0.3.0 | `faa2da7` | Plugins separados, captura física y empaquetado selectivo con los hashes de referencia. |
| 0.4.0 | `fea4246` | Reparación de una respuesta incorrecta con un parche, repetición de las entradas y recuperación de publicación. |
| 0.5.0 | `4ecf571` | Catálogo público aislado, prueba local de números pares sin claves, plantillas y benchmarks. |
| 0.6.0 | `c27c452` | Generación, reducción de entradas y reproducción con semilla. |
| 0.7.0 | `dcf0b5a` | Diez solicitudes concurrentes, recuperación, cancelación, reintento e idempotencia. |
| 1.0.0-rc.1 | [etiqueta de la candidata](https://github.com/karatekah/tiza/tree/v1.0.0-rc.1) | CI, compatibilidad de trazas, igualdad de los HTML entre copias y distribución desde Git. |

La revisión final endureció los contratos de verificadores y publicaciones en `985e66b`, probó un plugin con un único módulo en `0a06775` y limitó los datos registrados y el cómputo de tokens en `9498f9b`. La prueba de `2aad051` detecta el primer cambio en el paso 71 y comprueba el bloqueo sin navegador.

## Auditoría de las ocho fases

Las fases 0 a 2 cuentan con pruebas de contratos, paridad y plugins. Las fases 3 a 6 se ejercitan con proveedores simulados, tiempos en frío, reparación de casos reducidos y recuperación del servidor. La fase 7 queda como candidata. Para evaluar una versión estable faltan una ejecución privada con modelo real y la comprobación de despliegue y recuperación en Firebase. Las pruebas públicas funcionan sin credenciales de IA.

## Tamaño y caché

Entorno local de referencia con Windows x64, Node 24.22.1, Playwright y Chromium Headless Shell 160.0.8195.19. Se ejecutó `npm run build` y luego `npm run benchmark` con `PLAYWRIGHT_BUNDLED=1`. Son tres pares de observaciones por tema. Cada par usa una caché de resultados inicialmente vacía y una segunda ejecución compatible. Las plantillas compiladas están disponibles en ambas. El percentil 95 con tres muestras equivale al máximo y sirve como orientación.

| Tema | HTML inicial, bytes | HTML actual, bytes | Objetivo, bytes | Reducción del tamaño |
| --- | ---: | ---: | ---: | ---: |
| Frijol | 451.907 | 104.352 | < 150.000 | 76,9 % |
| Gravedad | 441.759 | 376.097 | < 400.000 | 14,9 % |

| Tema | Caché | Mediana, ms | p95, ms | RSS máximo de Node, MB | Aciertos en etapas reutilizables |
| --- | --- | ---: | ---: | ---: | ---: |
| Frijol | Vacía | 7.289,71 | 9.422,45 | 183,0 | 0 % |
| Frijol | Caliente | 118,86 | 128,78 | 189,9 | 100 % |
| Gravedad | Vacía | 16.787,21 | 20.018,99 | 257,0 | 0 % |
| Gravedad | Caliente | 92,26 | 102,65 | 264,8 | 100 % |

La mediana local se redujo un 98,4 % y un 99,5 % respectivamente al reutilizar validación, simulación, navegador y apertura offline. La prueba incluye el empaquetado en cada solicitud y excluye modelo, publicación y disponibilidad de la URL pública. Una verificación en frío conserva controles reales de entrada, píxeles y consola. El RSS excluye los procesos de Chromium.

## Comparación en frío

Se ejecutó `npm run benchmark:cold -- --check` con tres pares por juego en Windows, Node 24.22.1 y Playwright 1.66.0. Se alternó el orden de ejecución. Tanto la base `v0.1.1` como la candidata arrancaron cada muestra con procesos y navegadores nuevos, sin resultados guardados ni plantillas precompiladas. La medición incluye validación, simulación, empaquetado, tres capturas, interacción real y apertura offline. La candidata reutiliza Chromium dentro de la muestra y sólo agrupa cuadros de espera cuando el replay coincide.

| Juego | Mediana base | Mediana candidata | p95 base | p95 candidata | Reducción de la mediana |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frijol | 13.344 ms | 6.622 ms | 15.052 ms | 8.849 ms | 50,4 % |
| Gravedad | 33.910 ms | 6.703 ms | 38.737 ms | 9.179 ms | 80,2 % |

Ambos ejemplos alcanzaron el objetivo del 50 % en esta serie. Con tres muestras el p95 es el máximo. El margen de Frijol es pequeño y la carga del equipo puede cambiar el resultado. Se excluyen el modelo y la publicación. Las mediciones históricas con Edge se excluyeron de la comparación.

## Qué cubren las pruebas

- En Node y Chromium se repitió cien veces cada mecánica con las entradas grabadas y los hashes de referencia.
- La campaña local de 1.000 escenarios por plugin usa la semilla `20261218`. La suite de cada cambio usa 100 por plugin. El corpus automatizado incluye configuraciones sintéticas con límites de parámetros.
- Las pruebas HTTP ejercitan un proceso coordinador y almacenamiento temporal. Los dos workers se prueban también con diez tareas directas de simulación. Los navegadores aíslan cada prueba mediante un contexto.
- La interrupción se prueba deteniendo un proceso real durante la visita a la URL local. Al reiniciar con la misma base, el pedido conserva su identidad y se observa una ejecución de publicación y una recuperación desde checkpoint. La URL se verifica de nuevo.
- El adaptador HTTP usa datos simulados en las pruebas. La campaña de propiedades comprueba que el diseñador local propone una corrección verificable sin enviar peticiones externas. Un fallo del verificador permanece clasificado como defecto del motor.
- La evidencia del servicio de integración está en [GitHub Actions](https://github.com/karatekah/tiza/actions/workflows/engine.yml). La demo pública se comprueba por separado.

Consulta la [guía de ingeniería](ENGINE.md), el [contrato de interfaces](CONTRATO.md) y los [comandos de comprobación](PRUEBAS.md).
