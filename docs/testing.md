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
2. Read `informe-1.json`. Validation and simulation may report the same failure in separate stages. Compare checks by stage and ID.
3. Compare the first two configurations, `patch-2.json` and `escenario-2.json` to confirm that the patch changed the intended field and replayed the previous inputs.
4. Check that version 2 passed without fallback or model calls. See [workflow.test.js](../pruebas/integration/workflow.test.js).

Run `npm test` for lint, type checks, unit, property, browser and offline tests. Use `npm run test:replay` for 100 repeats per mechanic across Node and Chromium. The [engineering guide](ENGINE.md) covers recovery and release.

## Troubleshooting

- **The browser fails to launch.** Check that Chrome is installed or that Edge is available on Windows. Isolate one example with `node pruebas/todo.js specs/ejemplo-frijol.json` and inspect `salidas/pruebas/ejemplo-frijol/capturas/`.
- **Only one attempt appears.** Confirm that the process sees `SIMULADO_FALLO=1` and no model keys. Check the designer's note in `registro.jsonl`.
- **A local QR code fails on a phone.** Check `BASE_URL` and whether the phone can reach the server. The standalone local CLI checks the file. Requests handled by the server also check the URL when available.
- **A ready game shows warnings.** Read `nota`, `informe.no_ejecutadas`, `revisado_por_modelo` and `entrega_verificada` before using it in class.
