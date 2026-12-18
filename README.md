<div align="center">

<img src="docs/assets/tiza-mark.svg" width="96" height="96" alt="Tiza chalk icon" />

# Tiza

**English** · [Español](docs/es/README.md)

**A science game you can take to class offline.**

Pick a topic, try the game and share a link, a QR code or a single HTML file.

[![Node.js 24](https://img.shields.io/badge/Node.js-24-256b56?style=flat-square)](#quick-start) [![Vercel](https://img.shields.io/badge/demo-Vercel-211a15?style=flat-square)](https://tiza-karatekah.vercel.app) [![HTML](https://img.shields.io/badge/HTML-offline-c2410c?style=flat-square)](#in-the-classroom)

[Try Tiza](https://tiza-karatekah.vercel.app) · [Quick start](#quick-start) · [Tests](docs/testing.md) · [Documentation](#documentation) · [Report a bug](https://github.com/karatekah/tiza/issues)

</div>

---

## In the classroom

What does a bean seed need to sprout? Which lands first on the Moon, a hammer or a feather? Tiza gives primary school students a way to test their predictions. The interface and both games are in Spanish.

| [Play the bean life cycle](https://tiza-karatekah.vercel.app/juegos/frijol) | [Play the gravity challenge](https://tiza-karatekah.vercel.app/juegos/gravedad) |
| --- | --- |
| ![A seed sprouts after the player selects water, air and a suitable temperature.](docs/assets/frijol.png) | ![A hammer and feather fall from the same height on the Moon.](docs/assets/gravedad.png) |
| Care for a plant through six stages and put the stages in order. | Predict how objects fall, then time a drop into a moving cart on Earth and the Moon. |

1. Open the [public demo](https://tiza-karatekah.vercel.app) and select **Ciclo de vida del frijol** or **La gravedad, 4.º**.
2. Select **Crear juego**. A bot plays in Chromium and checks the result. Open **Jugar** to try it yourself.
3. Share the game link or QR code while online. For a classroom without internet, select **Descargar** beforehand. Open the downloaded HTML file in a desktop browser and press **Jugar**.

The public demo uses **two templates and no model calls**. It can adapt the displayed grade. It does not write new lessons or perform a model review. The browser tests run on each accepted request.

## Quick start

Use **Node.js 24**, npm and Google Chrome. On Windows, Tiza can use Microsoft Edge when Chrome is missing. From a clean checkout, run the following commands with no model or Firebase credentials set.

```sh
git clone https://github.com/karatekah/tiza.git
cd tiza
npm ci
npm run servidor
```

Open [localhost:3000](http://localhost:3000). No build or `.env` file is required for the examples. For a local QR code to work on another device, set `BASE_URL` to a server address that device can reach. A link to `localhost` points to the device opening it.

To run one request from the repository root, use a second terminal.

```sh
node src/agentes/bucle.js "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria"
```

The command prints the run directory under `salidas/`. Open the HTML file directly or keep the server running to use the local link.

## Other topics

Bean and Gravity are public examples. Run `npm run crear:spec -- my-game.json` to verify a local configuration without API keys. Each configuration uses the schema of an installed plugin. New mechanics supply their own rules, renderer, bot and checks. See the [engineering guide](docs/ENGINE.md).

## How Tiza works

The planner selects a learning goal and a game mechanic. The designer supplies JSON rules to a fixed JavaScript engine. The bot tries to win and a separate run checks that waiting alone cannot win. With a model configured, an evaluator can review the content.

```mermaid
flowchart TD
    A[Teacher request] --> B[Lesson plan and game rules]
    B --> C{Do validation and simulation pass?}
    C -->|Yes| D[Bundle HTML and play in the browser]
    D --> E[Review content if a model is available]
    E --> F{Ready to deliver?}
    C -->|No| G[Try up to three repairs or test a fallback example]
    F -->|No| G
    G -->|New version| C
    G -->|No valid version| H[Report the error]
    F -->|Yes| I[Publish and check the file and link]
```

| Mode | Lesson content | Delivery |
| --- | --- | --- |
| Public demo | Two templates, grade from the request | Vercel rebuilds the game from the topic and grade. |
| Local without keys | Keywords select an example. A simulated repair restores its rules. | Local server and offline file by default. |
| Local with model keys | The planner, designer and evaluator can call configured providers. The registry supplies the available mechanics. | Same local flow, with optional Firebase Hosting. |

For optional configuration, copy [`.env.example`](.env.example) to `.env` if the file does not already exist. The local process tries configured providers in order — Gemini, Cerebras, then OpenRouter. Keep credentials out of the public demo. Only the downloaded game runs offline. The public service needs a connection to prepare and share it.

## Verification

Results from the December 12, 2026 run of [the public demo test](pruebas/demo.js) and a separate local repair test follow.

| Run | Observed result |
| --- | --- |
| Bean life cycle on Vercel | **115/115** checks passed. The bot scored 19 correct answers with zero mistakes. Waiting alone did not win. |
| Gravity on Vercel | **99/99** checks passed. |
| Local repair without a model | Marking water as incorrect blocked delivery. Restoring the example reduced failures from **2 to 0** across the same **89 checks**. |

```sh
node pruebas/todo.js
node pruebas/falsos.js
node pruebas/demo.js https://tiza-karatekah.vercel.app
```

The first two commands run locally. The last sends requests to Vercel. See [how to reproduce the repair](docs/testing.md#reproduce-the-repair) for the comparison method. These tests cover game behavior and delivery. Learning outcomes, live model calls, Firebase deployment and opening the downloaded file on Android remain unverified.

## Documentation

- [Release history](CHANGELOG.md) and [engineering measurements](docs/PROGRESO.md).
- [Technical contract](docs/technical-contract.md) — local and Vercel APIs, game engine, reports and publishing.
- [Testing guide](docs/testing.md) — commands, expected results and troubleshooting.
- [Credits and educational sources](CREDITS.md) — dependencies, artwork and reference data.
- [Design research in Spanish](docs/investigacion/) — proposals and alternatives considered during development. See the technical contract for implemented behavior.
