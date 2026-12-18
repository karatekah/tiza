'use strict';
const { ANCHO, ALTO, FUENTE, limitar, suave, norm, lleno, R, prueba, preparar, opcionesDe, Z, rectHueco, rectTarjeta } = require('./shared');

// =====================================================================
//  DIBUJO (solo navegador). Lienzo lógico 960×540.
// =====================================================================
function trazoRedondo(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function lineasDe(ctx, str, anchoMax) {
  const lineas = [];
  String(str || '').split('\n').forEach((parrafo) => {
    let linea = '';
    parrafo.split(/\s+/).filter(Boolean).forEach((palabra) => {
      const prueba = linea ? linea + ' ' + palabra : palabra;
      if (linea && ctx.measureText(prueba).width > anchoMax) { lineas.push(linea); linea = palabra; } else linea = prueba;
    });
    if (linea) lineas.push(linea);
  });
  return lineas;
}
// Escribe texto con salto de línea y lo achica hasta que quepa en la caja. alinear: 'left' | 'center'.
function textoEnCaja(ctx, str, x, y, w, h, tam, color, o) {
  o = o || {};
  const peso = o.peso || '600', minimo = o.minimo || 12;
  let lineas = [], alto = 0;
  for (; tam >= minimo; tam -= 1) {
    ctx.font = peso + ' ' + tam + 'px ' + FUENTE;
    lineas = lineasDe(ctx, str, w); alto = tam * 1.22;
    if (lineas.length * alto <= h && lineas.every((l) => ctx.measureText(l).width <= w)) break;
  }
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = o.alinear === 'center' ? 'center' : 'left';
  const x0 = o.alinear === 'center' ? x + w / 2 : x;
  const y0 = o.arriba ? y + alto / 2 : y + (h - lineas.length * alto) / 2 + alto / 2;
  lineas.forEach((l, i) => ctx.fillText(l, x0, y0 + i * alto));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
function mezclar(a, b, p) {
  const h = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const A = h(a), B = h(b);
  return 'rgb(' + A.map((v, i) => R(v + (B[i] - v) * limitar(p, 0, 1))).join(',') + ')';
}
function imagen(util, nombre) {
  try {
    const im = util && typeof util.sprite === 'function' && nombre ? util.sprite(nombre) : null;
    if (im && im.complete !== false && im.naturalWidth !== 0) return im;
  } catch (e) { /* se usa el respaldo */ }
  return null;
}

// ----- formas de respaldo: planta de frijol continua, g de 0 (semilla) a 6 (vaina abierta con semillas nuevas) -----
const FORMAS = [['semilla', 0], ['raiz', 1], ['brote', 2], ['germin', 2], ['hoja', 3], ['planta', 3], ['flor', 4], ['vaina', 5], ['fruto', 5]];
function formaDe(etapa) {
  const txt = norm((etapa && etapa.sprite) || '') + ' ' + norm(etapa && etapa.id);
  for (const [clave, g] of FORMAS) if (txt.indexOf(clave) >= 0) return g;
  return null;
}
function frijolito(ctx, x, y, r, ang, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color || '#9b3b2f';
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.4, r * 0.5, r * 0.22, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function hoja(ctx, x, y, ang, largo, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(largo * 0.45, -largo * 0.48, largo, 0);
  ctx.quadraticCurveTo(largo * 0.45, largo * 0.48, 0, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = Math.max(1, largo * 0.04);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(largo * 0.85, 0); ctx.stroke();
  ctx.restore();
}
function florcita(ctx, x, y, r) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = i % 2 ? '#f3e5f5' : '#ffffff';
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ce93d8'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdd835'; ctx.beginPath(); ctx.arc(x, y, r * 0.26, 0, Math.PI * 2); ctx.fill();
}
function vaina(ctx, x, y, largo, ang, madurez) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = mezclar('#7cb342', '#d4a94e', madurez);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(largo * 0.18, largo * 0.5, 0, largo);
  ctx.quadraticCurveTo(-largo * 0.24, largo * 0.5, 0, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(-largo * 0.02, largo * (0.2 + i * 0.17), largo * 0.055, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
// cx: centro; sy: línea del suelo; u: unidad (lado/12); g: crecimiento continuo; t: segundos del juego (vaivén).
function plantaFrijol(ctx, cx, sy, u, g, t) {
  const seg = (a, b) => limitar((g - a) / (b - a), 0, 1);
  const ySem = sy + 1.25 * u;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // raíz: lo primero que sale
  const r1 = seg(0.1, 1), r2 = seg(1, 3);
  if (r1 > 0) {
    const largo = u * (1.1 * r1 + 1.25 * r2), y0 = ySem + 0.45 * u;
    ctx.strokeStyle = '#f7ecd0'; ctx.lineWidth = Math.max(1.5, u * 0.26);
    ctx.beginPath(); ctx.moveTo(cx, y0); ctx.quadraticCurveTo(cx - 0.35 * u, y0 + largo * 0.5, cx + 0.1 * u, y0 + largo); ctx.stroke();
    if (r2 > 0) {
      ctx.lineWidth = Math.max(1, u * 0.15);
      [[0.35, -1, 0.9], [0.55, 1, 1.0], [0.8, -1, 0.6]].forEach(([f, lado, l]) => {
        const yy = y0 + largo * f;
        ctx.beginPath(); ctx.moveTo(cx - 0.1 * u, yy); ctx.quadraticCurveTo(cx + lado * l * u * 0.6 * r2, yy + 0.1 * u, cx + lado * l * u * r2, yy + 0.45 * u * r2); ctx.stroke();
      });
    }
  }
  // tallo
  const H = u * (2.65 * seg(1, 2) + 3.4 * seg(2, 3) + 1.5 * seg(3, 4));
  const vaiven = Math.sin(t * 1.5) * 0.045 * u * (H / u);
  const cima = { x: cx + vaiven, y: ySem - H };
  const ctrl = { x: cx - 0.5 * u, y: ySem - H * 0.5 };
  const pt = (q) => ({
    x: (1 - q) * (1 - q) * cx + 2 * (1 - q) * q * ctrl.x + q * q * cima.x,
    y: (1 - q) * (1 - q) * ySem + 2 * (1 - q) * q * ctrl.y + q * q * cima.y
  });
  const seco = seg(4.7, 5.6);
  const verde = mezclar('#43a047', '#b9b24a', seco), verdeOsc = mezclar('#2e7d32', '#8d8a3a', seco);
  if (H > 0.05 * u) {
    ctx.strokeStyle = verdeOsc; ctx.lineWidth = Math.max(2, u * (0.3 + 0.12 * seg(2, 4)));
    ctx.beginPath(); ctx.moveTo(cx, ySem); ctx.quadraticCurveTo(ctrl.x, ctrl.y, cima.x, cima.y); ctx.stroke();
  }
  const enAltura = (alt) => pt(H > 0 ? limitar((alt * u) / H, 0, 1) : 0);
  // semilla y cotiledones (el frijol los saca de la tierra)
  if (g < 1.15) {
    frijolito(ctx, cx, ySem, u * 0.72, -0.25, '#9b3b2f');
  } else {
    const c = enAltura(2.65), abre = seg(1.6, 2.3), encoge = 1 - seg(2.4, 3.2);
    if (encoge > 0.02) {
      const rc = u * 0.62 * (0.55 + 0.45 * encoge);
      const tono = mezclar('#9b3b2f', '#c5d86d', seg(1.5, 2.2));
      [-1, 1].forEach((lado) => {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(lado * (0.15 + abre * 0.95));
        ctx.fillStyle = tono; ctx.beginPath(); ctx.ellipse(lado * rc * 0.5, -rc * 0.2, rc * 0.62, rc * 1.05, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }
  }
  // hojas
  const h1 = seg(2.05, 3);
  if (h1 > 0) {
    const p = enAltura(4.4);
    hoja(ctx, p.x, p.y, -0.35, 2.3 * u * h1, verde);
    hoja(ctx, p.x, p.y, Math.PI + 0.35, 2.3 * u * h1, verde);
  }
  const h2 = seg(2.6, 3.6);
  if (h2 > 0) {
    [-Math.PI / 2 - 0.75, -Math.PI / 2, -Math.PI / 2 + 0.75].forEach((a) => hoja(ctx, cima.x, cima.y, a, 1.7 * u * h2, mezclar('#66bb6a', '#c2bb55', seco)));
  }
  const h3 = seg(3, 4);
  if (h3 > 0) {
    const p = enAltura(5.9), q = enAltura(3.2);
    hoja(ctx, p.x, p.y, -0.15, 2.0 * u * h3, verde);
    hoja(ctx, p.x, p.y, Math.PI + 0.15, 2.0 * u * h3, verde);
    hoja(ctx, q.x, q.y, Math.PI - 0.2, 1.5 * u * h3, verde);
  }
  // flores → vainas
  const puntos = [[6.6, 1.25, -0.15], [5.2, -1.3, 0.2], [3.9, 1.35, -0.1]];
  const fl = seg(3.3, 4) * (1 - seg(4.15, 4.7)), va = seg(4.2, 5);
  puntos.forEach(([alt, lado, ang], i) => {
    const p = enAltura(alt), x = p.x + lado * u, y = p.y - 0.2 * u;
    if (fl > 0 || va > 0) {
      ctx.strokeStyle = verdeOsc; ctx.lineWidth = Math.max(1, u * 0.14);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x, y); ctx.stroke();
    }
    if (va > 0) vaina(ctx, x, y, 2.5 * u * va * (i === 0 ? 1 : 0.85), ang, seg(4.6, 5));
    if (fl > 0) florcita(ctx, x, y, 0.62 * u * fl);
  });
  // vaina madura que se abre: semillas nuevas
  const ab = seg(5.05, 6);
  if (ab > 0) {
    const p = enAltura(6.6), x = p.x + 1.25 * u, y = p.y - 0.2 * u;
    for (let i = 0; i < 4; i++) {
      const caida = suave(limitar(ab * 1.4 - i * 0.12, 0, 1));
      frijolito(ctx, x + (0.5 + i * 0.75) * u * caida, y + (0.6 + i * 0.5) * u + caida * (1.2 + i * 0.25) * u, u * 0.36 * (0.5 + 0.5 * caida), 0.4 * i, '#9b3b2f');
    }
  }
}
function medalla(ctx, x, y, w, h, numero, pal) {
  const r = Math.min(w, h) * 0.3;
  ctx.fillStyle = pal.primario; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 ' + R(r * 1.1) + 'px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(numero), x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

// Marco de una etapa: cielo y tierra (escenario «maceta») o panel liso. Devuelve la caja cuadrada del sprite y la línea del suelo.
function marco(ctx, pal, escenario, x, y, w, h, radio, margenSup) {
  const lado = Math.min(w, h - (margenSup || 0)), sx = x + (w - lado) / 2, sy = y + h - lado, suelo = sy + lado * (2 / 3);
  ctx.save(); trazoRedondo(ctx, x, y, w, h, radio); ctx.clip();
  if (escenario === 'liso') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
  } else {
    const cielo = ctx.createLinearGradient(0, y, 0, suelo);
    cielo.addColorStop(0, '#bfe6ff'); cielo.addColorStop(1, '#eaf7ff');
    ctx.fillStyle = cielo; ctx.fillRect(x, y, w, suelo - y);
    ctx.fillStyle = '#8d6748'; ctx.fillRect(x, suelo, w, y + h - suelo);
    ctx.fillStyle = '#6fbf4a'; ctx.fillRect(x, suelo - lado * 0.012, w, lado * 0.03);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(x + ((i * 97 + 31) % 100) / 100 * w, suelo + (((i * 53 + 17) % 100) / 100) * (y + h - suelo - 6) + 6, lado * 0.012 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
  return { lado, sx, sy, suelo, cx: x + w / 2 };
}
// Dibuja una vista (sprite SVG de la spec o forma de respaldo) dentro de la caja de un marco.
function vista(ctx, util, v, m, t, alfa, pal) {
  if (!v || alfa <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= limitar(alfa, 0, 1);
  const im = imagen(util, v.sprite);
  if (im) {
    const e = 0.9 + 0.1 * limitar(alfa, 0, 1); // crece un poco al aparecer, anclada al suelo
    const lado = m.lado * e;
    try { ctx.drawImage(im, m.cx - lado / 2, m.suelo - lado * (2 / 3), lado, lado); } catch (err) { /* imagen no dibujable */ }
  } else if (v.forma != null) {
    plantaFrijol(ctx, m.cx, m.suelo, m.lado / 12, v.forma, t);
  } else {
    medalla(ctx, m.sx, m.sy, m.lado, m.lado, v.numero, pal);
  }
  ctx.restore();
}
const cacheVistas = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
function vistasDe(spec) {
  if (cacheVistas && spec && cacheVistas.has(spec)) return cacheVistas.get(spec);
  const P = preparar(spec);
  const lista = P.ordenadas.map((e, i) => ({ id: e.id, sprite: e.sprite, forma: formaDe(e), numero: i + 1, nombre: e.nombre }));
  const ultima = lista[lista.length - 1];
  if (ultima) {
    const hayFinal = lleno(spec.sprite_final) && spec.arte && spec.arte.sprites && lleno(spec.arte.sprites[spec.sprite_final]);
    lista.push(hayFinal ? { id: '__final', sprite: spec.sprite_final, forma: ultima.forma != null ? ultima.forma + 1 : null, numero: ultima.numero, nombre: ultima.nombre }
      : { id: '__final', sprite: ultima.sprite, forma: ultima.forma != null ? ultima.forma + 1 : null, numero: ultima.numero, nombre: ultima.nombre });
  }
  const res = { P, lista };
  if (cacheVistas && spec) cacheVistas.set(spec, res);
  return res;
}

// ----- iconos de respaldo para las opciones -----
function gota(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath(); c.moveTo(x, y - r);
  c.bezierCurveTo(x + r * 0.95, y - r * 0.1, x + r * 0.8, y + r, x, y + r);
  c.bezierCurveTo(x - r * 0.8, y + r, x - r * 0.95, y - r * 0.1, x, y - r); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(x - r * 0.28, y + r * 0.25, r * 0.14, r * 0.3, 0.4, 0, Math.PI * 2); c.fill();
}
function sol(c, x, y, r, t) {
  c.strokeStyle = '#ffb300'; c.lineWidth = Math.max(2, r * 0.16); c.lineCap = 'round';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (t || 0) * 0.3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
  c.fillStyle = '#ffca28'; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fill();
}
function tachar(c, x, y, r) {
  c.strokeStyle = '#e53935'; c.lineWidth = Math.max(3, r * 0.22); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - r * 0.8, y - r * 0.8); c.lineTo(x + r * 0.8, y + r * 0.8); c.stroke();
}
const ICONOS = {
  agua(c, x, y, r) { gota(c, x, y, r * 0.9, '#29b6f6'); },
  exceso_agua(c, x, y, r) {
    c.fillStyle = '#81d4fa'; c.beginPath(); c.ellipse(x, y + r * 0.75, r, r * 0.28, 0, 0, Math.PI * 2); c.fill();
    gota(c, x - r * 0.55, y - r * 0.25, r * 0.5, '#29b6f6'); gota(c, x + r * 0.55, y - r * 0.25, r * 0.5, '#29b6f6'); gota(c, x, y + r * 0.05, r * 0.55, '#0288d1');
  },
  sin_agua(c, x, y, r) { gota(c, x, y, r * 0.85, '#b3e5fc'); tachar(c, x, y, r); },
  aire(c, x, y, r) {
    c.strokeStyle = '#78909c'; c.lineWidth = Math.max(2.5, r * 0.18); c.lineCap = 'round';
    [-0.5, 0, 0.5].forEach((d, i) => {
      const yy = y + d * r, x1 = x - r * 0.9, x2 = x + r * (i === 1 ? 0.75 : 0.45);
      c.beginPath(); c.moveTo(x1, yy); c.lineTo(x2, yy); c.arc(x2, yy - r * 0.2, r * 0.2, Math.PI / 2, -Math.PI * 0.75, true); c.stroke();
    });
  },
  temperatura(c, x, y, r) {
    c.fillStyle = '#eceff1'; trazoRedondo(c, x - r * 0.2, y - r, r * 0.4, r * 1.5, r * 0.2); c.fill();
    c.strokeStyle = '#90a4ae'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fb8c00'; c.fillRect(x - r * 0.08, y - r * 0.3, r * 0.16, r * 0.8);
    c.beginPath(); c.arc(x, y + r * 0.62, r * 0.36, 0, Math.PI * 2); c.fill();
  },
  frio(c, x, y, r) {
    c.strokeStyle = '#4fc3f7'; c.lineWidth = Math.max(2.5, r * 0.16); c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.9, y - Math.sin(a) * r * 0.9); c.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); c.stroke(); }
  },
  luz(c, x, y, r, t) { sol(c, x, y, r, t); },
  oscuridad(c, x, y, r) {
    c.fillStyle = '#37474f'; trazoRedondo(c, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.3); c.fill();
    c.fillStyle = '#fff59d'; c.beginPath(); c.arc(x, y, r * 0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#37474f'; c.beginPath(); c.arc(x + r * 0.25, y - r * 0.15, r * 0.45, 0, Math.PI * 2); c.fill();
  },
  semillas(c, x, y, r) { frijolito(c, x - r * 0.4, y - r * 0.3, r * 0.34, -0.4); frijolito(c, x + r * 0.45, y - r * 0.05, r * 0.34, 0.5); frijolito(c, x - r * 0.15, y + r * 0.5, r * 0.34, 0.1); },
  flor(c, x, y, r) { florcita(c, x, y, r * 0.85); },
  raiz(c, x, y, r) {
    c.strokeStyle = '#a1887f'; c.lineWidth = Math.max(2.5, r * 0.18); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - r * 0.9); c.lineTo(x, y + r * 0.9); c.moveTo(x, y - r * 0.2); c.lineTo(x - r * 0.6, y + r * 0.4); c.moveTo(x, y + r * 0.1); c.lineTo(x + r * 0.6, y + r * 0.7); c.stroke();
  },
  cortar(c, x, y, r) { florcita(c, x, y, r * 0.7); tachar(c, x, y, r); },
  nada(c, x, y, r) { c.strokeStyle = '#b0bec5'; c.lineWidth = Math.max(3, r * 0.2); c.setLineDash([r * 0.3, r * 0.3]); c.beginPath(); c.arc(x, y, r * 0.7, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
};
const ALIAS_ICONO = [['exceso', 'exceso_agua'], ['encharc', 'exceso_agua'], ['sin_agua', 'sin_agua'], ['sequ', 'sin_agua'], ['agua', 'agua'], ['riego', 'agua'], ['humed', 'agua'],
  ['aire', 'aire'], ['viento', 'aire'], ['oxigen', 'aire'], ['frio', 'frio'], ['hielo', 'frio'], ['temp', 'temperatura'], ['calor', 'temperatura'],
  ['oscur', 'oscuridad'], ['noche', 'oscuridad'], ['sombra', 'oscuridad'], ['sol', 'luz'], ['luz', 'luz'], ['semilla', 'semillas'], ['flor', 'flor'], ['raiz', 'raiz'],
  ['cort', 'cortar'], ['arranc', 'cortar'], ['nada', 'nada'], ['vacio', 'nada']];
function icono(ctx, util, nombre, x, y, r, t) {
  // Orden: icono propio con ese nombre exacto → sprite de la spec con ese nombre → icono propio por parecido.
  const n = norm(nombre);
  if (!n) return false;
  let f = ICONOS[n];
  if (!f) {
    const im = imagen(util, nombre);
    if (im) { try { ctx.drawImage(im, x - r, y - r, r * 2, r * 2); return true; } catch (e) { /* respaldo */ } }
    const a = ALIAS_ICONO.find(([clave]) => n.indexOf(clave) >= 0); f = a && ICONOS[a[1]];
  }
  if (!f) return false;
  ctx.save(); f(ctx, x, y, r, t); ctx.restore();
  return true;
}
function corazon(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.9); ctx.fill();
}
function insignia(ctx, x, y, r, numero, fondo, color) {
  ctx.fillStyle = fondo; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.font = '800 ' + R(r * 1.25) + 'px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(numero), x, y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
function palomita(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, r * 0.3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.6, y); ctx.lineTo(x - r * 0.15, y + r * 0.5); ctx.lineTo(x + r * 0.7, y - r * 0.5); ctx.stroke();
}

function dibujar(ctx, estado, spec, util) {
  if (!ctx || !estado) return;
  spec = spec || {};
  const pal = Object.assign({ fondo: '#eef7ee', primario: '#2e7d32', acento: '#fb8c00', texto: '#22313f' },
    (spec.arte && spec.arte.paleta) || {}, (util && util.paleta) || {});
  const { P, lista } = vistasDe(spec);
  const escenario = spec.escenario === 'liso' ? 'liso' : 'maceta';
  const t = estado.t || 0, N = P.ordenadas.length;
  const ents = estado.entidades || [];
  const sacudir = (id) => (estado.sacudida && estado.sacudida.id === id ? Math.sin(estado.sacudida.avance * Math.PI * 6) * 7 * (1 - estado.sacudida.avance) : 0);

  ctx.save();
  ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.fondo; ctx.fillRect(0, 0, ANCHO, ALTO);

  // ----- barra superior: fase, etapa y vidas -----
  ctx.fillStyle = pal.primario; ctx.fillRect(0, 0, ANCHO, Z.barra);
  const enCuidar = estado.modo === 'cuidar';
  const etapaAct = P.ordenadas[estado.etapa] || {};
  const tituloBarra = enCuidar ? P.textos.titulo_cuidar + '  ·  ' + (estado.etapa + 1) + ' de ' + N + ': ' + (etapaAct.nombre || '') : P.textos.titulo_ordenar;
  const vidasMax = P.max + 1, anchoVidas = vidasMax * 26 + 10;
  textoEnCaja(ctx, tituloBarra, 20, 0, ANCHO - 50 - anchoVidas, Z.barra, 24, '#ffffff', { peso: '800', minimo: 14 });
  for (let i = 0; i < vidasMax; i++) {
    const viva = i < estado.vidas;
    const late = viva && i === estado.vidas - 1 && estado.sacudida ? 1 + 0.25 * Math.sin(estado.sacudida.avance * Math.PI) : 1;
    corazon(ctx, ANCHO - 24 - (vidasMax - 1 - i) * 26, Z.barra / 2, 10 * late, viva ? '#ff5252' : 'rgba(255,255,255,0.28)');
  }

  if (enCuidar) {
    // ----- escena de la planta -----
    const E = Z.escena;
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; trazoRedondo(ctx, E.x + 3, E.y + 5, E.w, E.h, 22); ctx.fill();
    const m = marco(ctx, pal, escenario, E.x, E.y, E.w, E.h, 22, 46); // margen para la cinta del nombre
    ctx.save(); trazoRedondo(ctx, E.x, E.y, E.w, E.h, 22); ctx.clip();
    if (escenario === 'maceta') {
      // sol y nubes que se mueven con el tiempo del juego
      sol(ctx, E.x + E.w - 52, E.y + 50, 30, t);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      [[0, 44, 1], [210, 84, 0.7]].forEach(([dx, yy, e]) => {
        const x = E.x - 70 + ((t * 9 * e + dx) % (E.w + 140));
        ctx.beginPath(); ctx.arc(x, E.y + yy, 16 * e, 0, Math.PI * 2); ctx.arc(x + 20 * e, E.y + yy - 8 * e, 20 * e, 0, Math.PI * 2); ctx.arc(x + 42 * e, E.y + yy, 15 * e, 0, Math.PI * 2); ctx.fill();
      });
    }
    const v = limitar(estado.visual || 0, 0, lista.length - 1);
    const a = lista[Math.floor(v)], b = lista[Math.min(lista.length - 1, Math.floor(v) + 1)], f = v - Math.floor(v);
    const conImg = (x) => !!imagen(util, x && x.sprite);
    if (f > 0 && a && b && !conImg(a) && !conImg(b) && a.forma != null && b.forma != null) {
      plantaFrijol(ctx, m.cx, m.suelo, m.lado / 12, a.forma + (b.forma - a.forma) * f, t); // crecimiento continuo
    } else {
      vista(ctx, util, a, m, t, 1 - f, pal);
      if (f > 0) vista(ctx, util, b, m, t, f, pal);
    }
    if (estado.creciendo) { // destellos durante el crecimiento
      ctx.fillStyle = 'rgba(255,241,118,0.9)';
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + t * 2, rad = 60 + 50 * f + (i % 2) * 22;
        ctx.beginPath(); ctx.arc(m.cx + Math.cos(ang) * rad, m.suelo - 50 + Math.sin(ang) * rad * 0.7, 4 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = pal.primario; ctx.lineWidth = 4; trazoRedondo(ctx, E.x, E.y, E.w, E.h, 22); ctx.stroke();
    // cinta con el nombre de la etapa y avance
    const nombreVista = (lista[Math.round(v)] || a || {}).nombre || '';
    ctx.fillStyle = 'rgba(255,255,255,0.94)'; trazoRedondo(ctx, E.x + 12, E.y + 12, 190, 38, 19); ctx.fill();
    textoEnCaja(ctx, nombreVista, E.x + 24, E.y + 12, 166, 38, 22, pal.texto, { peso: '800', minimo: 13 });
    for (let i = 0; i < N; i++) {
      const hecho = i < estado.etapa || (estado.modo !== 'cuidar');
      ctx.fillStyle = i === estado.etapa ? pal.acento : hecho ? '#ffffff' : 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.arc(E.x + E.w / 2 - (N - 1) * 11 + i * 22, E.y + E.h - 16, i === estado.etapa ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    }

    // ----- pregunta y opciones -----
    textoEnCaja(ctx, etapaAct.pregunta || '', Z.panel.x + 4, Z.panel.y, Z.panel.w - 8, 64, 25, pal.texto, { peso: '800', minimo: 15 });
    const ops = opcionesDe(etapaAct);
    ents.filter((e) => e.tipo === 'boton').forEach((e) => {
      const o = ops[e.indice]; if (!o) return;
      const hecha = !e.activa, enCursor = estado.cursor === e.indice && estado.fase === 'jugando';
      const x = e.x + sacudir(e.id), y = e.y;
      const mal = estado.sacudida && estado.sacudida.id === e.id;
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; trazoRedondo(ctx, x + 2, y + 4, e.w, e.h, 16); ctx.fill();
      ctx.fillStyle = hecha ? '#dff3df' : mal ? '#ffe3e0' : '#ffffff'; trazoRedondo(ctx, x, y, e.w, e.h, 16); ctx.fill();
      ctx.lineWidth = enCursor ? 5 + Math.sin(t * 5) : 3;
      ctx.strokeStyle = hecha ? '#43a047' : mal ? '#e53935' : enCursor ? pal.acento : '#b9c4cc';
      trazoRedondo(ctx, x, y, e.w, e.h, 16); ctx.stroke();
      insignia(ctx, x + 22, y + e.h / 2, 13, e.indice + 1, hecha ? '#43a047' : pal.primario, '#ffffff');
      const rIcono = Math.min(24, e.h * 0.3);
      const hayIcono = icono(ctx, util, o.icono || o.id, x + 42 + rIcono, y + e.h / 2, rIcono, t);
      const xt = x + 42 + (hayIcono ? rIcono * 2 + 10 : 4);
      textoEnCaja(ctx, o.texto || '', xt, y + 6, e.x + e.w - 38 - (xt - sacudir(e.id)), e.h - 12, 21, pal.texto, { peso: '700', minimo: 12 });
      if (hecha) palomita(ctx, x + e.w - 22, y + e.h / 2, 11, '#2e7d32');
    });
  } else {
    // ----- fase de ordenar -----
    const siguiente = estado.colocadas.length;
    textoEnCaja(ctx, '1 → ' + N, 20, 62, 160, 26, 17, pal.texto, { peso: '700' });
    const dibujarTarjeta = (r, v, numero, resaltado, color) => {
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; trazoRedondo(ctx, r.x + 2, r.y + 4, r.w, r.h, 14); ctx.fill();
      ctx.fillStyle = '#ffffff'; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      const altoImg = r.h - 34;
      const m = marco(ctx, pal, escenario, r.x + 5, r.y + 5, r.w - 10, altoImg - 5, 10);
      ctx.save(); trazoRedondo(ctx, r.x + 5, r.y + 5, r.w - 10, altoImg - 5, 10); ctx.clip();
      vista(ctx, util, v, m, 0, 1, pal); ctx.restore();
      textoEnCaja(ctx, v.nombre || '', r.x + 6, r.y + altoImg, r.w - 12, 32, 17, pal.texto, { peso: '800', alinear: 'center', minimo: 10 });
      ctx.lineWidth = resaltado ? 5 + Math.sin(t * 5) : 3; ctx.strokeStyle = color;
      trazoRedondo(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
      if (numero != null) insignia(ctx, r.x + 17, r.y + 17, 12, numero, color === '#b9c4cc' ? pal.primario : color, '#ffffff');
    };
    const vistaPorId = {}; lista.forEach((v) => { vistaPorId[v.id] = v; });
    // huecos
    ents.filter((e) => e.tipo === 'hueco').forEach((e) => {
      const idPuesto = estado.colocadas[e.indice];
      const enVuelo = estado.vuelo && estado.vuelo.puesto === e.indice;
      if (idPuesto != null && !enVuelo) {
        dibujarTarjeta(e, vistaPorId[idPuesto], e.indice + 1, false, '#43a047');
      } else {
        const toca = e.indice === siguiente && estado.fase === 'jugando';
        ctx.fillStyle = toca ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)'; trazoRedondo(ctx, e.x, e.y, e.w, e.h, 14); ctx.fill();
        ctx.setLineDash([9, 7]); ctx.lineWidth = toca ? 4 : 2.5; ctx.strokeStyle = toca ? pal.acento : '#9fb0bb';
        trazoRedondo(ctx, e.x, e.y, e.w, e.h, 14); ctx.stroke(); ctx.setLineDash([]);
        insignia(ctx, e.x + e.w / 2, e.y + e.h / 2, toca ? 24 + Math.sin(t * 4) * 2 : 20, e.indice + 1, toca ? pal.acento : '#c3ced6', '#ffffff');
      }
      if (e.indice < N - 1) { // flecha entre huecos
        ctx.fillStyle = pal.primario; const xf = e.x + e.w + 5, yf = e.y + e.h / 2;
        ctx.beginPath(); ctx.moveTo(xf - 4, yf - 7); ctx.lineTo(xf + 4, yf); ctx.lineTo(xf - 4, yf + 7); ctx.fill();
      }
    });
    // tarjetas por colocar
    if (estado.fase !== 'ganado' && siguiente < N) {
      textoEnCaja(ctx, P.textos.instruccion_ordenar, 20, 232, 920, 28, 19, pal.texto, { peso: '700', alinear: 'center', minimo: 12 });
    }
    ents.filter((e) => e.tipo === 'boton').forEach((e) => {
      const id = e.id.slice('tarjeta:'.length);
      const r = { x: e.x + sacudir(e.id), y: e.y, w: e.w, h: e.h };
      const mal = estado.sacudida && estado.sacudida.id === e.id;
      const enCursor = estado.cursor === e.indice && estado.fase === 'jugando';
      dibujarTarjeta(r, vistaPorId[id], e.indice + 1, enCursor, mal ? '#e53935' : enCursor ? pal.acento : '#b9c4cc');
    });
    // tarjeta en vuelo hacia su hueco (interpolada con el avance que publica el estado)
    if (estado.vuelo) {
      const de = rectTarjeta(N, estado.vuelo.indice), a = rectHueco(N, estado.vuelo.puesto), p = suave(estado.vuelo.avance);
      const r = { x: de.x + (a.x - de.x) * p, y: de.y + (a.y - de.y) * p - Math.sin(p * Math.PI) * 18, w: de.w + (a.w - de.w) * p, h: de.h + (a.h - de.h) * p };
      dibujarTarjeta(r, vistaPorId[estado.vuelo.id], estado.vuelo.puesto + 1, false, '#43a047');
    }
    // al terminar: la vista final (semillas nuevas) en el centro
    if (siguiente >= N && !estado.vuelo && lista.length) {
      const r = { x: ANCHO / 2 - 75, y: 256, w: 150, h: 150 };
      ctx.fillStyle = '#ffffff'; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      const m = marco(ctx, pal, escenario, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 12);
      ctx.save(); trazoRedondo(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 12); ctx.clip();
      vista(ctx, util, lista[lista.length - 1], m, t, 1, pal); ctx.restore();
      ctx.lineWidth = 4 + Math.sin(t * 4); ctx.strokeStyle = pal.acento; trazoRedondo(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
    }
  }

  // ----- panel de mensaje (retroalimentación) -----
  const Mz = Z.mensaje;
  const tono = estado.fase === 'perdido' ? 'error' : estado.tono;
  const colores = tono === 'error' ? ['#fff1ee', '#e53935'] : tono === 'acierto' ? ['#eefbea', '#43a047'] : ['#ffffff', pal.primario];
  ctx.fillStyle = 'rgba(0,0,0,0.10)'; trazoRedondo(ctx, Mz.x + 2, Mz.y + 4, Mz.w, Mz.h, 18); ctx.fill();
  ctx.fillStyle = colores[0]; trazoRedondo(ctx, Mz.x, Mz.y, Mz.w, Mz.h, 18); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = colores[1]; trazoRedondo(ctx, Mz.x, Mz.y, Mz.w, Mz.h, 18); ctx.stroke();
  const cxI = Mz.x + 46, cyI = Mz.y + Mz.h / 2;
  ctx.fillStyle = colores[1]; ctx.beginPath(); ctx.arc(cxI, cyI, 24, 0, Math.PI * 2); ctx.fill();
  if (tono === 'acierto') palomita(ctx, cxI, cyI, 15, '#ffffff');
  else if (tono === 'error') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cxI - 9, cyI - 9); ctx.lineTo(cxI + 9, cyI + 9); ctx.moveTo(cxI + 9, cyI - 9); ctx.lineTo(cxI - 9, cyI + 9); ctx.stroke(); }
  else { ctx.fillStyle = '#ffffff'; ctx.font = '800 30px ' + FUENTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('i', cxI, cyI + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
  let mensaje = estado.mensaje || '';
  if (estado.fase === 'perdido' && estado.ultima_retro) mensaje = estado.ultima_retro + ' ' + mensaje;
  textoEnCaja(ctx, mensaje, Mz.x + 86, Mz.y + 8, Mz.w - 104, Mz.h - 16, 23, pal.texto, { peso: '700', minimo: 13 });
  ctx.restore();
}

module.exports = { dibujar };
