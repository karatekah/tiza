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
2. En la carpeta `salidas/<id>/` que imprime el comando, abre `informe-1.json`. Dos comprobaciones fallan entre 89. Una detecta que falta agua y la otra detecta la contradicción con la [hoja de referencia](../datos/hoja-frijol.json). El proceso se detiene antes de empaquetar esa versión.
3. Compara `spec-1.json` y `spec-2.json`. El proveedor simulado restaura el ejemplo. En `informe-2.json` pasan las mismas 89 comprobaciones y se añaden 14 del navegador. El segundo informe contiene 103 en total.
4. Revisa `resultado.json`. La versión entregada es la 2, con `respaldo: false`, `llamadas_a_modelo: 0` y `entrega_verificada: true`. El registro de decisiones está en `registro.jsonl`.

Para verificar la comparación por identificador, guarda este bloque como `comparar.cjs` en una carpeta temporal. Ejecuta `node ruta/al/comparar.cjs salidas/ID` desde la raíz, sustituyendo ambas rutas por las reales. El resultado esperado es `common: 89`, `failures: [2, 0]` y `extra: 14`.

```js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const dir = process.argv[2]
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const first = read('informe-1.json').pruebas
const second = read('informe-2.json').pruebas
const result = read('resultado.json')
const before = new Map(first.map(p => [p.id, p]))
const after = new Map(second.map(p => [p.id, p]))
assert.equal(before.size, first.length)
assert.equal(after.size, second.length)
assert.equal(before.size, 89)
const failed = first.filter(p => !p.pasa).map(p => p.id).sort()
assert.deepEqual(failed, [
  'frijol_condiciones_coherentes_con_hoja',
  'frijol_germinacion_agua_aire_temperatura'
])
for (const id of before.keys()) assert.equal(after.get(id)?.pasa, true, id)
assert.equal(result.simulado, true)
assert.equal(result.llamadas_a_modelo, 0)
assert.equal(result.version_entregada, 2)
assert.equal(result.respaldo, false)
assert.equal(result.entrega_verificada, true)
console.log({ common: before.size, failures: [failed.length, 0], extra: after.size - before.size })
```

## Interpretar las cifras

Los **2 fallos que bajan a 0** corresponden a las mismas reglas y simulaciones locales. La prueba mide la detección y corrección de un defecto provocado. En este modo la corrección recupera la plantilla original.

En la ejecución pública del frijol, las **115 comprobaciones** incluyen 89 de validación y simulación, 14 del navegador, 6 del archivo y 6 del enlace. El bot acertó 13 elecciones de cuidado y 6 posiciones del ciclo, sin errores. La prueba `no_gana_sin_jugar` confirmó que la partida sin entradas seguía en curso. Los recuentos corresponden a estas versiones de los ejemplos y pueden cambiar al añadir pruebas.

## Diagnóstico

- **No se abre el navegador.** Comprueba que Chrome esté instalado o que Windows disponga de Edge. Para aislar un ejemplo usa `node pruebas/todo.js specs/ejemplo-frijol.json`. Revisa `salidas/pruebas/ejemplo-frijol/capturas/`.
- **Solo hay un intento.** Verifica que `SIMULADO_FALLO=1` esté activo en el proceso y que no haya claves. Busca la nota del diseñador en `registro.jsonl`.
- **El QR local no funciona en un teléfono.** Comprueba `BASE_URL` y la conectividad al servidor. Desde la consola local se verifica el archivo. Los pedidos del servidor también comprueban la URL cuando está disponible.
- **El juego figura como listo con avisos.** Revisa `nota`, `informe.no_ejecutadas`, `revisado_por_modelo` y `entrega_verificada` antes de usarlo en clase.

## Pruebas automáticas con Node 24

Ejecuta `npm ci` y `npm test`. Las pruebas unitarias usan `npm run test:unit`. Las de integración usan `npm run test:integration` y requieren Chrome o Edge local. Con Chromium de Playwright usa `npx playwright install chromium` y establece `PLAYWRIGHT_BUNDLED=1`. La comprobación de una demo desplegada se ejecuta aparte con `npm run test:external`.

## Replay v1 (0.2.0)

`npm run test:replay` repite cada referencia cien veces sin bot durante el replay. `node --test pruebas/integration/replay.test.js` contrasta los mismos pasos con la mecánica incluida en el HTML. Una modificación, eliminación o desplazamiento de entrada debe indicar el primer tick afectado.

## Plugins y controles (0.3.0)

`pruebas/unit/plugins.test.js` comprueba tamaños, aislamiento del plugin y registro de una mecánica de prueba. La integración de replay captura también una tecla física en el navegador.

## Ejecución y parches (0.4.0)

`node --test pruebas/unit/patch.test.js pruebas/integration/workflow.test.js` cubre bases incorrectas, restricciones de rutas, cancelación, fallo intencional, reproducción de la partida anterior, publicación fallida y reanudación. Las versiones y evidencias se guardan en el directorio de salida del pedido.

## Plantillas y caché (0.5.0)

`npm run build` prepara plantillas de la demo, con y sin grado. La integración de plantillas usa un tema sintético de números pares sin servicios externos. `npm run benchmark`, `benchmark:simulation`, `benchmark:bundle` y `benchmark:browser` miden series locales por juego. Cambia `TIZA_SAMPLES` para aumentar el número de pares. Los tiempos en caliente requieren caché válida y excluyen la disponibilidad de URLs.

## Pruebas por propiedades (0.6.0)

`npm run test:property` genera 100 casos por plugin de referencia y `npm run test:nightly` genera 1.000. `TIZA_SEED`, `TIZA_TEMA` y `TIZA_PATH` permiten repetir una reducción. Los casos fallidos se guardan en `salidas/corpus/`. Ejecuta `npm run reproducir -- caso.json` para el caso reducido o `npm run reproducir -- spec.json replay.json` para una traza. Incorpora el caso confirmado y revisado en `pruebas/corpus/` para ejecutarlo con la suite unitaria. Los generadores reducen parámetros y entradas, manteniendo el esquema de cada plantilla.

## Backend persistente (0.7.0)

`node --test pruebas/unit/backend.test.js pruebas/integration/servidor.test.js` abre un directorio temporal, restaura un trabajo, ejecuta diez pedidos HTTP, cancela y reintenta, y comprueba métricas, versiones y replay. Los límites por defecto son dos trabajadores de simulación, dos pedidos activos y un navegador. Se ajustan con `TIZA_WORKERS`, `TIZA_AGENTES` y `TIZA_BROWSER`.
