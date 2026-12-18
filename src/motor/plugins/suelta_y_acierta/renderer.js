'use strict';
const { ANCHO, ALTO, SUELO_Y, CARRITO_ANCHO, CARRITO_ALTO, CAJA_LADO, OBJETO_LADO, BOTONES_PRED, BOTON_CENTRAL, norm, num, tCaida } = require('./shared');

// ───────────────────────── Dibujo (solo navegador) ─────────────────────────
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const letra = (px, peso) => (peso || 700) + ' ' + px + 'px ' + FUENTE;

function parrafo(ctx, util, str, x, y, anchoMax, interlinea) {
  if (util && typeof util.texto === 'function') return util.texto(ctx, str, x, y, anchoMax, interlinea);
  const palabras = String(str).split(/\s+/); let linea = '';
  for (const p of palabras) { const c = linea ? linea + ' ' + p : p; if (ctx.measureText(c).width > anchoMax && linea) { ctx.fillText(linea, x, y); y += interlinea; linea = p; } else linea = c; }
  if (linea) { ctx.fillText(linea, x, y); y += interlinea; }
  return y;
}

function boton(ctx, b, texto, pal, activo, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(ctx, b.x, b.y + 4, b.w, b.h, 16); ctx.fill();
  ctx.fillStyle = activo ? pal.acento : '#ffffff'; rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = activo ? '#ffffff' : pal.primario; ctx.stroke();
  ctx.fillStyle = activo ? '#1b1b1b' : pal.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let px = 24; ctx.font = letra(px, 800);
  while (ctx.measureText(texto).width > b.w - 24 && px > 13) { px -= 1; ctx.font = letra(px, 800); }
  ctx.fillText(texto, b.x + b.w / 2, b.y + b.h / 2 - (sub ? 9 : 0));
  if (sub) { ctx.font = letra(13, 600); ctx.fillText(sub, b.x + b.w / 2, b.y + b.h / 2 + 17); }
  ctx.restore();
}

function azar(semilla) { let s = semilla >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function fondo(ctx, mundo, t, pal) {
  const m = norm(mundo);
  if (m === 'luna') {
    const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, '#070b1f'); g.addColorStop(1, '#232a52');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
    const r = azar(7); ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) { const x = r() * ANCHO, y = r() * (SUELO_Y - 40), k = 0.6 + r() * 1.4; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.5 + i); ctx.beginPath(); ctx.arc(x, y, k, 0, 6.3); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(896, 300, 34, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(886, 290, 13, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(908, 312, 9, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#a3a8b8'; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
    ctx.fillStyle = '#c3c7d4'; ctx.fillRect(0, SUELO_Y, ANCHO, 7);
    ctx.fillStyle = '#8b90a3'; const c = azar(21);
    for (let i = 0; i < 9; i++) { const x = c() * ANCHO, y = SUELO_Y + 22 + c() * 55; ctx.beginPath(); ctx.ellipse(x, y, 16 + c() * 22, 5 + c() * 5, 0, 0, 6.3); ctx.fill(); }
  } else if (m === 'tierra') {
    const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, '#6ec3ff'); g.addColorStop(1, '#e3f5ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
    ctx.fillStyle = '#ffd94a'; ctx.beginPath(); ctx.arc(896, 300, 34, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 3; i++) { const x = ((i * 370 + t * 9) % (ANCHO + 200)) - 100, y = 130 + i * 48; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.3); ctx.arc(x + 26, y - 9, 27, 0, 6.3); ctx.arc(x + 56, y, 21, 0, 6.3); ctx.fill(); }
    ctx.fillStyle = '#58b947'; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
    ctx.fillStyle = '#7ed35f'; ctx.fillRect(0, SUELO_Y, ANCHO, 8);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y); g.addColorStop(0, pal.fondo); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO, SUELO_Y);
    ctx.fillStyle = pal.primario; ctx.fillRect(0, SUELO_Y, ANCHO, ALTO - SUELO_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, SUELO_Y, ANCHO, 7);
  }
}

function chip(ctx, x, y, w, h, pal) { ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, x, y, w, h, 14); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = pal.primario; ctx.stroke(); }

function dibujarSprite(ctx, util, nombre, x, y, w, h, respaldo) {
  const img = util && util.sprite ? util.sprite(nombre) : null;
  if (img) { try { ctx.drawImage(img, x, y, w, h); return; } catch (e) { /* respaldo */ } }
  respaldo();
}

function dibujar(ctx, e, spec, util) {
  const pal = Object.assign({ fondo: '#dff3ff', primario: '#2563eb', acento: '#fbbf24', texto: '#1f2937' }, (util && util.paleta) || (spec.arte && spec.arte.paleta) || {});
  const ppm = spec.px_por_metro, P = spec.prediccion;
  const X = (m) => m * ppm, Y = (m) => SUELO_Y - m * ppm;
  const t = (util && util.t) || e.t || 0;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  fondo(ctx, e.mundo, t, pal);

  if (e.nivel === 0) {
    // ── Predicción ──
    const l = OBJETO_LADO * ppm, yTope = Y(P.altura_m);
    // regla de altura
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(ANCHO / 2, yTope); ctx.lineTo(ANCHO / 2, SUELO_Y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, ANCHO / 2 - 44, (yTope + SUELO_Y) / 2 - 17, 88, 34, 10); ctx.fill();
    ctx.fillStyle = pal.texto; ctx.font = letra(18, 800); ctx.textAlign = 'center'; ctx.fillText(num(P.altura_m, 1) + ' m', ANCHO / 2, (yTope + SUELO_Y) / 2 + 6);
    const datos = [['objeto_a', e.objetos[0], P.objeto_a_nombre, P.objeto_a_masa_kg, true], ['objeto_b', e.objetos[1], P.objeto_b_nombre, P.objeto_b_masa_kg, false]];
    for (const [nombre, o, rotulo, masa, grande] of datos) {
      const cx = X(o.x_m), y = Y(o.y_m) - l;
      dibujarSprite(ctx, util, nombre, cx - l / 2, y, l, l, () => {
        ctx.fillStyle = grande ? pal.primario : pal.acento; ctx.beginPath(); ctx.arc(cx, y + l / 2, grande ? l / 2 : l / 3.2, 0, 6.3); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, cx + l / 2 + 8, y + l / 2 - 24, 150, 48, 10); ctx.fill();
      ctx.fillStyle = pal.texto; ctx.textAlign = 'left'; ctx.font = letra(17, 800); ctx.fillText(rotulo, cx + l / 2 + 18, y + l / 2 - 3);
      ctx.font = letra(15, 600); ctx.fillText(num(masa, 2) + ' kg', cx + l / 2 + 18, y + l / 2 + 16);
    }
    // panel de pregunta
    chip(ctx, 20, 10, ANCHO - 40, 92, pal);
    ctx.fillStyle = pal.primario; ctx.font = letra(15, 800); ctx.textAlign = 'left';
    ctx.fillText('PREDICCIÓN · ' + String(e.mundo).toUpperCase() + ' · g = ' + e.g_mostrado + ' m/s² · sin aire', 38, 34);
    ctx.fillStyle = pal.texto; ctx.font = letra(21, 700);
    parrafo(ctx, util, P.pregunta, 38, 62, ANCHO - 76, 26);

    if (e.etapa === 'predecir') {
      const rot = ['1 · ' + P.objeto_a_nombre, '2 · Los dos a la vez', '3 · ' + P.objeto_b_nombre];
      for (let i = 0; i < 3; i++) boton(ctx, BOTONES_PRED[i], rot[i], pal, e.seleccion === i);
    } else if (e.etapa === 'listo_soltar') {
      boton(ctx, BOTON_CENTRAL, '¡SOLTAR!', pal, true, 'Tecla Espacio o toca la pantalla');
    } else if (e.etapa === 'cayendo_prediccion') {
      chip(ctx, 330, 468, 300, 54, pal); ctx.fillStyle = pal.texto; ctx.font = letra(24, 800); ctx.textAlign = 'center';
      ctx.fillText('Tiempo: ' + num(e.cronometro_s, 2) + ' s', ANCHO / 2, 503);
    } else if (e.etapa === 'resultado_prediccion') {
      const ok = e.prediccion_correcta;
      ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 150, 150, 660, 236, 20); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ok ? '#22a559' : '#f59e0b'; ctx.stroke();
      ctx.fillStyle = ok ? '#15803d' : '#b45309'; ctx.font = letra(28, 800); ctx.textAlign = 'center'; ctx.fillText(ok ? '¡Predicción correcta!' : '¡Llegaron a la vez!', ANCHO / 2, 192);
      ctx.fillStyle = pal.texto; ctx.font = letra(19, 600); ctx.textAlign = 'left';
      parrafo(ctx, util, e.mensaje, 178, 226, 604, 25);
      boton(ctx, BOTON_CENTRAL, ok ? 'Continuar' : 'Probar otra vez', pal, true, 'Tecla Espacio o toca la pantalla');
    }
    ctx.restore();
    return;
  }

  // ── Niveles con carrito ──
  const n = spec.niveles[e.nivel - 1];
  const cX = X(e.carrito.x_m), cW = CARRITO_ANCHO * ppm, cH = CARRITO_ALTO * ppm, cTop = Y(CARRITO_ALTO);
  const l = CAJA_LADO * ppm, bx = X(e.caja.x_m) - l / 2, by = Y(e.caja.y_m) - l;
  const xCaja = X(n.caja_x_m), yColgada = Y(CARRITO_ALTO + n.altura_m);

  // regla de altura y soporte de la caja
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.moveTo(xCaja + l / 2 + 16, yColgada); ctx.lineTo(xCaja + l / 2 + 16, cTop); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, xCaja + l / 2 + 26, (yColgada + cTop) / 2 - 17, 84, 34, 10); ctx.fill();
  ctx.fillStyle = pal.texto; ctx.font = letra(18, 800); ctx.textAlign = 'center'; ctx.fillText(num(n.altura_m, 1) + ' m', xCaja + l / 2 + 68, (yColgada + cTop) / 2 + 6);
  ctx.fillStyle = pal.primario; rr(ctx, xCaja - 46, yColgada - l - 12, 92, 10, 5); ctx.fill();
  ctx.fillRect(xCaja - 3, 56, 6, yColgada - l - 12 - 56);

  // bandera de ayuda tras dos fallos: dónde debe estar el carrito al soltar
  if (e.fallos_nivel >= 2 && (e.etapa === 'apuntando' || e.etapa === 'cayendo' || e.etapa === 'resultado_intento')) {
    const xf = X(n.caja_x_m - n.carrito_velocidad_ms * tCaida(n.altura_m, n.g));
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(xf, SUELO_Y); ctx.lineTo(xf, SUELO_Y - 78); ctx.stroke();
    ctx.fillStyle = pal.acento; ctx.beginPath(); ctx.moveTo(xf, SUELO_Y - 78); ctx.lineTo(xf + 34, SUELO_Y - 66); ctx.lineTo(xf, SUELO_Y - 54); ctx.closePath(); ctx.fill();
  }

  // carrito
  dibujarSprite(ctx, util, 'carrito', cX - cW / 2, cTop, cW, cH, () => {
    ctx.fillStyle = pal.primario; rr(ctx, cX - cW / 2, cTop, cW, cH * 0.62, 8); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(cX - cW * 0.3, cTop + cH * 0.76, cH * 0.24, 0, 6.3); ctx.arc(cX + cW * 0.3, cTop + cH * 0.76, cH * 0.24, 0, 6.3); ctx.fill();
  });
  // caja
  dibujarSprite(ctx, util, 'caja', bx, by, l, l, () => {
    ctx.fillStyle = '#c98a3c'; rr(ctx, bx, by, l, l, 5); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a12'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 4, by + 4); ctx.lineTo(bx + l - 4, by + l - 4); ctx.moveTo(bx + l - 4, by + 4); ctx.lineTo(bx + 4, by + l - 4); ctx.stroke();
  });

  // datos del mundo (arriba a la izquierda) y marcador (arriba a la derecha)
  chip(ctx, 16, 10, 330, 46, pal);
  ctx.fillStyle = pal.texto; ctx.textAlign = 'left'; ctx.font = letra(20, 800);
  ctx.fillText(e.mundo + ' · g = ' + e.g_mostrado + ' m/s²', 32, 41);
  chip(ctx, ANCHO - 346, 10, 330, 46, pal);
  ctx.font = letra(17, 800); ctx.fillStyle = pal.texto; ctx.fillText('Aciertos', ANCHO - 332, 40);
  for (let i = 0; i < e.aciertos_necesarios; i++) {
    ctx.beginPath(); ctx.arc(ANCHO - 244 + i * 24, 33, 9, 0, 6.3); ctx.fillStyle = i < e.aciertos_nivel ? '#22a559' : '#d7dce5'; ctx.fill();
  }
  const restantes = e.intentos - e.intentos_usados;
  ctx.fillStyle = pal.texto; ctx.textAlign = 'right'; ctx.font = letra(15, 700); ctx.fillText('Quedan ' + restantes + (restantes === 1 ? ' caja' : ' cajas'), ANCHO - 30, 39);

  if (e.etapa === 'intro_nivel') {
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 150, 100, 660, 300, 20); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = pal.primario; ctx.stroke();
    ctx.fillStyle = pal.primario; ctx.font = letra(30, 800); ctx.textAlign = 'center'; ctx.fillText('Nivel ' + e.nivel + ' de ' + e.niveles + ': ' + e.mundo, ANCHO / 2, 146);
    ctx.fillStyle = pal.texto; ctx.font = letra(20, 600); ctx.textAlign = 'left';
    let y = parrafo(ctx, util, n.texto, 180, 184, 600, 27);
    ctx.font = letra(19, 800);
    y = parrafo(ctx, util, 'Gravedad: ' + e.g_mostrado + ' m/s². Altura de la caja: ' + num(n.altura_m, 1) + ' m.', 180, Math.max(y + 8, 280), 600, 26);
    parrafo(ctx, util, 'Necesitas ' + n.aciertos_necesarios + (n.aciertos_necesarios === 1 ? ' acierto' : ' aciertos') + '. Tienes ' + n.intentos + (n.intentos === 1 ? ' caja.' : ' cajas.'), 180, y + 2, 600, 26);
    boton(ctx, BOTON_CENTRAL, '¡Empezar!', pal, true, 'Tecla Espacio o toca la pantalla');
  } else if (e.etapa === 'apuntando') {
    boton(ctx, BOTON_CENTRAL, '¡SOLTAR!', pal, true, 'Tecla Espacio o toca la pantalla');
  } else {
    chip(ctx, 330, 468, 300, 54, pal); ctx.fillStyle = pal.texto; ctx.font = letra(23, 800); ctx.textAlign = 'center';
    ctx.fillText('Tiempo de caída: ' + num(e.cronometro_s, 2) + ' s', ANCHO / 2, 503);
  }
  if (e.etapa === 'resultado_intento' && e.ultimo) {
    const ok = e.ultimo.resultado === 'acierto';
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; rr(ctx, 140, 70, 600, 104, 18); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ok ? '#22a559' : '#f59e0b'; ctx.stroke();
    ctx.fillStyle = ok ? '#15803d' : '#b45309'; ctx.font = letra(18, 700); ctx.textAlign = 'left';
    parrafo(ctx, util, e.mensaje, 160, 98, 560, 23);
  }
  ctx.restore();
}

module.exports = { dibujar };
