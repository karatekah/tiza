'use strict';

let ejecutable;

async function abrirNavegador() {
  const { chromium } = require('playwright');
  if (process.env.PLAYWRIGHT_BUNDLED) return chromium.launch({headless:true});
  if (process.env.VERCEL && process.platform === 'linux') {
    const { default: navegador } = await import('@sparticuz/chromium');
    // Las solicitudes concurrentes de una instancia comparten la extracción, no el navegador.
    ejecutable ??= navegador.executablePath().catch(error => { ejecutable = null; throw error; });
    // El motor usa Canvas 2D. Emular una GPU con SwiftShader en la función
    // tarda varios minutos por partida y no aporta nada a estas escenas.
    return chromium.launch({
      args: ['--disable-gpu', '--disable-accelerated-2d-canvas', '--no-zygote'],
      executablePath: await ejecutable, headless: true
    });
  }
  try {
    return await chromium.launch({ channel: 'chrome', headless: true });
  } catch (error) {
    // En Windows también se puede usar Edge si Chrome no está instalado.
    if (process.platform !== 'win32' || !error.message.includes("distribution 'chrome' is not found")) throw error;
    return chromium.launch({ channel: 'msedge', headless: true });
  }
}

module.exports = { abrirNavegador };
