# Testing Tiza

**English** · [Español](PRUEBAS.md) · [Home](../README.md) · [Technical contract](technical-contract.md)

Follow the [quick start](../README.md#quick-start), then run the commands from the repository root. Use a local checkout without model keys or Firebase settings. The first two commands write test files to directories ignored by Git. The third needs a network connection and sends requests to the public demo.

```sh
node pruebas/todo.js
node pruebas/falsos.js
node pruebas/demo.js https://tiza-karatekah.vercel.app
```

| Test | Coverage | Result on December 12, 2026 |
| --- | --- | --- |
| [Examples](../pruebas/todo.js) | Validate and simulate each game, package the HTML, play in a browser and check the offline file. | Both examples returned `pasa: true`. |
| [Control cases](../pruebas/falsos.js) | Exercise a test mechanic with intentional validation, input, rendering, network and delivery faults. | 43/43 checks passed, including detection of expected failures. |
| [Demo](../pruebas/demo.js) | Check that an unsupported topic is rejected, send two valid requests and compare the game and download byte for byte. | Gravity 99/99 and bean life cycle 115/115. Both made zero model calls. |

A passing command exits with code 0. For validation and simulation alone, use `node pruebas/falsos.js --sin-navegador`. This partial run skips the HTML checks.

## Reproduce the repair

In a fresh terminal, leave `GEMINI_API_KEY`, `CEREBRAS_API_KEY`, `OPENROUTER_API_KEY` and `FIREBASE_PROJECT` unset in both the environment and `.env`. The server can stay stopped. Choose one block below. Keep the request in Spanish so the keyword matcher selects the bean example.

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

1. Look for **modo simulado (sin modelo)** in the console. The simulated provider changes a rule to trigger a blocking failure on the first attempt. In the current example, it marks water as incorrect during germination.
2. Open `informe-1.json` in the `salidas/<id>/` directory printed by the command. Two of 89 checks fail. One detects missing water and the other detects a contradiction with the [reference data](../datos/hoja-frijol.json). The pipeline stops before packaging this version.
3. Compare `spec-1.json` with `spec-2.json`. The simulated provider restores the example. In `informe-2.json` the same 89 checks pass and 14 browser checks run, bringing the total to 103.
4. Inspect `resultado.json`. Version 2 was delivered with `respaldo: false`, `llamadas_a_modelo: 0` and `entrega_verificada: true`. See `registro.jsonl` for the decision log.

To compare checks by ID, save this block as `compare.cjs` in a temporary directory. From the repository root, run `node path/to/compare.cjs salidas/ID` with the actual paths. Expect `common: 89`, `failures: [2, 0]` and `extra: 14`.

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

## Interpreting the counts

The drop from **2 failures to 0** covers the same local rules and simulations. The test measures detection and correction of an injected fault. In this mode the repair restores the original template.

The public bean run included **115 checks** — 89 for validation and simulation, 14 in the browser, 6 for the file and 6 for the URL. The bot made 13 correct care choices and placed all 6 stages in order with no mistakes. The `no_gana_sin_jugar` check confirmed that the idle game remained in progress. These totals describe the tested examples and can change as checks are added.

## Troubleshooting

- **The browser fails to launch.** Check that Chrome is installed or that Edge is available on Windows. Isolate one example with `node pruebas/todo.js specs/ejemplo-frijol.json` and inspect `salidas/pruebas/ejemplo-frijol/capturas/`.
- **Only one attempt appears.** Confirm that the process sees `SIMULADO_FALLO=1` and no model keys. Check the designer's note in `registro.jsonl`.
- **A local QR code fails on a phone.** Check `BASE_URL` and whether the phone can reach the server. The standalone local CLI checks the file. Requests handled by the server also check the URL when available.
- **A ready game shows warnings.** Read `nota`, `informe.no_ejecutadas`, `revisado_por_modelo` and `entrega_verificada` before using it in class.
