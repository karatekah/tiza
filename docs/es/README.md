<div align="center">

<img src="../assets/tiza-mark.svg" width="96" height="96" alt="Icono de Tiza" />

# Tiza

[English](../../README.md) · **Español**

**Un juego de ciencias que puedes llevar al aula sin internet.**

Elige un tema, prueba el juego y comparte un enlace, un código QR o un archivo HTML.

[![Node.js 24](https://img.shields.io/badge/Node.js-24-256b56?style=flat-square)](#inicio-rápido) [![Vercel](https://img.shields.io/badge/demo-Vercel-211a15?style=flat-square)](https://tiza-karatekah.vercel.app) [![HTML](https://img.shields.io/badge/HTML-sin_conexión-c2410c?style=flat-square)](#en-el-aula)

[Abrir Tiza](https://tiza-karatekah.vercel.app) · [Inicio rápido](#inicio-rápido) · [Pruebas](../PRUEBAS.md) · [Documentación](#documentación) · [Reportar un error](https://github.com/karatekah/tiza/issues)

</div>

---

## En el aula

¿Qué necesita una semilla de frijol para germinar? En la Luna, ¿qué toca el suelo primero, un martillo o una pluma? Con Tiza, los alumnos de primaria pueden poner a prueba sus predicciones. La interfaz y los dos juegos están en español.

| [Jugar al ciclo de vida del frijol](https://tiza-karatekah.vercel.app/juegos/frijol) | [Jugar al reto de la gravedad](https://tiza-karatekah.vercel.app/juegos/gravedad) |
| --- | --- |
| ![La semilla germina al elegir agua, aire y temperatura templada.](../assets/frijol.png) | ![Un martillo y una pluma caen desde la misma altura en la Luna.](../assets/gravedad.png) |
| Cuida la planta durante seis etapas y ordénalas al final. | Predice cómo caen los objetos y suelta una caja para que aterrice en un carrito en movimiento, en la Tierra y en la Luna. |

1. Abre la [demo pública](https://tiza-karatekah.vercel.app) y elige **Ciclo de vida del frijol** o **La gravedad, 4.º**.
2. Pulsa **Crear juego**. Un bot juega en Chromium y comprueba el resultado. Pulsa **Jugar** para probarlo.
3. Comparte el enlace del juego o su código QR si hay conexión. Para un aula sin internet, pulsa **Descargar** con anticipación. Abre el archivo HTML en el navegador de la computadora y pulsa **Jugar**.

La demo pública usa **dos plantillas sin llamadas a modelos**. Puede adaptar el grado que aparece en pantalla. No genera lecciones nuevas ni realiza una revisión con un modelo. Las pruebas en el navegador se ejecutan en cada pedido aceptado.

## Inicio rápido

Necesitas **Node.js 24**, npm y Google Chrome. En Windows, Tiza puede usar Microsoft Edge si falta Chrome. Para probar los ejemplos desde cero, ejecuta estos comandos sin credenciales de modelos ni de Firebase en el entorno.

```sh
git clone https://github.com/karatekah/tiza.git
cd tiza
npm ci
npm run servidor
```

Abre [localhost:3000](http://localhost:3000). Los ejemplos funcionan sin compilar ni crear un archivo `.env`. Para usar el QR local desde otro dispositivo, configura `BASE_URL` con una dirección del servidor accesible desde ese dispositivo. Un enlace a `localhost` apunta al equipo que lo abre.

Para hacer un pedido por consola, abre otra terminal en la raíz del repositorio.

```sh
node src/agentes/bucle.js "Un juego sobre el ciclo de vida del frijol para mis alumnos de 3.º de primaria"
```

El comando muestra la carpeta de la ejecución dentro de `salidas/`. Puedes abrir el HTML directamente o mantener el servidor activo para usar el enlace local.

## Otras temáticas

Frijol y Gravedad son ejemplos públicos. Para comprobar un juego propio sin cargar claves, usa `npm run crear:spec -- mi-juego.json`. La configuración debe ajustarse al esquema de un plugin instalado. Una nueva mecánica requiere sus reglas, dibujo, bot y validadores. Consulta la [guía de ingeniería](../ENGINE.md).

## Cómo funciona Tiza

El planificador elige el objetivo de aprendizaje y la mecánica. El diseñador configura un motor fijo de JavaScript mediante reglas en JSON. El bot intenta ganar y una partida independiente comprueba que esperar sin jugar no da la victoria. Con un modelo configurado, el evaluador puede revisar el contenido.

```mermaid
flowchart TD
    A[Pedido del docente] --> B[Plan y reglas del juego]
    B --> C{¿Pasan la validación y la simulación?}
    C -->|Sí| D[Empaquetar HTML y jugar en el navegador]
    D --> E[Revisar contenido si hay modelo]
    E --> F{¿Se puede entregar?}
    C -->|No| G[Reparar hasta tres veces o probar un ejemplo de respaldo]
    F -->|No| G
    G -->|Nueva versión| C
    G -->|Sin versión válida| H[Informar del error]
    F -->|Sí| I[Publicar y verificar archivo y enlace]
```

| Modo | Contenido de la clase | Entrega |
| --- | --- | --- |
| Demo pública | Dos plantillas y el grado del pedido. | Vercel reconstruye el juego a partir del tema y el grado. |
| Local sin claves | Las palabras clave seleccionan un ejemplo. Una reparación simulada restaura sus reglas. | Servidor local y archivo sin conexión de forma predeterminada. |
| Local con claves de modelo | El planificador, el diseñador y el evaluador pueden consultar a los proveedores configurados. El registro define las mecánicas disponibles. | Mismo flujo local, con Firebase Hosting opcional. |

Para ajustar la configuración, copia [`.env.example`](../../.env.example) a `.env` si todavía no existe. El proceso local prueba los proveedores configurados en este orden — Gemini, Cerebras y OpenRouter. Mantén las credenciales fuera de la demo pública. El juego descargado funciona sin internet. El servicio público necesita conexión para prepararlo y compartirlo.

## Verificación

Resultados del 12 de diciembre de 2026 para la [prueba de la demo pública](../../pruebas/demo.js) y un ensayo local independiente de reparación.

| Ejecución | Resultado observado |
| --- | --- |
| Frijol en Vercel | **115/115** comprobaciones superadas. El bot obtuvo 19 aciertos y cero errores. Sin intervenir, la partida siguió abierta. |
| Gravedad en Vercel | **99/99** comprobaciones superadas. |
| Reparación local sin modelo | Marcar el agua como incorrecta bloqueó la entrega. Al restaurar el ejemplo, los fallos bajaron de **2 a 0** en las mismas **89 comprobaciones**. |

```sh
node pruebas/todo.js
node pruebas/falsos.js
node pruebas/demo.js https://tiza-karatekah.vercel.app
```

Los dos primeros comandos se ejecutan en local. El último envía pedidos a Vercel. La [guía de reproducción del fallo](../PRUEBAS.md#reproducir-la-reparación) explica cómo comparar los intentos. Las pruebas cubren el funcionamiento y la entrega del juego. Quedan por verificar el aprendizaje de los alumnos, las llamadas a un modelo real, la publicación en Firebase y la apertura del archivo descargado en Android.

## Documentación

- [Historial de versiones](../../CHANGELOG.md) y [mediciones de ingeniería](../PROGRESO.md).
- [Contrato técnico](../CONTRATO.md) — API local y de Vercel, motor de juego, informes y publicación.
- [Guía de pruebas](../PRUEBAS.md) — comandos, resultados esperados y solución de problemas.
- [Créditos y fuentes educativas](../../CREDITS.md) — dependencias, ilustraciones y datos de referencia.
- [Investigación de diseño](../investigacion/) — propuestas y alternativas consideradas durante el desarrollo. El contrato técnico describe lo que está implementado.
