# Pruebas de Tiza

[English](testing.md) · **Español** · [Inicio](es/README.md) · [Contrato técnico](CONTRATO.md)

Ejecuta los comandos desde la raíz del repositorio tras seguir el [inicio rápido](es/README.md#inicio-rápido). Usa una copia local sin claves de modelos ni configuración de Firebase. Los dos primeros comandos escriben archivos de prueba en carpetas que Git ignora. El tercero usa la red y envía pedidos a la demo pública.

```sh
node pruebas/todo.js
node pruebas/falsos.js
node pruebas/demo.js https://tiza-karatekah.vercel.app
```

| Prueba | Qué comprueba | Resultado del 12 de diciembre de 2026 |
| --- | --- | --- |
| [Ejemplos](../pruebas/todo.js) | Valida y simula cada juego, crea el HTML, juega en el navegador y comprueba el archivo sin red. | Los dos ejemplos devolvieron `pasa: true`. |
| [Casos de control](../pruebas/falsos.js) | Usa una mecánica de prueba y provoca errores de validación, controles, dibujo, red y entrega. | 43/43 controles pasaron, incluidos los que debían detectar errores. |
| [Demo](../pruebas/demo.js) | Comprueba el rechazo de un tema fuera de alcance, envía dos pedidos válidos y compara los bytes del juego y la descarga. | Gravedad 99/99 y frijol 115/115. Ambos sin llamadas a modelos. |

Los comandos devuelven código de salida 0 si pasan. Para revisar solo la validación y la simulación de los casos de control, usa `node pruebas/falsos.js --sin-navegador`. Esa ejecución parcial no comprueba el HTML.

## Reproducir la reparación

En una terminal nueva, deja vacías `GEMINI_API_KEY`, `CEREBRAS_API_KEY`, `OPENROUTER_API_KEY` y `FIREBASE_PROJECT` tanto en el entorno como en `.env`. No necesitas arrancar el servidor. Usa uno de estos bloques.

**PowerShell**

```powershell
$env:SIMULADO_FALLO = '1'
try {
    node src/agentes/bucle.js "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria"
} finally {
    Remove-Item Env:SIMULADO_FALLO -ErrorAction SilentlyContinue
}
```

**Bash**

```bash
SIMULADO_FALLO=1 node src/agentes/bucle.js "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria"
```

1. Confirma que la consola indica **modo simulado (sin modelo)**. El proveedor cambia una regla del primer intento para provocar un fallo bloqueante. Con el ejemplo actual, marca el agua como incorrecta en la germinación.
2. Examina `informe-1.json`. La opción del agua entra en contradicción con la hoja de referencia. Validación y simulación pueden reportar el mismo fallo en etapas diferentes.
3. Compara `spec-1.json` y `spec-2.json` con `patch-2.json`. El cambio debe corregir la opción sin reemplazar todo el juego. `escenario-2.json` documenta la reproducción de las entradas antiguas en la versión candidata.
4. Comprueba en `resultado.json` que la versión 2 se entregó sin respaldo ni llamadas al modelo.

El caso automatizado está en [workflow.test.js](../pruebas/integration/workflow.test.js). Verifica también que un enlace fallido deje intacta la descarga y que reanudar conserve la publicación ya confirmada. Los recuentos históricos de la tabla anterior pertenecen a la demo de diciembre de 2026. Para comparar informes actuales, usa la pareja `etapa` e `id`.

## Diagnóstico

- **No se abre el navegador.** Comprueba que Chrome esté instalado o que Windows disponga de Edge. Para aislar un ejemplo usa `node pruebas/todo.js specs/ejemplo-frijol.json`. Revisa `salidas/pruebas/ejemplo-frijol/capturas/`.
- **Solo hay un intento.** Verifica que `SIMULADO_FALLO=1` esté activo en el proceso y que no haya claves. Consulta la decisión en `registro.jsonl` y los campos de `resultado.json`.
- **El QR local no funciona en un teléfono.** Comprueba `BASE_URL` y la conectividad al servidor. Desde la consola local se verifica el archivo. Los pedidos del servidor también comprueban la URL cuando está disponible.
- **El juego figura como listo con avisos.** Revisa `nota`, `informe.no_ejecutadas`, `revisado_por_modelo` y `entrega_verificada` antes de usarlo en clase.

## Pruebas automáticas con Node 24

Ejecuta `npm ci` y `npm test`. Las pruebas unitarias usan `npm run test:unit`. Las de integración usan `npm run test:integration` y requieren Chrome o Edge local. Con Chromium de Playwright usa `npx playwright install chromium` y establece `PLAYWRIGHT_BUNDLED=1`. La comprobación de una demo desplegada se ejecuta aparte con `npm run test:external -- https://tu-demo.example`, usando el origen del despliegue que se quiera comprobar.

## Replay v1 (0.2.0)

`npm run test:replay` repite cada referencia cien veces en Node y en Chromium sin bot durante el replay. `node --test pruebas/integration/replay.test.js` contrasta los mismos pasos con la mecánica incluida en el HTML. Una modificación, eliminación o desplazamiento de entrada debe indicar el primer tick afectado.

## Plugins y controles (0.3.0)

`pruebas/unit/plugins.test.js` comprueba tamaños, aislamiento del plugin y registro de una mecánica de prueba. La integración de replay captura también una tecla física en el navegador.

## Ejecución y parches (0.4.0)

`node --test pruebas/unit/patch.test.js pruebas/integration/workflow.test.js` cubre bases incorrectas, restricciones de rutas, cancelación, fallo intencional, reproducción de la partida anterior, publicación fallida y reanudación. Las versiones y evidencias se guardan en el directorio de salida del pedido.

## Plantillas y caché (0.5.0)

`npm run build` prepara plantillas de la demo, con y sin grado. La integración de plantillas usa un tema sintético de números pares sin servicios externos. `npm run benchmark`, `benchmark:simulation`, `benchmark:bundle` y `benchmark:browser` miden series locales por juego. Cambia `TIZA_SAMPLES` para aumentar el número de pares. Los tiempos en caliente requieren caché válida y excluyen la disponibilidad de URLs.

`npm run benchmark:cold -- --check` compara cada ejemplo con la etiqueta `v0.1.1` en un clon que contenga esa etiqueta. Instala Chromium de Playwright antes de ejecutarlo. Alterna el orden de la base y la candidata con procesos nuevos, los mismos ejemplos y dependencias, sin caché de resultados ni plantillas. Comprueba controles, capturas, victoria, reintento, consola, red y apertura offline. La candidata también exige paridad del replay. Guarda las muestras en `.tiza/bench-cold.json`. Con `--check` exige al menos un 50 % de reducción de la mediana para cada ejemplo. Para medir en un equipo compartido conviene repetir con más muestras y sin otras cargas.

## Pruebas por propiedades (0.6.0)

`npm run test:property` genera 100 casos por plugin de referencia y `npm run test:nightly` genera 1.000. `TIZA_SEED`, `TIZA_TEMA` y `TIZA_PATH` permiten repetir una reducción. Los casos fallidos se guardan en `salidas/corpus/`. Ejecuta `npm run reproducir -- caso.json` para el caso reducido o `npm run reproducir -- spec.json replay.json` para una traza. Incorpora el caso confirmado y revisado en `pruebas/corpus/` para ejecutarlo con la suite unitaria. Los generadores reducen parámetros y entradas, manteniendo el esquema de cada plantilla.

## Backend persistente (0.7.0)

`node --test pruebas/unit/backend.test.js pruebas/integration/servidor.test.js` abre un directorio temporal, restaura un trabajo, ejecuta diez pedidos HTTP, cancela y reintenta, y comprueba métricas, versiones y replay. Los límites por defecto son dos trabajadores de simulación, dos pedidos activos y un navegador. Se ajustan con `TIZA_WORKERS`, `TIZA_AGENTES` y `TIZA_BROWSER`.

## Comprobaciones de la candidata

- `node --test pruebas/unit/fuzz-repair.test.js` fuerza un contraejemplo, comprueba su reducción y valida el parche local. El control negativo conserva el fallo del verificador sin llamar al diseñador.
- `node --test pruebas/integration/provider.test.js` prueba el adaptador de Cerebras con respuestas HTTP simuladas, evidencia de replay y contabilidad de tokens. La prueba intercepta la red y usa una clave ficticia.
- `node --test pruebas/integration/restart.test.js pruebas/unit/publication-recovery.test.js` detiene el proceso durante la verificación, reabre la misma base de datos y cuenta las publicaciones. También detecta archivos locales perdidos o modificados.
- `node --test pruebas/unit/release.test.js` prueba que las versiones deban coincidir antes de distribuir. Desde un árbol limpio, `npm run release` crea el ZIP y su SHA-256. La prueba externa de la demo se ejecuta por separado con `npm run test:external -- https://tiza-karatekah.vercel.app`.
