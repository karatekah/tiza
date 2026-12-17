# Entrega del "último clic": enlace publicado automáticamente vs. archivo HTML autocontenido sin internet

Fecha de consulta de todas las fuentes: 11-dic-2026. Etiquetas por afirmación: **[D]** documentado (leído en la fuente primaria enlazada), **[D-s]** documentado pero visto solo en el resumen de un buscador (no abrí la página), **[E]** estimado/calculado por mí a partir de datos documentados, **[NP]** no probado (razonamiento o práctica habitual sin fuente ni ensayo; hay que probarlo en dispositivo real).

## 1. Servicios de Google: ¿cuál sirve de verdad un juego HTML jugable al abrir un enlace?

### Takeaway
Solo **Firebase Hosting (plan Spark)** cumple a la vez "sirve HTML/JS real en HTTPS", "sin tarjeta ni cuenta de facturación" y "despliegue 100 % automatizable" (CLI o API REST con cuenta de servicio). Cloud Storage y Cloud Run exigen cuenta de facturación; Drive ya no sirve HTML; Apps Script y Sites funcionan pero dentro de un iframe aislado, con aviso de Google o con pasos manuales; AI Studio solo publica apps creadas dentro de AI Studio.

### Cited Findings

**Firebase Hosting (Spark)**
- [D] Spark no pide datos de pago para empezar; Blaze exige una cuenta de Cloud Billing con método de pago, y vincularla sube el proyecto a Blaze automáticamente — [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [D] Cuotas sin coste: 10 GB de almacenamiento de Hosting y 10 GB/mes de transferencia; tamaño máximo por archivo 2 GB; las cuotas son por proyecto (no por sitio ni por canal) — [Hosting usage, quotas, pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing)
- [D] Si se agota el almacenamiento no se puede desplegar contenido nuevo hasta borrar releases antiguas o pasar a Blaze; si se agota la transferencia, tras un breve periodo de gracia los sitios quedan deshabilitados hasta el mes siguiente — [Hosting usage, quotas, pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing)
- [D] Máximo 36 sitios de Hosting por proyecto. Se crean con `firebase hosting:sites:create SITE_ID` o con `projects.sites.create`. El `SITE_ID` (≤30 caracteres, único global) da `SITE_ID.web.app` y `SITE_ID.firebaseapp.com`. Borrar un sitio es permanente y su ID no se puede reutilizar — [Multisites](https://firebase.google.com/docs/hosting/multisites)
- [D] Canales de vista previa: `firebase hosting:channel:deploy CHANNEL_ID`; URL con forma `PROJECT_ID--CHANNEL_ID-RANDOM_HASH.web.app`; es pública para quien conozca la URL — [Test, preview, deploy](https://firebase.google.com/docs/hosting/test-preview-deploy)
- [D] Un canal de vista previa caduca a los 7 días por defecto; con `--expires` (h, d, w) puede durar hasta 30 días desde el despliegue. El canal `live` no caduca. Se puede limitar el número de releases retenidas por canal desde la consola — [Manage hosting resources](https://firebase.google.com/docs/hosting/manage-hosting-resources)
- [D] CLI en servidores/CI: Google recomienda Application Default Credentials (cuenta de servicio vía `GOOGLE_APPLICATION_CREDENTIALS`); `FIREBASE_TOKEN`/`login:ci` está desaconsejado/obsoleto. Comandos: `firebase deploy --only hosting`, `--project`, `-m "mensaje"`; en modo no interactivo `hosting:sites:create` exige el `SITE_ID` — [Firebase CLI reference](https://firebase.google.com/docs/cli)
- [D] API REST de Hosting (sin CLI): (1) habilitar la API Firebase Hosting, (2) clave JSON de cuenta de servicio → token OAuth2 Bearer, (3) `POST https://firebasehosting.googleapis.com/v1beta1/sites/SITE_ID/versions`, (4) `POST …/versions/VERSION_ID:populateFiles` con mapa ruta→hash, (5) subir cada hash pendiente a `https://upload-firebasehosting.googleapis.com/upload/sites/SITE_ID/versions/VERSION_ID/files/FILE_HASH` (`Content-Type: application/octet-stream`), (6) `PATCH …/versions/VERSION_ID?update_mask=status` con `{"status":"FINALIZED"}`, (7) `POST …/sites/SITE_ID/releases?versionName=sites/SITE_ID/versions/VERSION_ID` — [Deploy using the Hosting REST API](https://firebase.google.com/docs/hosting/api-deploy)
- [D] En la API REST cada archivo se comprime con gzip y el hash es el SHA-256 del archivo ya comprimido; máximo 1000 hashes por llamada a `populateFiles`; **cada versión debe incluir todos los archivos del sitio, nuevos y sin cambios** (solo se suben los hashes que faltan) — [Deploy using the Hosting REST API](https://firebase.google.com/docs/hosting/api-deploy)

**Cloud Storage y Cloud Run**
- [D] "Se requiere una cuenta de facturación de Google Cloud para acceder al Free Tier"; el alta en la prueba gratuita exige tarjeta de crédito u otro método de pago — [Google Cloud free features](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [D] Free Tier de Cloud Storage: ~5 GB-mes regional (solo us-east1, us-west1, us-central1), 5 000 operaciones clase A y 50 000 clase B al mes, 100 GB/mes de salida desde Norteamérica — [Google Cloud free features](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [D] Free Tier de Cloud Run: 2 millones de solicitudes, 360 000 GB-segundo, 180 000 vCPU-segundo y 1 GB de salida desde Norteamérica al mes — [Google Cloud free features](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [D] El "sitio web estático" de Cloud Storage requiere dominio propio y, para HTTPS con dominio propio, un balanceador de carga (componente facturable); Cloud Storage no da HTTPS con dominio propio por sí solo — [Host a static website](https://docs.cloud.google.com/storage/docs/hosting-static-website)

**Google Apps Script (web app con HtmlService)**
- [D] HtmlService sirve la página dentro de un iframe en modo `IFRAME` (único modo vigente) con `allow-same-origin, allow-forms, allow-scripts, allow-popups, allow-downloads, allow-modals, allow-popups-to-escape-sandbox`; `allow-top-navigation` no se concede; todo contenido activo debe cargarse por HTTPS — [HTML Service: restrictions](https://developers.google.com/apps-script/guides/html/restrictions)
- [D] Despliegue: Deploy > New deployment > Web app; URL `https://script.google.com/.../exec`; admite parámetros de consulta (`?id=…`) y "Execute as me"; se puede incrustar en Google Sites con Insert > Embed URL — [Web apps guide](https://developers.google.com/apps-script/guides/web)
- [D] Cuotas de cuenta gratuita (gmail.com): 6 min por ejecución, 30 ejecuciones simultáneas por usuario, 1 000 simultáneas por script, 20 000 llamadas UrlFetch/día — [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)
- [D-s] La web app muestra un aviso superior ("This application was created by a Google Apps Script user" / "…by another user, not by Google"); la comunidad indica que no aparece para usuarios del mismo dominio Workspace ni al incrustarla en Google Sites. Fuente comunitaria, no documentación oficial — [Hilo de google-apps-script-community](https://groups.google.com/g/google-apps-script-community/c/TACZQ5npj3U)

**Google Sites**
- [D] Permite Insert > Embed > "Embed code" con HTML/CSS/JS (`<script>` y `<style>`) o incrustar por URL (incluye Apps Script); es un flujo manual en el editor y hay que pulsar Publish — [Ayuda de Google Sites](https://support.google.com/sites/answer/90569)

**Google Drive**
- [D-s] Google anunció en agosto de 2015 la retirada del alojamiento web en Drive: `googledrive.com/host/[id]` dejó de servir contenido después del 31-ago-2016 — [Workspace Updates, 2015](https://workspaceupdates.googleblog.com/2015/08/deprecating-web-hosting-support-in.html); recordatorio de julio de 2016 que remite a Cloud Storage y Firebase Hosting como alternativas — [G Suite Developers Blog, 2016](https://gsuite-developers.googleblog.com/2016/07/reminder-turn-down-of-google-drive-web.html)

**Google AI Studio**
- [D] El "Starter Tier" deja a cuentas elegibles publicar hasta 2 apps sin proyecto de Cloud ni facturación; no son elegibles cuentas Workspace ni cuentas con facturación de Cloud activa o previa, y soporte no puede forzar la elegibilidad; fuera de eso, publicar exige proyecto de Cloud con facturación. Tras publicar da una URL pública que cualquiera puede abrir — [AI Studio: deploying](https://aistudio.google.com/docs/aistudio-deploying)

### Inferences
- [E] Capacidad de Spark: con juegos de 2 MB sin comprimir, 10 GB/mes equivalen a unas 5 000 cargas completas al mes (más si el HTML comprime bien); 10 GB de almacenamiento admiten miles de juegos. Suficiente para un piloto.
- [NP] Diseño recomendado: **un solo sitio con rutas `/juegos/<id>/index.html`**, no un sitio por juego (tope de 36 sitios) ni un canal de vista previa por juego (caduca como máximo a los 30 días). Consecuencia directa de la regla "cada versión incluye todos los archivos": el backend debe conservar la carpeta completa de juegos (o un mapa ruta→hash en BD) y **serializar los despliegues** (cola/candado), porque dos despliegues simultáneos con carpetas distintas harían que el último pise al otro.
- [NP] Pasos únicos del equipo con Firebase (el docente no configura nada):
  1. Crear proyecto Firebase con una cuenta Google personal (plan Spark, sin vincular facturación).
  2. Consola > Configuración del proyecto > Cuentas de servicio > generar clave JSON; guardarla como secreto del backend y exportar `GOOGLE_APPLICATION_CREDENTIALS=/ruta/clave.json`.
  3. En el backend: `npm i -g firebase-tools`; `firebase.json` con `{"hosting":{"public":"public","cleanUrls":true}}` y `.firebaserc` con el ID del proyecto.
  4. Por cada juego: escribir `public/juegos/<id>/index.html` (archivo único, ver sección 3) y ejecutar `firebase deploy --only hosting --project <id> -m "juego <id>"` dentro de una cola.
  5. Devolver al docente `https://<proyecto>.web.app/juegos/<id>/` como botón «Jugar», más QR y botón "Descargar para jugar sin internet" que entrega el mismo archivo.
  6. Si el backend no tiene disco persistente: usar la API REST guardando el mapa ruta→hash en la BD, o `firebase hosting:channel:deploy juego-<id> --expires 30d` aceptando la caducidad.
- [NP] Apps Script es el plan B "solo Google" si Firebase fallara: un único `doGet(e)` que lea `e.parameter.id`, cargue el HTML del juego y lo devuelva con HtmlService. Costes: aviso superior de Google, juego dentro de iframe aislado (pantalla completa, bloqueo de orientación y almacenamiento pueden comportarse distinto) y tope de ejecuciones simultáneas.
- [NP] Cloud Storage y Cloud Run quedan descartados con presupuesto cero estricto: aunque el uso quepa en el Free Tier, hay que dar de alta una cuenta de facturación con método de pago.
- [NP] Drive sirve para **entregar el archivo** (descarga), no para **jugar desde el enlace**: el visor de Drive no ejecuta el HTML.

### Gaps
- No encontré en la documentación un tiempo de despliegue de Firebase Hosting. Mi expectativa (decenas de segundos para un sitio pequeño) es experiencia previa, no dato documentado: medirlo.
- La página de la API REST no nombra el scope OAuth exacto (usa un marcador `SCOPES`); confirmar en la [referencia REST de Hosting](https://firebase.google.com/docs/reference/hosting/rest).
- No hallé límite documentado de canales de vista previa por sitio ni el número de releases retenidas por defecto.
- No verifiqué si un objeto público `storage.googleapis.com/bucket/juego.html` se renderiza en el navegador (la guía solo cubre dominio propio); irrelevante si no hay cuenta de facturación.
- El aviso de Apps Script y cómo evitarlo solo tienen fuentes comunitarias; la ayuda de Sites no documenta límites de tamaño ni el sandbox del "Embed code".
- No verifiqué si Google Sites tiene API de publicación automática; lo documentado es un flujo manual.
- No encontré una función de la app Gemini (Canvas) documentada para publicar HTML generado por un pipeline externo.

## 2. Alternativas gratuitas fuera de Google (comparación)

### Takeaway
Cloudflare (Workers con assets estáticos o Pages Direct Upload) es la alternativa gratuita más holgada, pero las cuentas nuevas tienen restricciones las primeras 48 h. GitHub Pages es gratis y simple pero puede tardar hasta 10 minutos en publicar; Netlify gratuito ya es inviable para un despliegue por juego (300 créditos/mes, 15 por despliegue de producción).

### Cited Findings

**GitHub Pages**
- [D] Con GitHub Free el repositorio debe ser público; los cambios pueden tardar hasta 10 minutos en publicarse; para no usar Jekyll hay que poner un archivo vacío `.nojekyll` en la raíz de la fuente de publicación — [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [D] Límites: sitio publicado ≤1 GB; repositorio fuente recomendado ≤1 GB; límite blando de 100 GB/mes de ancho de banda; límite blando de 10 builds/hora (no aplica si se publica con un workflow propio de GitHub Actions); un despliegue caduca a los 10 minutos; respuestas 429 si se dispara el rate limit — [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [D] URL de sitio de proyecto: `https://<owner>.github.io/<repositorio>`; un sitio de Pages por repositorio — [What is GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [D] API REST: `POST /repos/{owner}/{repo}/pages` (crear sitio, `build_type` legacy/workflow), `POST /repos/{owner}/{repo}/pages/builds` (pedir build; un build concurrente por repositorio y por solicitante, el resto se encola) — [REST API: Pages](https://docs.github.com/en/rest/pages/pages)

**Cloudflare**
- [D] Pages (plan Free): 500 builds/mes, 1 build concurrente, 20 000 archivos por sitio, 25 MiB por archivo, 100 proyectos por cuenta; **los proyectos nuevos están restringidos durante las primeras 48 h de la cuenta** — [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [D] Direct Upload: `npx wrangler pages project create` y `npx wrangler pages deploy <DIRECTORIO>`; Wrangler admite 20 000 archivos de 25 MiB (arrastrar y soltar: 1 000); URL `<PROYECTO>.pages.dev`; un proyecto Direct Upload no puede pasar después a integración con Git; la propia página recomienda Workers Static Assets para sitios estáticos nuevos — [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [D] Workers Static Assets: "las solicitudes a assets estáticos son gratuitas e ilimitadas" — [Static assets: billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/); en plan Free, 20 000 archivos por versión de Worker, 25 MiB por archivo, 100 Workers por cuenta — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

**Netlify**
- [D] Plan Free: 300 créditos/mes con límite duro (no se pueden comprar más); cada despliegue de producción correcto consume 15 créditos; ancho de banda 20 créditos/GB; 2 créditos por cada 10 000 solicitudes; Deploy Previews y branch deploys cuestan 0; al agotar los créditos **todos los proyectos se pausan** y muestran "Site not available" — [How credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/); [Netlify pricing](https://www.netlify.com/pricing/)

**Vercel (Hobby)**
- [D] Incluye 100 GB de Fast Data Transfer, 1 000 000 de solicitudes CDN, 200 proyectos y 100 despliegues/día; al exceder un límite normalmente hay que esperar 30 días para volver a usar la función (página actualizada el 12-nov-2026) — [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)

**itch.io**
- [D] Acepta un `.html` único autocontenido o un ZIP con `index.html`; límites del ZIP extraído: 1 000 archivos, 500 MB en total, 200 MB por archivo; el juego se incrusta en un iframe en la página del proyecto; existe la opción "Mobile Friendly"; todo recurso externo debe ir por HTTPS — [itch.io HTML5 docs](https://itch.io/docs/creators/html5)

### Inferences
- [E] Netlify Free permite como máximo 20 despliegues de producción al mes (300 ÷ 15) aun con tráfico cero, y agotar créditos apaga todos los juegos: descartado para "un despliegue por juego generado".
- [E] Vercel Hobby tolera hasta 100 juegos/día si cada juego es un despliegue; no hay ventaja clara frente a Firebase y añade otra cuenta.
- [NP] Patrón de URL: en todos los proveedores conviene **un sitio con `/juegos/<id>/`** en lugar de un sitio/proyecto por juego (topes: 36 sitios en Firebase, 100 proyectos en Cloudflare, 200 en Vercel, 1 sitio por repositorio en GitHub).
- [NP] En GitHub Pages el despliegue incremental es natural (un commit que añade `juegos/<id>/index.html` vía API de contenidos), a diferencia de Firebase/Cloudflare, donde cada despliegue describe el sitio entero; el precio es la latencia de hasta 10 minutos, mala para una demo en vivo.
- [NP] itch.io no encaja en la entrega automática al docente: la página documentada no describe subida por API y el juego queda dentro de la interfaz de itch.io, con pasos de más para "solo pulsar Jugar".
- [NP] Si el backend del equipo ya está en HTTPS público, servir `/juegos/<id>/` desde el propio backend elimina toda dependencia externa; el hosting estático solo aporta CDN y disponibilidad cuando el backend duerme.

### Gaps
- surge.sh: no lo investigué en esta sesión (sin fuente primaria consultada); tratarlo como no evaluado.
- No confirmé en fuente primaria la API HTTP de Direct Upload de Cloudflare Pages ni las variables de entorno de Wrangler para CI (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); revisar [variables de entorno de Wrangler](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/).
- No capturé el detalle exacto de la restricción de 48 h para cuentas nuevas de Cloudflare (qué se limita exactamente).
- No verifiqué el endpoint de contenidos de GitHub (`PUT /repos/{owner}/{repo}/contents/{path}`) en esta sesión: [REST: repository contents](https://docs.github.com/en/rest/repos/contents).
- Latencia real de despliegue de Cloudflare, Vercel y Netlify: sin dato documentado; medir.
- No hallé si Netlify Free exige tarjeta; la restricción "uso no comercial" de Vercel Hobby no aparece en la página consultada.

## 3. Archivo autocontenido sin internet (`file://`, Android, iOS)

### Takeaway
Un único `.html` con todo incrustado y scripts clásicos es la única forma robusta bajo `file://`, porque los navegadores tratan cada archivo local como origen opaco y fallan `fetch`, XHR, fuentes web y texturas WebGL locales. En escritorio (Chrome/Edge) es fiable; en Android y iOS **no hay documentación primaria** de qué pasa al abrir un `.html` recibido por WhatsApp o Archivos, así que es el punto que hay que probar en dispositivo real antes de prometerlo.

### Cited Findings
- [D] Firefox y Chrome tratan por defecto todos los archivos locales como orígenes opacos (a raíz de CVE-2019-11730), por lo que cargar un archivo local con recursos locales produce errores CORS — [MDN: CORS request not HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS/Errors/CORSRequestNotHttp)
- [D] Las peticiones que usan CORS solo admiten HTTP/HTTPS: `fetch()`, `XMLHttpRequest`, fuentes web (`@font-face`), texturas WebGL y hojas XSL; MDN recomienda un servidor local para pruebas — [MDN: CORS request not HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS/Errors/CORSRequestNotHttp)
- [D] A diferencia de los scripts clásicos, los scripts módulo exigen el protocolo CORS para cargas de otro origen — [MDN: script type](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type)
- [D] Los módulos van siempre en modo estricto y se ejecutan en su propio ámbito, no en el global; la guía de MDN pide arrancar un servidor local para probar sus ejemplos — [MDN: JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [D] `localStorage` con `file:`: el comportamiento es indefinido y varía entre navegadores; hoy cada URL `file:` parece tener su propia área, sin garantías; el acceso puede lanzar `SecurityError` si el origen no es una tupla válida (esquemas `file:` o `data:`) — [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
- [D] Los service workers están restringidos a HTTPS (con `localhost` como excepción de desarrollo) — [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [D] Audio en Chrome: el autoplay silenciado siempre se permite; con sonido solo tras interacción del usuario con la página (clic/toque), o si el sitio está añadido a la pantalla de inicio en móvil; un `AudioContext` creado antes del gesto queda suspendido y hay que llamar a `resume()` tras el gesto — [Chrome autoplay policy](https://developer.chrome.com/blog/autoplay)
- [D] En Android WebView cada URL `content://` se asume de origen opaco y no puede hacer peticiones CORS a otras `content://` (documento de WebView, no de Chrome) — [Chromium: CORS and WebView API](https://chromium.googlesource.com/chromium/src/+/HEAD/android_webview/docs/cors-and-webview-api.md)
- [D] `vite-plugin-singlefile` incrusta todo el JS y CSS en `dist/index.html`; el autor lo describe como útil para apps offline que se abren con doble clic sin servidor. Limitaciones: no incrusta archivos de `public/`, ni SVG directamente; los chunks no incrustados (p. ej. `import()` dinámico) pueden fallar bajo `file://`; sin múltiples entradas HTML, sin Worklets. Instalación: `npm install vite-plugin-singlefile --save-dev` y `plugins: [viteSingleFile()]` — [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)
- [D-s] WhatsApp permite enviar documentos de hasta 2 GB — [WhatsApp Help Center](https://faq.whatsapp.com/453914586839706/?cms_platform=android)
- [D-s] Files by Google no tiene visor HTML propio; un hilo de soporte sugiere abrir el archivo desde Descargas de Chrome — [Files by Google Community](https://support.google.com/files/thread/240594693/file-preview?hl=en). Una guía de terceros (prueba única en emulador Android 16) afirma que Chrome ejecutó los scripts y el "HTML Viewer" de Android no; fuente de baja calidad — [Convika](https://convika.com/guides/open-html-file-on-samsung/)

### Inferences
- [NP] Reglas para el bundle generado (derivadas de lo anterior):
  1. Un solo archivo `.html`: CSS en `<style>`, JS en `<script>` clásico inline (sin `type="module"` con imports, sin `import()` dinámico, sin `src` externos).
  2. Imágenes, audio y fuentes como `data:` URI en base64 (o SVG inline); nada de `fetch`/XHR a archivos vecinos; datos del juego como objeto JS literal o `<script type="application/json">`.
  3. Sin CDN, sin Google Fonts, sin analítica: cero peticiones de red.
  4. Sin service worker ni Web Workers por archivo externo (si hiciera falta un worker, crearlo desde un Blob).
  5. `localStorage` siempre en `try/catch` con respaldo en memoria; no depender de que el progreso persista.
  6. El sonido arranca en el manejador del botón «Jugar» (crear/`resume()` del `AudioContext` ahí).
  7. Texturas WebGL solo desde `data:` URI o canvas generado; para un juego educativo sencillo, Canvas 2D/DOM evita el problema.
  8. `<meta name="viewport" content="width=device-width, initial-scale=1">` y `<meta charset="utf-8">`; nombre de archivo sin espacios ni tildes y con extensión `.html`.
- [NP] El mismo archivo único sirve para las dos rutas: se publica como `/juegos/<id>/index.html` y se ofrece como descarga. Así se genera y se verifica un solo artefacto.
- [NP] Herramientas: si el pipeline ya emite HTML/JS/CSS sueltos, un script propio de inlining (sustituir `<link>`/`<script src>` por su contenido y los assets por base64) basta; con Vite, `vite-plugin-singlefile`; con esbuild, empaquetar a un único JS en formato IIFE e incrustarlo en la plantilla HTML.
- [E] Tamaño: base64 aumenta los binarios en torno a un tercio. El límite de WhatsApp (2 GB) no es el cuello de botella; lo son los datos móviles del docente y la memoria de equipos antiguos. Objetivo razonable: menos de 5 MB por juego, comprimiendo imágenes y audio antes de incrustar.
- [NP] Escritorio Windows/Chromebook: doble clic abre el `.html` en el navegador por defecto con `file://` y JS activo. En Chromebooks gestionados la política del administrador puede restringir archivos locales.
- [NP] Android: riesgo principal. Al tocar el adjunto en WhatsApp, el sistema ofrece "Abrir con"; si se elige un visor HTML del sistema en lugar de Chrome, el juego puede no ejecutar scripts. Chrome abre el archivo como `content://`, de origen opaco: el archivo único debería funcionar igual, pero el almacenamiento local puede no persistir. Instrucción para el docente si se usa esta vía: "Abrir con Chrome".
- [NP] iOS: la vista previa de Archivos/WhatsApp probablemente no ejecuta JavaScript y Safari no abre con facilidad HTML locales; en iPhone/iPad usar el enlace publicado.

### Gaps
- No encontré documentación primaria de Chrome para Android sobre abrir un `.html` descargado (esquema `content://`, ejecución de JS, almacenamiento). Solo hay documentación de WebView y fuentes de baja calidad. **Prueba obligatoria** en al menos un Android real: enviar el archivo por WhatsApp, abrirlo, pulsar «Jugar», comprobar sonido.
- Sin fuente primaria sobre iOS (Archivos/Quick Look/Safari) con HTML local.
- MDN ya no afirma de forma literal en la guía de módulos que `type="module"` falle con `file://`; lo deduzco de "módulos exigen CORS" más "origen opaco". No comprobé si un módulo inline sin imports funciona bajo `file://`.
- No confirmé en fuente primaria que el registro de un service worker falle en `file://` (MDN solo dice "HTTPS"; su tabla de contextos seguros marca `file://` como seguro: [MDN Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)). Tratarlo como no disponible.
- El límite de 2 GB de WhatsApp lo vi en el resumen del buscador, no en la página; no verifiqué si WhatsApp bloquea o advierte sobre adjuntos `.html`.
- Sin datos sobre tamaño máximo práctico por dispositivo; el objetivo de 5 MB es criterio propio.

## 4. Alternativa PWA: enlace publicado que funciona sin internet tras la primera visita

### Takeaway
Un service worker que precachea el juego en el evento `install` hace que el enlace publicado funcione offline desde la segunda apertura, pero cada dispositivo necesita una primera visita con internet y HTTPS, y la caché es "best effort" (el navegador puede desalojarla). Es un buen complemento del enlace, no un sustituto del archivo para aulas sin conexión alguna.

### Cited Findings
- [D] Requiere HTTPS (servicios como GitHub Pages, Netlify o Vercel valen; `localhost` cuenta como seguro en desarrollo) — [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [D] El ámbito por defecto es el directorio donde está el script: `/js/sw.js` solo controla `/js/…`; se amplía con la cabecera `Service-Worker-Allowed` — [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [D] El evento `install` se dispara una vez tras registrarse y se usa para poblar la caché (`cache.addAll([...])` dentro de `event.waitUntil`); si la promesa se rechaza, la instalación falla. MDN da el patrón cache-first con `caches.match` y respaldo a `fetch` — [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [D] El registro puede fallar con ajustes como bloqueo total de cookies o navegación privada — [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [D] Chrome permite a un origen usar hasta el 60 % del disco; en incógnito, aproximadamente el 5 %. Por defecto los datos del sitio (IndexedDB, Cache API) son "best effort": bajo presión de almacenamiento los navegadores Chromium borran todos los datos del origen menos usado recientemente; el almacenamiento persistente no se limpia automáticamente — [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web)
- [D] Safari desaloja todo el contenido de la caché tras siete días de uso de Safari sin interacción con el sitio; no aplica a PWAs instaladas — [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web)
- [D] Criterios de instalación en Chrome: servida por HTTPS; manifest con `name` o `short_name`, iconos de 192 px y 512 px, `start_url` y `display` (`fullscreen`, `standalone`, `minimal-ui` o `window-controls-overlay`); el usuario debe haber hecho clic/toque al menos una vez y pasado al menos 30 segundos en la página — [web.dev: install criteria](https://web.dev/articles/install-criteria)
- [D] El usuario puede instalar la web app aunque no cumpla los criterios de Chrome; la opción de menú se llama "Install" o "Add to Home Screen"; en Android con Google Mobile Services Chrome genera un WebAPK, y si no puede, crea un acceso directo — [web.dev: Learn PWA, installation](https://web.dev/learn/pwa/installation)
- [D] En móvil, tener el sitio añadido a la pantalla de inicio es una de las condiciones que permite autoplay con sonido — [Chrome autoplay policy](https://developer.chrome.com/blog/autoplay)

### Inferences
- [NP] Configuración mínima: un `sw.js` genérico en la raíz del sitio (ámbito `/`) con cache-first y escritura en caché de cada respuesta; cada juego lo registra desde su `index.html`. Como el juego es un archivo único, basta con que el `install` o la primera navegación guarden `/juegos/<id>/` para que la siguiente apertura funcione sin red.
- [NP] Matiz clave de la primera visita: la página que registra el service worker se cargó antes de estar controlada por él; si no se precachea en `install` (o no se llama a `clients.claim()` y se vuelve a pedir el documento), la primera visita no deja nada guardado. Hay que comprobarlo con la prueba offline de la sección 5.
- [NP] Fiabilidad en aula: en dispositivos compartidos con poco almacenamiento o en modo incógnito, la caché puede desaparecer. Llamar a `navigator.storage.persist()` y mostrar un indicador "Listo para jugar sin internet" cuando el service worker esté activo reduce sorpresas.
- [NP] "Añadir a pantalla de inicio" exige manifest e iconos por juego y 30 s de uso es opcional. Prioridad: (1) enlace HTTPS, (2) archivo descargable, (3) service worker, (4) manifest.
- [NP] Flujo docente con conectividad parcial: abrir el enlace en cada dispositivo mientras haya señal (sala de profesores, datos del docente compartidos) y jugar después sin red.

### Gaps
- La página de criterios de instalación consultada no menciona si Chrome sigue exigiendo service worker para ofrecer la instalación; no pude fijar el estado a diciembre de 2026.
- Sin datos cuantitativos de fiabilidad de la caché de service worker en Android de gama baja (frecuencia real de desalojo).
- No comprobé el comportamiento de un service worker dentro del iframe de Apps Script o itch.io; asumir que no es utilizable ahí.

## 5. Cómo verificar la entrega abriéndola "por primera vez" en otro dispositivo

### Takeaway
La verificación tiene dos capas: automática (Playwright con contexto nuevo, registro de todas las peticiones y `setOffline(true)`) y manual (segundo dispositivo real vía QR, más DevTools en "Offline" con caché desactivada). El criterio de aceptación es: cero peticiones a orígenes externos, cero errores de consola y el botón «Jugar» funciona con la red cortada.

### Cited Findings
- [D] `await browserContext.setOffline(true)` emula red caída para el contexto; afecta a peticiones HTTP (navegaciones, `fetch()`, `XMLHttpRequest`); no afecta a WebRTC y el comportamiento de WebSocket varía por navegador — [Playwright: BrowserContext](https://playwright.dev/docs/api/class-browsercontext)
- [D] El evento `browserContext.on('request')` se emite para las peticiones de todas las páginas del contexto; `browserContext.route(url, handler)` intercepta (p. ej. `route.abort()`), pero **no intercepta peticiones gestionadas por un service worker**; para interceptar con fiabilidad se recomienda `serviceWorkers: 'block'`; los service workers solo se soportan en navegadores Chromium — [Playwright: BrowserContext](https://playwright.dev/docs/api/class-browsercontext)
- [D] Opción de configuración `use: { offline: true }`; existe un registro de dispositivos emulados (`playwright.devices`) que fija user agent, viewport y soporte táctil — [Playwright: Emulation](https://playwright.dev/docs/emulation)
- [D] Chrome DevTools, panel Network: desplegable de throttling con "Offline" y presets "Fast 4G", "Slow 4G" y "3G"; casilla "Disable cache" para emular a un visitante primerizo; filtro More filters > "3rd-party requests" (peticiones cuyo origen difiere del de la página); pestaña "Network request blocking" — [Chrome DevTools: Network reference](https://developer.chrome.com/docs/devtools/network/reference)
- [D] El modo incógnito reduce el almacenamiento de un origen a ~5 % del disco, y la navegación privada puede hacer fallar el registro del service worker — [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web); [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)

### Inferences
- [NP] Guion automático propuesto (ejecutar tras cada generación, antes de enviar el enlace al docente):

```js
// verificar-entrega.mjs  (npm i -D playwright)  -- guion no probado
import { chromium, devices } from 'playwright';
const [url, archivo] = process.argv.slice(2); // URL publicada y ruta absoluta del .html
const browser = await chromium.launch();

// A) Archivo: contexto nuevo, sin red desde el inicio
const ctxA = await browser.newContext({ ...devices['Pixel 7'], offline: true });
const pA = await ctxA.newPage();
const externasA = [], erroresA = [];
pA.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) externasA.push(r.url()); });
pA.on('pageerror', e => erroresA.push(e.message));
pA.on('console', m => m.type() === 'error' && erroresA.push(m.text()));
await pA.goto('file://' + archivo);
await pA.getByRole('button', { name: /jugar/i }).click();
await pA.waitForTimeout(3000);

// B) Enlace: primera visita con red, segunda sin red
const ctxB = await browser.newContext({ ...devices['Pixel 7'] });
const pB = await ctxB.newPage();
const origen = new URL(url).origin, externasB = [];
pB.on('request', r => { if (!r.url().startsWith(origen) && !/^(data|blob):/.test(r.url())) externasB.push(r.url()); });
await pB.goto(url, { waitUntil: 'networkidle' });
await pB.evaluate(() => navigator.serviceWorker?.ready);
await ctxB.setOffline(true);
await pB.reload();
await pB.getByRole('button', { name: /jugar/i }).click();

console.log({ externasA, erroresA, externasB });
await browser.close();
process.exit(externasA.length || erroresA.length || externasB.length ? 1 : 0);
```

- [NP] Cada `browser.newContext()` equivale a un perfil limpio (sin caché, cookies ni service workers previos), que es lo que simula "abrirlo por primera vez en otro dispositivo". La emulación offline se documenta para HTTP; que no bloquee la carga `file://` es suposición y hay que confirmarlo al ejecutar el guion.
- [NP] Añadir al guion una captura de pantalla tras pulsar «Jugar» y una comprobación de que el canvas o el contenedor principal no está vacío da evidencia para el informe de pruebas.
- [NP] Lista manual (10 minutos, una vez por plantilla de juego):
  1. Ventana de incógnito en el portátil, DevTools > Network, "Disable cache", abrir el enlace y filtrar "3rd-party requests": la lista debe quedar vacía.
  2. Cambiar a "Offline", recargar: el juego debe abrir (valida el service worker).
  3. Abrir el `.html` con doble clic con el wifi apagado.
  4. Segundo dispositivo real (Android de gama baja): escanear el QR del enlace con datos móviles, jugar, activar modo avión, reabrir.
  5. En ese mismo Android: recibir el `.html` por WhatsApp, "Abrir con > Chrome", pulsar «Jugar» en modo avión, comprobar sonido y táctil.
  6. Repetir el paso 1 con throttling "3G" para ver el tiempo de primera carga.
- [NP] El QR debe generarse en el propio backend (biblioteca local), no con un servicio externo en tiempo de ejecución, para no añadir una dependencia de red a la pantalla del docente.

### Gaps
- No verifiqué en la documentación el nombre exacto del descriptor de dispositivo (`'Pixel 7'`) ni la página de aislamiento de contextos ([Playwright: Isolation](https://playwright.dev/docs/browser-contexts)); ajustar al registro de dispositivos de la versión instalada.
- Playwright no reproduce el flujo real de Android con `content://` ni el selector "Abrir con" de WhatsApp: esa parte solo se valida a mano.
- La página de DevTools consultada no detalla cómo crear reglas en "Network request blocking".

## 6. Conectividad en las escuelas peruanas (solo fuentes oficiales)

### Takeaway
Según el Minedu (Censo Educativo 2022), solo el 48 % de los servicios educativos de primaria y el 73 % de secundaria tenían acceso a internet; en primaria rural, apenas un tercio (33 %), y en primaria pública el 42 %. Esto justifica que el juego deba poder jugarse sin conexión, sobre todo en primaria, zonas rurales, sierra y selva.

### Cited Findings
Todas las cifras siguientes provienen de "Conectividad en la educación peruana: análisis de avances y desafíos" (EduDatos 45, Unidad de Estadística del Minedu; fuente de datos: Censo Educativo y registros administrativos de la OTIC del Minedu; último año con datos: 2022) — [ESCALE, EduDatos 45 (PDF)](https://escale.minedu.gob.pe/documents/10156/5232292/Edudatos+45+-+Conectividad.pdf)
- [D] Nacional 2022: 48 % de los servicios educativos de primaria y 73 % de secundaria cuentan con acceso a internet (brecha de 25 puntos porcentuales).
- [D] Por gestión, 2022: primaria 72 % privada frente a 42 % pública; secundaria 76 % privada frente a 71 % pública.
- [D] Por área, 2022, primaria: Lima Metropolitana y Callao 83 %, resto urbano 78 %, rural 33 % ("únicamente la tercera parte de servicios educativos tiene conectividad a internet").
- [D] Por área, 2022, secundaria: Lima Metropolitana y Callao 87 %, resto urbano 81 %, rural 60 % (el valor rural lo leí del gráfico 3, no del texto).
- [D] Por región natural, 2022 (valores leídos del gráfico 4): primaria costa 73 %, sierra 42 %, selva 31 %; secundaria costa 83 %, sierra 72 %, selva 52 %. El texto confirma que en primaria ni sierra ni selva alcanzan la mitad de escuelas conectadas.
- [D] Por tamaño de escuela, 2022: en primaria, 26 % en el quintil de menor alumnado frente a 89 % en el de mayor; en secundaria, 57 % frente a 90 %.
- [D] La tendencia 2000–2022 es creciente en ambos niveles, con caída en 2020 por la pandemia y recuperación en los dos años siguientes.
- [D-s] CEPLAN (Observatorio Nacional de Prospectiva) indica para 2023 que el 44 % de las instituciones de primaria y el 74 % de las de secundaria tenían acceso a internet, con niveles significativamente menores en zonas rurales; no pude abrir la ficha y no queda claro si la cifra es nacional — [CEPLAN, ficha o7_lamb](https://observatorio.ceplan.gob.pe/ficha/o7_lamb)
- [D-s] Consulta Nacional sobre el Inicio del Año Escolar 2025 (Mesa de Concertación para la Lucha contra la Pobreza; muestra no censal): 34 % (1 307) de las IIEE consultadas reportaron tener servicio de internet el primer día de clases, frente a 37,38 % en 2024 — [MCLCP, reporte BIAE 2025](https://intranet.mesadeconcertacion.org.pe/storage/documentos/2025-09-09/reporte-biae-2025-mclcp.pdf)
- [D-s] Las cifras del INEI (ENAHO, informes técnicos TIC) miden acceso y uso de internet de hogares y personas, no de escuelas; por ejemplo, la nota de prensa N.° 050-2024 se titula "El 51,8 % de la población del área rural accedió al Internet" — [INEI, nota de prensa 050-2024](https://m.inei.gob.pe/media/MenuRecursivo/noticias/nota-de-prensa-n-050-2024-inei-002.pdf)

### Inferences
- [NP] "La escuela tiene internet" no equivale a "hay internet en el aula para 30 dispositivos": el indicador censal mide acceso del servicio educativo, no ancho de banda ni cobertura por aula, así que la conectividad útil para jugar en clase es previsiblemente menor que estas cifras.
- [NP] Más de la mitad de las primarias (52 %) y dos tercios de las primarias rurales (67 %) no tenían internet en 2022 (complemento aritmético de las cifras citadas); un juego que solo exista como enlace deja fuera a ese público, mientras que el archivo único lo cubre.
- [NP] La cifra de CEPLAN para 2023 (44 % primaria) es menor que la del Minedu para 2022 (48 %); puede deberse a diferencia de fuente, unidad de análisis o ámbito. No usar ambas en la misma serie.

### Gaps
- No obtuve cifras censales 2023–2025 directamente del Minedu/ESCALE; el dato oficial desagregado más reciente que pude leer es de 2022. Hay cuadros del Censo Educativo 2024 en [ESCALE](https://escale.minedu.gob.pe/) que no revisé.
- No identifiqué la fecha de publicación del EduDatos 45 en el PDF.
- Los valores por región natural y el 60 % de secundaria rural proceden de la lectura de gráficos extraídos como texto; conviene confirmarlos visualmente en el PDF antes de citarlos en el informe final.
- Las cifras de CEPLAN y MCLCP las vi solo en resúmenes del buscador; verificar en el documento original. MCLCP es un espacio de concertación Estado-sociedad civil y su consulta no es censal.
- El INEI no publica, en lo que encontré, un indicador propio de internet en instituciones educativas; la fuente oficial de ese dato es el Censo Educativo del Minedu.
- Sin datos oficiales sobre qué dispositivos usan los alumnos en el aula (Android, Chromebook, PC) ni sobre conectividad a nivel de aula.
