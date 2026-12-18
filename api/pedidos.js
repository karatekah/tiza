'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { crearJuego, nuevoId } = require('../src/agentes/bucle');
const proveedor = require('../src/agentes/proveedor');

function temaDemo(pedido) {
  const texto = pedido.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const gravedad = /\b(gravedad|gravitacion|caida libre|caida de (los )?cuerpos)\b/.test(texto);
  const frijol = /\b(frijol(es)?|frejol(es)?)\b/.test(texto);
  if (gravedad === frijol) return null;
  const { nombre } = proveedor.elegirMecanicaPorPalabras(pedido);
  if (gravedad && nombre === 'suelta_y_acierta') return 'gravedad';
  if (frijol && nombre === 'cuida_y_ordena') return 'frijol';
  return null;
}

module.exports = async function pedidos(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method === 'GET') return res.json([]);
  if (req.method !== 'POST') return res.status(405).end();
  if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
  // Un despliegue público nunca debe gastar la cuota de una clave añadida por accidente.
  if (!proveedor.esSimulado()) return res.status(503).json({ error: 'La demo solo admite el proveedor simulado.' });
  const pedido = typeof req.body?.pedido === 'string' ? req.body.pedido.trim() : '';
  if (!pedido || pedido.length > 600) return res.status(400).json({ error: 'Escribe un pedido de hasta 600 caracteres.' });
  const tema = temaDemo(pedido);
  if (!tema) return res.status(422).json({ error: 'Esta demo tiene dos temas. Prueba con la gravedad o el ciclo de vida del frijol.' });

  // No usar el Host enviado por el visitante para decidir qué URL abrir en el bot.
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const base = dominio ? 'https://' + dominio : 'http://localhost:3000';
  const grado = proveedor.gradoDelPedido(pedido);
  const consulta = grado ? '?grado=' + encodeURIComponent(grado) : '';
  const demo = {
    url: base + '/juegos/' + tema + consulta,
    url_descarga: base + '/descargas/' + tema + '.html' + consulta
  };
  const id = nuevoId();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiza-'));
  const enviar = datos => res.write(JSON.stringify(datos) + '\n');
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('X-Pedido', id);
  try {
    const resultado = await crearJuego(pedido, {
      id, dir, demo, topeMs:165000,
      urlDe(ruta) {
        if (ruta.endsWith('.png')) return 'data:image/png;base64,' + fs.readFileSync(ruta, 'base64');
        return ruta.endsWith('.html') ? demo.url : null;
      },
      alEvento(evento) { enviar({ evento }); }
    });
    enviar({ resultado });
  } catch (error) {
    console.error(JSON.stringify({etapa:'pedidos',id,error:error.name}));
    enviar({ error: 'No se pudo completar la prueba en el servidor.' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    res.end();
  }
};
