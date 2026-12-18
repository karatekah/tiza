/* Tiza — pantalla del docente.
   Lee la API del contrato (docs/CONTRATO.md) y pinta lo que llega, tal cual.
   Regla: todo texto del servidor entra con textContent; nunca innerHTML con datos. */
'use strict';
(function () {
  const INTERVALO_MS = 1500;
  const NUM = new Intl.NumberFormat('es', { maximumFractionDigits: 3 });
  const NUM1 = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

  // Etiquetas fijas de la interfaz para los valores de `etapa` y `tipo` del contrato.
  const ETAPAS = [
    ['planificar', 'Planificar'], ['disenar', 'Diseñar'], ['simular', 'Simular'], ['empaquetar', 'Empaquetar'],
    ['probar', 'Probar'], ['evaluar', 'Evaluar'], ['decidir', 'Decidir'], ['reparar', 'Reparar'],
    ['publicar', 'Publicar'], ['verificar', 'Verificar']
  ];
  const ROL = {
    planificar: 'Planificador', disenar: 'Diseñador', simular: 'Simulador con bot', empaquetar: 'Empaquetador',
    probar: 'Probador en navegador', evaluar: 'Evaluador', decidir: 'Decisión', reparar: 'Reparación',
    publicar: 'Publicación', verificar: 'Verificación de entrega', listo: 'Listo', error: 'Error'
  };
  // Título corto para el docente por etapa; debajo va el `texto_docente` real del servidor.
  const ETAPA_DOCENTE = {
    planificar: 'Preparando el reto', disenar: 'Construyendo el juego', simular: 'Probando el juego',
    empaquetar: 'Armando el archivo del juego', probar: 'Probando el juego en un navegador', evaluar: 'Revisando el contenido',
    decidir: 'Decidiendo el siguiente paso', reparar: 'Corrigiendo un detalle', publicar: 'Publicando',
    verificar: 'Comprobando la entrega', listo: '¡Tu juego está listo!', error: 'No se pudo terminar este juego'
  };
  const TIPO = {
    contrato: 'Contrato pedagógico', spec: 'Especificación del juego', informe: 'Informe de pruebas',
    hallazgos: 'Hallazgos del evaluador', decision: 'Decisión', publicacion: 'Publicación'
  };
  const CLAVES = {
    objetivo: 'Objetivo', objetivo_aprendizaje: 'Objetivo de aprendizaje', grado: 'Grado', mecanica: 'Mecánica',
    por_que: 'Por qué', por_que_mecanica: 'Por qué esta mecánica', justificacion: 'Justificación', controles: 'Controles',
    condicion_victoria: 'Condición de victoria', hoja_datos: 'Hoja de datos', ideas_erroneas: 'Ideas erróneas a evitar',
    pruebas: 'Pruebas', titulo: 'Título', instrucciones: 'Instrucciones', mensajes: 'Mensajes', fuentes: 'Fuentes',
    url: 'Enlace', url_jugar: 'Enlace para jugar', url_descarga: 'Enlace de descarga', modo: 'Modo', ms: 'Duración (ms)',
    intento: 'Intento', intentos: 'Intentos', decision: 'Decisión', motivo: 'Motivo', resumen: 'Resumen',
    mediciones: 'Mediciones', capturas: 'Capturas', qr_data_url: 'Código QR', descripcion: 'Descripción',
    bloqueante: 'Bloqueante', gravedad: 'Gravedad', categoria: 'Categoría', evidencia: 'Evidencia', sugerencia: 'Sugerencia',
    dato: 'Dato', valor: 'Valor', fuente: 'Fuente', id: 'Id', pasa: 'Pasa', esperado: 'Esperado', medido: 'Medido',
    detalle: 'Detalle', bytes: 'Tamaño (bytes)', proveedor: 'Proveedor', modelo: 'Modelo', uso: 'Uso del modelo',
    entrada: 'Entrada', salida: 'Salida', errores_consola: 'Errores de consola', erroresConsola: 'Errores de consola',
    textoVisible: 'Texto visible', pruebas_fallidas: 'Pruebas fallidas', respaldo: 'Respaldo', nota: 'Nota'
  };

  const $ = (sel) => document.querySelector(sel);

  // ───────── utilidades de DOM (seguras) ─────────
  function el(etiqueta, props, ...hijos) {
    const n = document.createElement(etiqueta);
    if (props) {
      if (props.clase) n.className = props.clase;
      if (props.texto !== undefined && props.texto !== null) n.textContent = String(props.texto);
      if (props.attrs) for (const k of Object.keys(props.attrs)) n.setAttribute(k, props.attrs[k]);
    }
    for (const h of hijos) {
      if (h === null || h === undefined || h === false) continue;
      n.appendChild(typeof h === 'string' ? document.createTextNode(h) : h);
    }
    return n;
  }
  const ICONOS = {
    check: 'M4.500 10.500l3.500 3.500 7.500-8',
    equis: 'M5.500 5.500l9 9M14.500 5.500l-9 9',
    giro: 'M10 3.500a6.500 6.500 0 1 0 6.500 6.500',
    llave: 'M12.500 3.500a4 4 0 0 0-3.800 5.300L3.500 14v2.500H6l5.200-5.200a4 4 0 0 0 5.300-3.800l-2.500 2.500-2-2 2.500-2.500a4 4 0 0 0-2-.500Z',
    hoja: 'M5.500 3.500h6l3 3v10h-9zM11.500 3.500v3h3M7.500 10h5M7.500 13h5',
    pieza: 'M4 4h5v3a1.500 1.500 0 1 0 3 0V4h4v5h-2a1.500 1.500 0 1 0 0 3h2v4H4z',
    lupa: 'M9 3.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM13 13l3.500 3.500',
    lista: 'M4 5.500h1M8 5.500h8M4 10h1M8 10h8M4 14.500h1M8 14.500h8',
    rumbo: 'M10 3.500v13M10 5h5.500l-1.500 2 1.500 2H10M10 9H4.500L6 11l-1.500 2H10',
    nube: 'M6 15.500a3.500 3.500 0 0 1-.500-7 4.500 4.500 0 0 1 8.700-1A4 4 0 0 1 14 15.500M10 17v-6M7.500 13l2.500-2.500 2.500 2.500',
    jugar: 'M7 4.500v11l9-5.500z',
    bajar: 'M10 3.500v9M6 9l4 4 4-4M4 16.500h12',
    punto: 'M10 9.500a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z'
  };
  function icono(nombre, relleno) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICONOS[nombre] || ICONOS.punto);
    p.setAttribute('fill', relleno ? 'currentColor' : 'none');
    p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8');
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p);
    return s;
  }

  // ───────── utilidades de datos ─────────
  const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const esEscalar = (v) => v === null || v === undefined || typeof v !== 'object';
  function etiquetaClave(k) {
    if (CLAVES[k]) return CLAVES[k];
    const t = String(k).replace(/_/g, ' ').replace(/([a-záéíóúñ])([A-Z])/g, '$1 $2').toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function textoValor(v) {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'sí' : 'no';
    if (typeof v === 'number') return Number.isFinite(v) ? NUM.format(v) : String(v);
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  // Solo enlaces http(s) o rutas del mismo sitio.
  function urlSegura(u) {
    if (typeof u !== 'string' || !u) return null;
    if (u.startsWith('/') && !u.startsWith('//')) return u;
    try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : null; } catch (e) { return null; }
  }
  const esImagenDatos = (u) => typeof u === 'string' && /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(u);
  const esCaptura = u => typeof u === 'string' && u.startsWith('data:image/png;base64,');
  const pareceImagen = (u) => esCaptura(u) || (typeof u === 'string' && /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(u) && !!urlSegura(u));
  function esPrueba(o) { return esObjeto(o) && 'id' in o && typeof o.pasa === 'boolean'; }
  function esListaPruebas(a) { return Array.isArray(a) && a.length > 0 && a.every(esPrueba); }
  function segundos(s) {
    if (!Number.isFinite(s)) return '';
    if (s < 60) return NUM1.format(Math.max(0, s)) + ' s';
    const m = Math.floor(s / 60), r = Math.round(s - m * 60);
    return m + ' min ' + String(r).padStart(2, '0') + ' s';
  }
  function instante(t) {
    if (typeof t === 'number' && Number.isFinite(t)) return t;
    if (typeof t === 'string') { const n = Date.parse(t); return Number.isNaN(n) ? null : n; }
    return null;
  }
  // `t` puede ser fecha (ISO o ms de época) o tiempo relativo (s o ms): se muestra como «+N s» desde el inicio.
  function etiquetaTiempo(ev, eventos) {
    const v = instante(ev.t);
    if (v === null) return '';
    if (v > 1e11) { const base = instante(eventos[0] && eventos[0].t); return base === null ? '' : '+' + segundos((v - base) / 1000); }
    let max = 0; for (const e of eventos) { const x = instante(e.t); if (x !== null && x > max) max = x; }
    return '+' + segundos(max > 1000 ? v / 1000 : v);
  }

  // ───────── render genérico: muestra lo que llegó, sin inventar ─────────
  function enlace(u, texto) {
    return el('a', { texto: texto || u, attrs: { href: u, target: '_blank', rel: 'noopener noreferrer' } });
  }
  function plegable(titulo, construir, abierto) {
    const d = el('details', { clase: 'plegable' }, el('summary', { texto: titulo }));
    let hecho = false;
    const llenar = () => { if (!hecho) { hecho = true; d.appendChild(construir()); } };
    if (abierto) { d.open = true; llenar(); }
    d.addEventListener('toggle', () => { if (d.open) llenar(); });
    return d;
  }
  function bloqueJson(datos, titulo) {
    return plegable(titulo || 'Ver datos completos (JSON)', () => {
      let t; try { t = JSON.stringify(datos, null, 2); } catch (e) { t = String(datos); }
      return el('pre', { clase: 'json', texto: t });
    });
  }
  function tablaGenerica(filas) {
    const claves = [];
    for (const f of filas) for (const k of Object.keys(f)) if (!claves.includes(k)) claves.push(k);
    const cab = el('tr', null, ...claves.map((k) => el('th', { texto: etiquetaClave(k) })));
    const cuerpo = el('tbody', null, ...filas.map((f) => el('tr', null, ...claves.map((k) => {
      const td = el('td');
      const u = typeof f[k] === 'string' && /^https?:\/\//.test(f[k]) ? urlSegura(f[k]) : null;
      if (u) { const a = enlace(u, new URL(u).hostname.replace(/^www\./, '')); a.title = f[k]; a.className = 'enlace-corto'; td.appendChild(a); }
      else td.appendChild(valorNodo(f[k], 3));
      return td;
    }))));
    return el('div', { clase: 'tabla-envoltura' }, el('table', null, el('thead', null, cab), cuerpo));
  }
  function valorNodo(v, prof) {
    prof = prof || 0;
    if (v === null || v === undefined || v === '') return el('span', { texto: '—' });
    if (typeof v === 'string') {
      if (esImagenDatos(v)) return el('img', { clase: 'qr-chico', attrs: { src: v, alt: 'Imagen enviada por el servidor' } });
      const u = /^(https?:\/\/|\/(juegos|salidas)\/)/.test(v) ? urlSegura(v) : null;
      if (u) return enlace(u, v);
      if (v.length > 320) return plegable('Ver texto (' + NUM.format(v.length) + ' caracteres)', () => el('pre', { clase: 'json', texto: v }));
      return el('span', { texto: v });
    }
    if (esEscalar(v)) return el('span', { clase: typeof v === 'number' ? 'valor' : '', texto: textoValor(v) });
    if (Array.isArray(v)) {
      if (v.length === 0) return el('span', { texto: '(lista vacía)' });
      if (esListaPruebas(v)) return tablaPruebas(v, null);
      if (v.every(esEscalar)) {
        if (v.every(pareceImagen)) return miniaturas(v);
        return el('ul', { clase: 'lista-simple' }, ...v.map((x) => { const li = el('li'); li.appendChild(valorNodo(x, prof + 1)); return li; }));
      }
      if (v.every((x) => esObjeto(x) && Object.values(x).every(esEscalar)) && prof < 3) return tablaGenerica(v);
      return bloqueJson(v, 'Ver lista (' + v.length + ')');
    }
    if (prof >= 2) return bloqueJson(v, 'Ver detalle');
    return camposNodo(v, null, prof + 1);
  }
  function camposNodo(obj, omitir, prof) {
    const dl = el('dl', { clase: 'campos' });
    for (const k of Object.keys(obj)) {
      if (omitir && omitir.includes(k)) continue;
      dl.appendChild(el('dt', { texto: etiquetaClave(k) }));
      const dd = el('dd'); dd.appendChild(valorNodo(obj[k], prof || 0)); dl.appendChild(dd);
    }
    return dl.childNodes.length ? dl : null;
  }
  function miniaturas(urls) {
    const cont = el('div', { clase: 'miniaturas' });
    urls.forEach((u, i) => {
      let s = urlSegura(u);
      if (esCaptura(u)) {
        const bytes = Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
        s = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
        E.capturas.push(s);
      }
      if (!s) return;
      cont.appendChild(el('a', { attrs: { href: s, target: '_blank', rel: 'noopener noreferrer' } },
        el('img', { attrs: { src: s, alt: 'Captura ' + (i + 1) + ' del juego' } })));
    });
    return cont;
  }

  // ───────── tabla de pruebas ─────────
  // `previas`: Map id → {pasa, medido} de informes anteriores del mismo pedido (para marcar rojo → verde).
  function tablaPruebas(pruebas, previas) {
    const cab = el('tr', null, ...['Prueba', 'Bloqueante', 'Esperado', 'Medido', 'Resultado'].map((t) => el('th', { texto: t })));
    const cuerpo = el('tbody');
    for (const p of pruebas) {
      const antes = previas ? previas.get(String(p.id)) : null;
      const corregida = p.pasa && antes && antes.pasa === false;
      const tr = el('tr', { clase: p.pasa ? (corregida ? 'corregida' : 'pasa') : 'falla' });
      const c1 = el('td', null, el('span', { clase: 'prueba-id', texto: textoValor(p.id) }));
      if (p.detalle !== undefined && p.detalle !== null && p.detalle !== '') c1.appendChild(el('span', { clase: 'prueba-detalle', texto: textoValor(p.detalle) }));
      const c2 = el('td', { attrs: { 'data-rotulo': 'Bloqueante' } });
      if (typeof p.bloqueante === 'boolean') c2.appendChild(el('span', { clase: 'chip' + (p.bloqueante ? ' acento' : ''), texto: p.bloqueante ? 'Sí' : 'No' }));
      else c2.textContent = '—';
      const c3 = el('td', { clase: 'num', texto: textoValor(p.esperado), attrs: { 'data-rotulo': 'Esperado' } });
      const c4 = el('td', { clase: 'num', texto: textoValor(p.medido), attrs: { 'data-rotulo': 'Medido' } });
      const v = el('span', { clase: 'veredicto ' + (p.pasa ? 'pasa' : 'falla') }, icono(p.pasa ? 'check' : 'equis'), p.pasa ? 'Verde' : 'Rojo');
      const c5 = el('td', null, v);
      if (corregida) {
        c5.appendChild(el('span', { clase: 'prueba-antes' }, 'Corregida. Antes en rojo: ', el('s', { texto: textoValor(antes.medido) })));
      }
      tr.append(c1, c2, c3, c4, c5);
      cuerpo.appendChild(tr);
    }
    return el('div', { clase: 'tabla-envoltura' }, el('table', { clase: 'pruebas' }, el('thead', null, cab), cuerpo));
  }
  // Busca listas de pruebas dentro de `datos` (directas o un nivel adentro).
  function gruposDePruebas(datos) {
    const grupos = [];
    if (esListaPruebas(datos)) { grupos.push({ clave: null, pruebas: datos }); return grupos; }
    if (!esObjeto(datos)) return grupos;
    for (const k of Object.keys(datos)) {
      const v = datos[k];
      if (esListaPruebas(v)) grupos.push({ clave: k, ruta: [k], pruebas: v });
      else if (esObjeto(v)) for (const k2 of Object.keys(v)) if (esListaPruebas(v[k2])) grupos.push({ clave: k, ruta: [k, k2], pruebas: v[k2] });
    }
    return grupos;
  }

  // ───────── tarjetas del registro, por `tipo` ─────────
  function marcoTarjeta(ev, eventos, iconoNombre, clase) {
    const hora = el('span', { clase: 'hora' });
    E.horas.push([hora, ev]);
    const titulos = el('div', { clase: 'tarjeta-titulos' },
      el('span', { clase: 'rol', texto: ROL[ev.etapa] || textoValor(ev.etapa) }),
      el('h3', { texto: TIPO[ev.tipo] || textoValor(ev.tipo) }));
    const cabecera = el('header', { clase: 'tarjeta-cabecera' }, el('span', { clase: 'tarjeta-icono' }, icono(iconoNombre)), titulos);
    const cuerpo = el('div', { clase: 'tarjeta-cuerpo' });
    const art = el('article', { clase: 'tarjeta' + (clase ? ' ' + clase : '') + (ev.etapa === 'reparar' ? ' reparar' : '') }, cabecera, cuerpo);
    return { art, cabecera, cuerpo, hora };
  }
  function chipIntento(d) {
    return (esObjeto(d) && (typeof d.intento === 'number' || typeof d.intento === 'string')) ? el('span', { clase: 'chip', texto: 'Intento ' + d.intento }) : null;
  }
  function primera(obj, claves) { for (const k of claves) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return k; return null; }

  function tarjetaContrato(ev, eventos) {
    const m = marcoTarjeta(ev, eventos, 'hoja');
    const d = ev.datos;
    const c = esObjeto(d) && esObjeto(d.contrato) ? d.contrato : d;
    if (!esObjeto(c)) { m.cuerpo.appendChild(valorNodo(d)); m.cabecera.appendChild(m.hora); return m.art; }
    const usadas = [];
    const kObj = primera(c, ['objetivo_aprendizaje', 'objetivo']);
    const kPor = primera(c, ['por_que_mecanica', 'por_que', 'justificacion', 'razon']);
    const kHoja = primera(c, ['hoja_datos', 'hoja_de_datos', 'hoja', 'fuentes']);
    const chips = el('div', { clase: 'fila-chips' });
    if (typeof c.grado === 'string' || typeof c.grado === 'number') { chips.appendChild(el('span', { clase: 'chip', texto: c.grado })); usadas.push('grado'); }
    if (typeof c.mecanica === 'string') { chips.appendChild(el('span', { clase: 'chip acento', texto: 'Mecánica: ' + c.mecanica })); usadas.push('mecanica'); }
    if (chips.childNodes.length) m.cabecera.appendChild(chips);
    if (kObj && typeof c[kObj] === 'string') { m.cuerpo.appendChild(el('div', null, el('p', { clase: 'subtitulo', texto: etiquetaClave(kObj) }), el('p', { clase: 'destacado', texto: c[kObj] }))); usadas.push(kObj); }
    if (kPor && typeof c[kPor] === 'string') { m.cuerpo.appendChild(el('div', null, el('p', { clase: 'subtitulo', texto: 'Por qué esta mecánica' }), el('p', { texto: c[kPor] }))); usadas.push(kPor); }
    if (kHoja) { const b = el('div', null, el('p', { clase: 'subtitulo', texto: 'Hoja de datos y fuentes' })); b.appendChild(valorNodo(c[kHoja], 1)); m.cuerpo.appendChild(b); usadas.push(kHoja); }
    const resto = camposNodo(c, usadas, 1);
    if (resto) m.cuerpo.appendChild(plegable('Resto del contrato (' + (Object.keys(c).length - usadas.length) + ' campos)', () => resto));
    m.cuerpo.appendChild(bloqueJson(d, 'Ver contrato completo (JSON)'));
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function tarjetaSpec(ev, eventos) {
    const m = marcoTarjeta(ev, eventos, 'pieza');
    const d = ev.datos;
    const s = esObjeto(d) && esObjeto(d.spec) ? d.spec : d;
    const ci = chipIntento(d); if (ci) m.cabecera.appendChild(ci);
    if (!esObjeto(s)) { m.cuerpo.appendChild(valorNodo(d)); m.cabecera.appendChild(m.hora); return m.art; }
    const usadas = ['arte'];
    if (typeof s.titulo === 'string' && s.titulo) { m.cuerpo.appendChild(el('p', { clase: 'destacado', texto: s.titulo })); usadas.push('titulo'); }
    const chips = el('div', { clase: 'fila-chips' });
    if (typeof s.mecanica === 'string') { chips.appendChild(el('span', { clase: 'chip acento', texto: 'Mecánica: ' + s.mecanica })); usadas.push('mecanica'); }
    if (typeof s.grado === 'string') { chips.appendChild(el('span', { clase: 'chip', texto: s.grado })); usadas.push('grado'); }
    if (chips.childNodes.length) m.cuerpo.appendChild(chips);
    const basicos = {};
    for (const k of ['objetivo', 'instrucciones']) if (typeof s[k] === 'string' && s[k]) { basicos[k] = s[k]; usadas.push(k); }
    const nb = camposNodo(basicos, null, 1); if (nb) m.cuerpo.appendChild(nb);
    // Arte: paleta y dibujos SVG escritos por el agente (se muestran como imagen, sin ejecutar nada).
    const arte = esObjeto(s.arte) ? s.arte : null;
    if (arte && esObjeto(arte.paleta)) {
      const pal = el('div', { clase: 'paleta' });
      for (const k of Object.keys(arte.paleta)) {
        const color = arte.paleta[k];
        const muestra = el('span', { clase: 'muestra' });
        const i = el('i'); if (typeof color === 'string' && /^#[0-9a-f]{3,8}$/i.test(color)) i.style.background = color;
        muestra.append(i, el('span', { texto: etiquetaClave(k) + ' ' + textoValor(color) }));
        pal.appendChild(muestra);
      }
      m.cuerpo.appendChild(el('div', null, el('p', { clase: 'subtitulo', texto: 'Paleta' }), pal));
    }
    if (arte && esObjeto(arte.sprites) && Object.keys(arte.sprites).length) {
      const sp = el('div', { clase: 'sprites' });
      for (const k of Object.keys(arte.sprites)) {
        const svg = arte.sprites[k];
        if (typeof svg !== 'string' || !/^\s*<svg[\s>]/i.test(svg)) continue;
        sp.appendChild(el('figure', { clase: 'sprite' },
          el('img', { attrs: { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), alt: 'Dibujo: ' + k } }),
          el('figcaption', { texto: k })));
      }
      if (sp.childNodes.length) m.cuerpo.appendChild(el('div', null, el('p', { clase: 'subtitulo', texto: 'Dibujos hechos por el agente (SVG)' }), sp));
    }
    const nResto = Object.keys(s).filter((k) => !usadas.includes(k)).length;
    if (nResto) m.cuerpo.appendChild(plegable('Parámetros del juego (' + nResto + ' campos)', () => camposNodo(s, usadas, 1) || el('span')));
    m.cuerpo.appendChild(bloqueJson(s, 'Ver especificación completa (JSON)'));
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function tarjetaInforme(ev, eventos) {
    const d = ev.datos;
    const grupos = gruposDePruebas(d);
    const todas = grupos.flatMap((g) => g.pruebas);
    const rojas = todas.filter((p) => !p.pasa);
    const corregidas = todas.filter((p) => p.pasa && E.previas.has(String(p.id)) && E.previas.get(String(p.id)).pasa === false);
    const m = marcoTarjeta(ev, eventos, 'lista', todas.length ? (rojas.length ? 'falla' : 'bien') : '');
    const ci = chipIntento(d); if (ci) m.cabecera.appendChild(ci);
    if (todas.length) {
      m.cabecera.appendChild(el('span', { clase: 'chip ' + (rojas.length ? 'rojo' : 'verde'), texto: rojas.length ? (rojas.length === 1 ? '1 prueba en rojo' : rojas.length + ' pruebas en rojo') : 'Todo en verde' }));
      const resumen = el('div', { clase: 'resumen-pruebas' });
      resumen.appendChild(el('strong', { texto: (todas.length - rojas.length) + ' de ' + todas.length + ' en verde' }));
      const bloq = rojas.filter((p) => p.bloqueante === true).length;
      if (bloq) resumen.appendChild(el('span', { clase: 'chip rojo', texto: bloq === 1 ? '1 bloqueante' : bloq + ' bloqueantes' }));
      if (corregidas.length) resumen.appendChild(el('span', { clase: 'chip verde', texto: corregidas.length === 1 ? '1 corregida: antes en rojo' : corregidas.length + ' corregidas: antes en rojo' }));
      const barra = el('div', { clase: 'barra-pruebas', attrs: { 'aria-hidden': 'true' } });
      for (const p of todas) barra.appendChild(el('span', { clase: p.pasa ? '' : 'falla' }));
      resumen.appendChild(barra);
      m.cuerpo.appendChild(resumen);
    }
    const usadas = ['intento'];
    for (const g of grupos) {
      if (grupos.length > 1 && g.clave) m.cuerpo.appendChild(el('p', { clase: 'subtitulo', texto: etiquetaClave(g.clave) }));
      m.cuerpo.appendChild(tablaPruebas(g.pruebas, E.previas));
      if (g.ruta && g.ruta.length === 1) usadas.push(g.clave);
    }
    if (esObjeto(d)) {
      if (Array.isArray(d.capturas) && d.capturas.length && d.capturas.every(pareceImagen)) { m.cuerpo.appendChild(miniaturas(d.capturas)); usadas.push('capturas'); }
      const resto = {};
      for (const k of Object.keys(d)) {
        if (usadas.includes(k)) continue;
        if (esObjeto(d[k]) && grupos.some((g) => g.ruta && g.ruta.length === 2 && g.ruta[0] === k)) {
          const sub = Object.assign({}, d[k]);
          for (const g of grupos) if (g.ruta && g.ruta[0] === k) delete sub[g.ruta[1]];
          if (Object.keys(sub).length) resto[k] = sub;
        } else resto[k] = d[k];
      }
      const nr = camposNodo(resto, null, 1); if (nr) m.cuerpo.appendChild(nr);
    } else if (!grupos.length) m.cuerpo.appendChild(valorNodo(d));
    m.cuerpo.appendChild(bloqueJson(d, 'Ver informe completo (JSON)'));
    // Recordar para el siguiente informe.
    for (const p of todas) E.previas.set(String(p.id), { pasa: p.pasa, medido: p.medido });
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function tarjetaHallazgos(ev, eventos) {
    const m = marcoTarjeta(ev, eventos, 'lupa');
    const d = ev.datos;
    const lista = Array.isArray(d) ? d : (esObjeto(d) ? (Array.isArray(d.hallazgos) ? d.hallazgos : null) : null);
    const usadas = [];
    if (lista) {
      usadas.push('hallazgos');
      m.cabecera.appendChild(el('span', { clase: 'chip' + (lista.length ? ' ambar' : ' verde'), texto: lista.length === 0 ? 'Sin hallazgos' : (lista.length === 1 ? '1 hallazgo' : lista.length + ' hallazgos') }));
      for (const h of lista) {
        if (!esObjeto(h)) { m.cuerpo.appendChild(el('p', { texto: textoValor(h) })); continue; }
        const caja = el('div', { clase: 'hallazgo' });
        const chips = el('div', { clase: 'fila-chips' });
        const usadasH = [];
        const kG = primera(h, ['gravedad', 'severidad']);
        if (kG && typeof h[kG] === 'string') { chips.appendChild(el('span', { clase: 'chip ' + (/grave|alta|bloque/i.test(h[kG]) ? 'rojo' : 'ambar'), texto: h[kG] })); usadasH.push(kG); }
        if (typeof h.categoria === 'string') { chips.appendChild(el('span', { clase: 'chip', texto: h.categoria })); usadasH.push('categoria'); }
        if (h.id !== undefined) { chips.appendChild(el('span', { clase: 'texto-mono', texto: textoValor(h.id) })); usadasH.push('id'); }
        if (chips.childNodes.length) caja.appendChild(chips);
        const campos = camposNodo(h, usadasH, 2); if (campos) caja.appendChild(campos);
        caja.style.display = 'grid'; caja.style.gap = '6px';
        m.cuerpo.appendChild(caja);
      }
    }
    if (esObjeto(d)) { const resto = camposNodo(d, usadas, 1); if (resto) m.cuerpo.appendChild(resto); }
    else if (!lista) m.cuerpo.appendChild(valorNodo(d));
    m.cuerpo.appendChild(bloqueJson(d));
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function tarjetaDecision(ev, eventos) {
    const d = ev.datos;
    const k = esObjeto(d) ? primera(d, ['decision', 'accion']) : null;
    const valor = typeof d === 'string' ? d : (k && typeof d[k] === 'string' ? d[k] : null);
    const clase = valor === 'entregar' ? 'entregar' : valor === 'reparar' ? 'reparar' : valor === 'respaldo' ? 'respaldo' : 'otra';
    const m = marcoTarjeta(ev, eventos, 'rumbo', clase === 'entregar' ? 'bien' : (clase === 'otra' ? '' : 'reparar'));
    const ci = chipIntento(d); if (ci) m.cabecera.appendChild(ci);
    if (valor) {
      const rotulo = { entregar: 'Entregar', reparar: 'Reparar', respaldo: 'Usar el respaldo' }[valor] || valor;
      m.cuerpo.appendChild(el('div', null, el('span', { clase: 'decision-grande ' + clase }, icono(clase === 'entregar' ? 'check' : clase === 'reparar' ? 'llave' : 'rumbo'), rotulo)));
    }
    if (esObjeto(d)) { const resto = camposNodo(d, [k, 'intento'], 1); if (resto) m.cuerpo.appendChild(resto); }
    m.cuerpo.appendChild(bloqueJson(d));
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function tarjetaGenerica(ev, eventos, iconoNombre) {
    const m = marcoTarjeta(ev, eventos, iconoNombre || 'punto');
    const d = ev.datos;
    if (esObjeto(d)) {
      if (typeof d.modo === 'string') m.cabecera.appendChild(el('span', { clase: 'chip ' + (d.modo === 'firebase' ? 'verde' : ''), texto: d.modo === 'firebase' ? 'Firebase Hosting' : (d.modo === 'local' ? 'Publicación local' : d.modo) }));
      const c = camposNodo(d, null, 1); if (c) m.cuerpo.appendChild(c);
    } else if (d !== undefined) m.cuerpo.appendChild(valorNodo(d));
    if (d !== undefined) m.cuerpo.appendChild(bloqueJson(d));
    m.cabecera.appendChild(m.hora);
    return m.art;
  }

  function lineaEvento(ev) {
    const hora = el('span', { clase: 'hora' });
    E.horas.push([hora, ev]);
    const cls = ev.etapa === 'error' ? ' error' : ev.etapa === 'listo' ? ' listo' : ev.etapa === 'reparar' ? ' reparar' : '';
    const fila = el('div', { clase: 'evento-linea' + cls },
      el('span', { clase: 'rol', texto: ROL[ev.etapa] || textoValor(ev.etapa) }),
      el('span', { texto: textoValor(ev.texto_docente) }), hora);
    if (ev.datos === undefined || ev.datos === null) return fila;
    const caja = el('div', { clase: 'evento-con-datos' }, fila);
    caja.style.display = 'grid'; caja.style.gap = '6px';
    if (esObjeto(ev.datos) && Object.values(ev.datos).every(esEscalar) && Object.keys(ev.datos).length <= 6) {
      const c = camposNodo(ev.datos, null, 2); c.style.marginLeft = '20px'; c.classList.add('texto-mono'); caja.appendChild(c);
    } else { const j = bloqueJson(ev.datos, 'Ver datos de este paso (JSON)'); j.style.marginLeft = '20px'; caja.appendChild(j); }
    return caja;
  }

  function nodoEvento(ev, eventos) {
    try {
      switch (ev.tipo) {
        case 'contrato': return tarjetaContrato(ev, eventos);
        case 'spec': return tarjetaSpec(ev, eventos);
        case 'informe': return tarjetaInforme(ev, eventos);
        case 'hallazgos': return tarjetaHallazgos(ev, eventos);
        case 'decision': return tarjetaDecision(ev, eventos);
        case 'publicacion': return tarjetaGenerica(ev, eventos, 'nube');
        default: return ev.tipo ? tarjetaGenerica(ev, eventos, 'punto') : lineaEvento(ev);
      }
    } catch (e) {
      // Si una forma inesperada rompe una tarjeta, se muestra el dato crudo en vez de ocultarlo.
      const caja = el('article', { clase: 'tarjeta' }, el('div', { clase: 'tarjeta-cuerpo' },
        el('p', { texto: (ROL[ev.etapa] || textoValor(ev.etapa)) + ' · ' + textoValor(ev.texto_docente) }), bloqueJson(ev, 'Ver evento (JSON)')));
      return caja;
    }
  }

  // ───────── estado de la pantalla ─────────
  const E = { id: null, temporizador: null, pintados: 0, ultimoTexto: null, previas: new Map(), horas: [], inicioLocal: null, reloj: null, fallos: 0, generacion: 0, capturas: [] };

  let demo = false;
  let recientes = [];
  try {
    const guardados = JSON.parse(sessionStorage.getItem('tiza:pedidos') || '[]');
    if (Array.isArray(guardados)) recientes = guardados.filter(esObjeto);
  } catch {}

  async function pedirJson(ruta, opciones) {
    const r = await fetch(ruta, Object.assign({ headers: { 'Accept': 'application/json' }, cache: 'no-store' }, opciones || {}));
    if (r.ok && r.headers.get('content-type')?.includes('application/x-ndjson')) {
      return { id: r.headers.get('X-Pedido'), flujo: r.body };
    }
    let cuerpo = null;
    try { cuerpo = await r.json(); } catch (e) { cuerpo = null; }
    if (!r.ok) {
      const err = new Error((cuerpo && typeof cuerpo.error === 'string' && cuerpo.error) || ('El servidor respondió ' + r.status));
      err.estado = r.status; throw err;
    }
    if (cuerpo === null) throw new Error('El servidor respondió algo que no es JSON');
    return cuerpo;
  }

  // El detalle del servicio se muestra en la ayuda. Un fallo también se avisa en la portada.
  async function cargarEstado() {
    const caja = $('#estado-servidor'), texto = $('#estado-servidor-texto');
    try {
      const s = await pedirJson('/api/estado');
      $('#sin-conexion').hidden = true;
      demo = !!s.demo;
      $('#otros-ejemplos').hidden = demo;
      $('#guia-temas').textContent = demo
        ? 'Elige el ciclo del frijol o la gravedad. El grado que elijas aparecerá en la portada del juego.'
        : 'Escribe qué quieres enseñar o usa uno de los ejemplos. Puedes cambiar el grado antes de crear el juego.';
      $('#alcance-historial').textContent = demo ? 'Últimos tres juegos de esta pestaña' : 'Juegos de este servidor';
      const partes = [];
      caja.className = 'estado-servidor';
      if (s.proveedor === 'simulado' || s.simulado === true) { caja.classList.add('simulado'); partes.push('Modo de ejemplo'); }
      else {
        caja.classList.add('bien');
        const pm = [s.proveedor, s.modelo].filter((x) => typeof x === 'string' && x).join(' · ');
        if (pm) partes.push(pm);
      }
      if (s.publicacion === 'firebase') partes.push('publica en Firebase');
      else if (s.publicacion === 'local') partes.push('publicación local');
      else if (s.publicacion === 'vercel') partes.push('Vercel');
      else if (typeof s.publicacion === 'string' && s.publicacion) partes.push('publicación: ' + s.publicacion);
      texto.textContent = demo ? 'Demo en línea · Dos juegos disponibles' : partes.join(' · ') || 'Servidor en línea';
    } catch (e) {
      $('#sin-conexion').hidden = false;
      caja.className = 'estado-servidor caido';
      texto.textContent = 'Sin conexión con el servidor';
    }
  }

  function chipEstado(estado) {
    if (estado === 'listo') return ['verde', 'Listo'];
    if (estado === 'error') return ['rojo', 'Con error'];
    if (estado === 'en_curso') return ['acento vivo', 'En curso'];
    return ['', textoValor(estado)];
  }

  async function cargarHistorial() {
    const cont = $('#lista-historial');
    if (!cont.childNodes.length) cont.append(el('div', { clase: 'esqueleto' }), el('div', { clase: 'esqueleto' }));
    try {
      const r = demo ? recientes : await pedirJson('/api/pedidos');
      const lista = Array.isArray(r) ? r : (r && Array.isArray(r.pedidos) ? r.pedidos : []);
      cont.replaceChildren();
      if (!lista.length) { cont.appendChild(el('p', { clase: 'vacio', texto: 'Los juegos que crees aparecerán aquí.' })); return; }
      for (const p of lista) {
        if (!esObjeto(p) || p.id === undefined) continue;
        const [cls, rot] = chipEstado(p.estado);
        const meta = el('span', { clase: 'meta' }, el('span', { clase: 'chip ' + cls }, el('span', { clase: 'punto' }), rot));
        const titulo = typeof p.titulo === 'string' && p.titulo ? p.titulo : (esObjeto(p.resultado) && typeof p.resultado.titulo === 'string' ? p.resultado.titulo : '');
        if (titulo) meta.appendChild(el('span', { texto: titulo }));
        const seg = typeof p.segundos === 'number' ? p.segundos : (esObjeto(p.resultado) && typeof p.resultado.segundos === 'number' ? p.resultado.segundos : null);
        if (seg !== null) meta.appendChild(el('span', { clase: 'texto-mono', texto: segundos(seg) }));
        const b = el('button', { clase: 'item-historial', attrs: { type: 'button' } },
          el('span', { clase: 'pedido', texto: typeof p.pedido === 'string' && p.pedido ? p.pedido : 'Pedido ' + p.id }), meta);
        b.addEventListener('click', () => abrirPedido(String(p.id), false));
        cont.appendChild(b);
      }
    } catch (e) {
      cont.replaceChildren(el('p', { clase: 'vacio', texto: 'No se pudo cargar el historial. ' + e.message }));
    }
  }

  function pintarRuta(pedido) {
    const ruta = $('#ruta');
    const veces = {};
    let previa = null;
    for (const ev of pedido.eventos || []) { if (ev.etapa !== previa) veces[ev.etapa] = (veces[ev.etapa] || 0) + 1; previa = ev.etapa; }
    ruta.replaceChildren();
    for (const [clave, rotulo] of ETAPAS) {
      const hecha = !!veces[clave];
      const actual = pedido.estado === 'en_curso' && pedido.etapa === clave;
      const li = el('li', { clase: (actual ? 'actual ' : hecha ? 'hecha ' : '') + clave }, el('span', { clase: 'punto' }), rotulo);
      if (veces[clave] > 1) li.appendChild(el('span', { clase: 'veces', texto: '×' + veces[clave] }));
      ruta.appendChild(li);
    }
  }

  // Una entrada por tramo de etapa; el detalle es siempre el último `texto_docente` recibido en ese tramo.
  function agregarALinea(ev) {
    const texto = typeof ev.texto_docente === 'string' ? ev.texto_docente : '';
    const etapa = String(ev.etapa || '');
    if (E.itemLinea && E.itemLinea.dataset.etapa === etapa) {
      if (texto) ponerDetalle(E.itemLinea, texto);
      return;
    }
    const hora = el('span', { clase: 'hora' });
    E.horas.push([hora, ev]);
    const titulo = ETAPA_DOCENTE[etapa] || texto || etapa;
    const cuerpo = el('span', { clase: 'texto' }, el('span', { clase: 'texto-titulo', texto: titulo }), el('span', { clase: 'texto-detalle' }));
    const li = el('li', { clase: etapa === 'reparar' ? 'reparar' : etapa === 'error' ? 'error' : etapa === 'listo' ? 'fin' : '' },
      el('span', { clase: 'nodo' }), cuerpo, hora);
    li.dataset.etapa = etapa;
    ponerDetalle(li, texto);
    E.itemLinea = li;
    $('#linea').appendChild(li);
  }
  function ponerDetalle(li, texto) {
    const d = li.querySelector('.texto-detalle'), t = li.querySelector('.texto-titulo').textContent;
    const distinto = !!texto && texto.trim().replace(/[.…]+$/, '') !== t.replace(/[.…]+$/, '');
    d.textContent = distinto ? texto : '';
    d.hidden = !distinto;
  }
  function actualizarLinea(pedido) {
    const items = $('#linea').children;
    for (let i = 0; i < items.length; i++) {
      const li = items[i], ultimo = i === items.length - 1;
      const activo = ultimo && pedido.estado === 'en_curso';
      li.classList.toggle('activo', activo);
      const nodo = li.querySelector('.nodo');
      const quiere = activo ? 'giro' : li.classList.contains('error') ? 'equis' : li.classList.contains('reparar') ? 'llave' : 'check';
      if (nodo.dataset.icono !== quiere) { nodo.dataset.icono = quiere; nodo.replaceChildren(icono(quiere)); }
    }
  }

  function pintarResultado(pedido) {
    const caja = $('#resultado');
    const r = pedido.resultado;
    if (!esObjeto(r)) { caja.hidden = true; return; }
    if (caja.dataset.pintado === String(pedido.id)) return;
    caja.dataset.pintado = String(pedido.id);
    caja.replaceChildren();
    caja.classList.toggle('respaldo', r.respaldo === true);

    const principal = el('div', { clase: 'resultado-principal' });
    const chips = el('div', { clase: 'fila-chips' }, el('span', { clase: 'chip verde', texto: 'Juego listo' }));
    const mecanicas = { cuida_y_ordena: 'Cuida y ordena', suelta_y_acierta: 'Suelta y acierta' };
    if (Object.hasOwn(mecanicas, r.mecanica)) chips.appendChild(el('span', { clase: 'chip', texto: mecanicas[r.mecanica] }));
    if (r.respaldo === true) chips.appendChild(el('span', { clase: 'chip ambar', texto: 'Juego de respaldo' }));
    principal.appendChild(chips);
    principal.appendChild(el('h2', { texto: typeof r.titulo === 'string' && r.titulo ? r.titulo : 'Tu juego está listo' }));

    if (typeof r.nota === 'string' && r.nota) {
      const nota = r.nota.replace('Hecho en modo simulado (sin modelo): el juego sale de la spec de ejemplo y nadie revisó el contenido.',
        'Esta actividad usa una plantilla de ejemplo. Revisa el contenido antes de llevarla a clase.');
      principal.appendChild(el('p', { clase: 'aviso ' + (r.respaldo === true ? 'aviso-alerta' : ''), texto: nota }));
    }

    const acciones = el('div', { clase: 'resultado-acciones' });
    const uJugar = urlSegura(r.url_jugar), uBajar = urlSegura(r.url_descarga);
    if (uJugar) acciones.appendChild(el('a', { clase: 'boton boton-principal boton-grande', attrs: { href: uJugar, target: '_blank', rel: 'noopener noreferrer', id: 'btn-jugar-resultado' } }, icono('jugar', true), 'Jugar'));
    if (uBajar) acciones.appendChild(el('a', { clase: 'boton boton-grande', attrs: { href: uBajar, download: '', id: 'btn-descargar-resultado' } }, icono('bajar'), 'Descargar'));
    if (!uBajar && r.resultados?.archivo && typeof r.archivo_base64==='string' && /^[A-Za-z0-9+/]+=*$/.test(r.archivo_base64)) {
      const href='data:application/octet-stream;base64,'+r.archivo_base64;
      acciones.appendChild(el('a',{clase:'boton boton-grande',attrs:{href,download:'juego.html',id:'btn-descargar-resultado'}},icono('bajar'),'Descargar'));
    }
    if (acciones.childNodes.length) principal.appendChild(acciones);
    principal.appendChild(el('p', { clase: 'resultado-nota', texto: !uJugar ? 'Puedes descargar y abrir el archivo verificado sin internet.' : 'Abre el archivo descargado en una computadora para jugar sin internet. En el celular, usa el enlace o el código QR.' }));

    const cifras = el('div', { clase: 'cifras' });
    const cifra = (valor, rotulo) => cifras.appendChild(el('div', { clase: 'cifra' }, el('b', { texto: valor }), el('span', { texto: rotulo })));
    if (typeof r.segundos === 'number') cifra(segundos(r.segundos), 'de principio a fin');
    if (typeof r.intentos === 'number') cifra(NUM.format(r.intentos), r.intentos === 1 ? 'intento' : 'intentos');
    const pruebas = esObjeto(r.informe) && Array.isArray(r.informe.pruebas) ? r.informe.pruebas.filter(esPrueba) : [];
    if (pruebas.length) cifra(pruebas.filter((p) => p.pasa).length + ' de ' + pruebas.length, 'pruebas en verde');
    if (esObjeto(r.uso) && !r.simulado) {
      const ent = typeof r.uso.entrada === 'number' ? r.uso.entrada : null, sal = typeof r.uso.salida === 'number' ? r.uso.salida : null;
      if (ent !== null || sal !== null) cifra(NUM.format((ent || 0) + (sal || 0)), 'tokens del modelo');
    }
    if (cifras.childNodes.length) principal.appendChild(cifras);

    const rejilla = el('div', { clase: 'resultado-rejilla' }, principal);
    if (esImagenDatos(r.qr_data_url)) {
      rejilla.appendChild(el('div', { clase: 'resultado-qr' },
        el('img', { attrs: { src: r.qr_data_url, alt: 'Código QR del enlace para jugar' } }),
        el('span', { texto: 'Escanea para jugar en el celular' })));
    }
    if (Array.isArray(r.capturas)) {
      const m = miniaturas(r.capturas.filter((u) => typeof u === 'string'));
      if (m.childNodes.length) rejilla.appendChild(m);
    }
    caja.appendChild(rejilla);
    caja.hidden = false;
  }

  function pintar(pedido) {
    const eventos = Array.isArray(pedido.eventos) ? pedido.eventos : [];
    $('#pedido-texto').textContent = typeof pedido.pedido === 'string' ? '«' + pedido.pedido + '»' : '';
    const [cls, rot] = chipEstado(pedido.estado);
    const chip = $('#pedido-estado');
    chip.className = 'chip ' + cls;
    chip.replaceChildren(el('span', { clase: 'punto' }), rot);

    const registro = $('#registro');
    if (E.pintados === 0 && eventos.length) registro.replaceChildren();
    for (let i = E.pintados; i < eventos.length; i++) {
      const ev = eventos[i];
      if (!esObjeto(ev)) continue;
      agregarALinea(ev);
      registro.appendChild(nodoEvento(ev, eventos));
    }
    E.pintados = eventos.length;
    for (const [nodo, ev] of E.horas) nodo.textContent = etiquetaTiempo(ev, eventos);
    actualizarLinea(pedido);
    pintarRuta(pedido);
    $('#conteo-eventos').textContent = eventos.length ? (eventos.length === 1 ? '1 evento.' : eventos.length + ' eventos.') : '';

    const grande = $('#estado-grande');
    const ultimo = eventos.length ? eventos[eventos.length - 1] : null;
    const textoUltimo = ultimo && typeof ultimo.texto_docente === 'string' ? ultimo.texto_docente : '';
    grande.className = 'estado-grande' + (pedido.estado === 'en_curso' ? ' activo' : pedido.estado === 'listo' ? ' listo' : pedido.estado === 'error' ? ' error' : '');
    const etapaActual = ultimo ? String(ultimo.etapa || '') : '';
    if (pedido.estado === 'en_curso') grande.textContent = ETAPA_DOCENTE[etapaActual] || textoUltimo || 'Preparando tu juego…';
    else if (pedido.estado === 'error') grande.textContent = ETAPA_DOCENTE.error;
    else if (pedido.estado === 'listo') grande.textContent = ETAPA_DOCENTE.listo;
    else grande.textContent = textoUltimo;

    if (!eventos.length && pedido.estado === 'en_curso' && !registro.childNodes.length) {
      registro.append(el('div', { clase: 'esqueleto' }), el('div', { clase: 'esqueleto' }), el('div', { clase: 'esqueleto' }));
    }
    if (pedido.estado === 'error' && !registro.querySelector('.aviso-error')) {
      const detalle = typeof pedido.error === 'string' ? pedido.error : '';
      registro.appendChild(el('p', { clase: 'aviso aviso-error', texto: 'El pedido terminó con error.' + (detalle ? ' ' + detalle : '') + ' Puedes intentar de nuevo con «Nuevo pedido».' }));
    }
    const habia = !$('#resultado').hidden;
    pintarResultado(pedido);
    if (!habia && !$('#resultado').hidden && E.sigueEnVivo && !$('dialog[open]')) {
      const suave = matchMedia('(prefers-reduced-motion: no-preference)').matches;
      $('#resultado').scrollIntoView({ behavior: suave ? 'smooth' : 'instant', block: 'start' });
    }
  }

  function detenerSondeo() {
    if (E.temporizador) { clearTimeout(E.temporizador); E.temporizador = null; }
    if (E.reloj) { clearInterval(E.reloj); E.reloj = null; }
  }
  function limpiarTrabajo() {
    detenerSondeo();
    E.capturas.forEach(s => URL.revokeObjectURL(s));
    E.capturas = [];
    E.generacion++;
    E.pintados = 0; E.ultimoTexto = null; E.itemLinea = null; E.previas = new Map(); E.horas = []; E.fallos = 0; E.sigueEnVivo = false;
    $('#linea').replaceChildren(); $('#registro').replaceChildren(); $('#ruta').replaceChildren();
    const res = $('#resultado'); res.replaceChildren(); res.hidden = true; delete res.dataset.pintado;
    $('#aviso-conexion').hidden = true; $('#cronometro').hidden = true;
    $('#estado-grande').textContent = ''; $('#conteo-eventos').textContent = '';
  }
  function mostrarInicio() {
    $('dialog[open]')?.close();
    limpiarTrabajo();
    E.id = null;
    $('#trabajo').hidden = true; $('#inicio').hidden = false;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    cargarHistorial();
    document.title = tituloInicio;
    $('#pedido').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }

  async function sondear(gen) {
    if (gen !== E.generacion) return;
    try {
      const p = await pedirJson('/api/pedidos/' + encodeURIComponent(E.id));
      if (gen !== E.generacion) return;
      E.fallos = 0; $('#aviso-conexion').hidden = true;
      pintar(p);
      if (p.estado === 'en_curso') E.temporizador = setTimeout(() => sondear(gen), INTERVALO_MS);
      else { detenerSondeo(); cargarHistorial(); }
    } catch (e) {
      if (gen !== E.generacion) return;
      E.fallos++;
      const aviso = $('#aviso-conexion');
      if (e.estado === 404) {
        detenerSondeo();
        aviso.className = 'aviso aviso-error';
        aviso.textContent = 'No se encontró ese pedido en el servidor (puede haberse reiniciado). Empieza uno nuevo.';
        aviso.hidden = false;
        $('#estado-grande').className = 'estado-grande error';
        $('#estado-grande').textContent = 'Pedido no encontrado';
        return;
      }
      aviso.className = 'aviso aviso-alerta';
      aviso.textContent = 'Se perdió la conexión con el servidor. Reintentando… (' + E.fallos + ')';
      aviso.hidden = false;
      E.temporizador = setTimeout(() => sondear(gen), INTERVALO_MS);
    }
  }

  // En Vercel cada POST transmite el trabajo completo. Otra instancia no necesita
  // acceder al disco de esta petición ni al historial de otros visitantes.
  async function recibirDemo(flujo, pedido, gen, id = E.id) {
    const p = { id, pedido, estado: 'en_curso', eventos: [] };
    let pendiente = '';
    const lector = flujo.pipeThrough(new TextDecoderStream()).getReader();
    try {
      while (true) {
        const { done, value } = await lector.read();
        if (done) break;
        const lineas = (pendiente + value).split('\n');
        pendiente = lineas.pop();
        for (const linea of lineas) {
          const { evento, resultado, error } = JSON.parse(linea);
          if (error) throw new Error(error);
          if (evento) { p.eventos.push(evento); p.etapa = evento.etapa; }
          if (resultado) {
            p.estado = resultado.estado;
            if (p.estado === 'listo') p.resultado = resultado;
          }
          if (gen === E.generacion) pintar(p);
        }
      }
      if (p.estado === 'en_curso') throw new Error('Se interrumpió la conexión. Intenta de nuevo.');
      recientes = [p, ...recientes].slice(0, 3);
      try { sessionStorage.setItem('tiza:pedidos', JSON.stringify(recientes)); } catch {}
      cargarHistorial();
    } catch (e) {
      p.estado = 'error';
      p.eventos.push({ etapa: 'error', texto_docente: e.message });
      if (gen === E.generacion) pintar(p);
    } finally {
      if (gen === E.generacion) detenerSondeo();
    }
  }

  function abrirPedido(id, enVivo, textoPedido, flujo) {
    $('dialog[open]')?.close();
    limpiarTrabajo();
    E.id = id; E.sigueEnVivo = !!enVivo;
    $('#inicio').hidden = true; $('#trabajo').hidden = false;
    document.title = 'Tu pedido · Tiza';
    $('#titulo-pedido').focus({ preventScroll: true });
    $('#pedido-texto').textContent = textoPedido ? '«' + textoPedido + '»' : '';
    $('#pedido-estado').className = 'chip'; $('#pedido-estado').textContent = 'Cargando…';
    $('#estado-grande').className = 'estado-grande activo';
    $('#estado-grande').textContent = enVivo ? 'Preparando tu juego…' : 'Cargando el pedido…';
    $('#registro').append(el('div', { clase: 'esqueleto' }), el('div', { clase: 'esqueleto' }), el('div', { clase: 'esqueleto' }));
    if (location.hash !== '#pedido=' + id) history.replaceState(null, '', '#pedido=' + encodeURIComponent(id));
    if (enVivo) {
      // Cronómetro local: solo para pedidos enviados en esta sesión.
      E.inicioLocal = Date.now();
      const cr = $('#cronometro'); cr.hidden = false;
      const tic = () => { const s = Math.floor((Date.now() - E.inicioLocal) / 1000); cr.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
      tic(); E.reloj = setInterval(tic, 1000);
    }
    window.scrollTo({ top: 0 });
    if (flujo) recibirDemo(flujo, textoPedido, E.generacion);
    else if (demo) {
      const guardado = recientes.find(p => p.id === id);
      if (guardado) pintar(guardado);
      else mostrarInicio();
    } else sondear(E.generacion);
  }

  const tituloInicio = document.title;
  const campo = $('#pedido');
  const grado = $('#grado');
  const errorEnvio = $('#error-envio');
  let gradoElegido = false;

  // Un grado explícito en el pedido y el selector representan el mismo dato.
  const ordinales = { primer: 1, primero: 1, segundo: 2, tercer: 3, tercero: 3, cuarto: 4, quinto: 5, sexto: 6 };
  const patronGrado = /\b([1-6]|primero?|segundo|tercero?|cuarto|quinto|sexto)(?:\.?\s*(?:º|°|er\b|ro\b|do\b|to\b|vo\b|mo\b|o\b)|(?=\s*(?:grado|(?:de\s+)?(?:primaria|secundaria))\b))(?:\s*grado\b)?(?:\s*(?:de\s+)?(primaria|secundaria)\b)?/i;

  function gradoEscrito(texto) {
    const m = texto.match(patronGrado);
    if (!m) return null;
    const numero = ordinales[m[1].toLowerCase()] || Number(m[1]);
    return { numero, nivel: (m[2] || 'primaria').toLowerCase() };
  }

  function actualizarGrado() {
    errorEnvio.hidden = true;
    campo.removeAttribute('aria-invalid');
    const escrito = gradoEscrito(campo.value);
    const secundaria = grado.querySelector('[data-secundaria]');
    if (escrito?.nivel === 'secundaria') {
      const etiqueta = escrito.numero + '.º de secundaria';
      if (secundaria) secundaria.remove();
      const opcion = new Option(etiqueta, 'secundaria', false, true);
      opcion.dataset.secundaria = '';
      grado.add(opcion);
    } else {
      secundaria?.remove();
      if (escrito) grado.value = escrito.numero;
    }
  }

  function prepararPedido(texto) {
    const etiqueta = grado.selectedOptions[0].textContent;
    if (gradoEscrito(texto)) return texto.replace(patronGrado, etiqueta);
    return texto.replace(/\.$/, '') + ' para ' + etiqueta;
  }

  function mostrarError(mensaje) {
    errorEnvio.textContent = mensaje;
    errorEnvio.hidden = false;
    campo.setAttribute('aria-invalid', 'true');
    campo.focus();
  }

  async function enviar(evento) {
    evento.preventDefault();
    const boton = $('#btn-enviar');
    if (boton.disabled) return;
    const tema = campo.value.trim();
    if (!tema) return mostrarError('Escribe qué quieres enseñar o elige un ejemplo.');
    actualizarGrado();
    const pedido = prepararPedido(tema);
    if (pedido.length > campo.maxLength) {
      const sobran = pedido.length - campo.maxLength;
      return mostrarError('Para incluir el grado, acorta tu pedido en ' + sobran + (sobran === 1 ? ' carácter.' : ' caracteres.'));
    }
    const generacion = E.generacion;
    boton.disabled = true; $('#btn-enviar-texto').textContent = 'Enviando…';
    try {
      const r = await pedirJson('/api/pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ pedido }) });
      if (!r || r.id === undefined || r.id === null) throw new Error('El servidor no devolvió el identificador del pedido');
      if (generacion !== E.generacion) {
        if (r.flujo) recibirDemo(r.flujo, pedido, generacion, String(r.id));
        return;
      }
      campo.value = '';
      actualizarGrado();
      abrirPedido(String(r.id), true, pedido, r.flujo);
    } catch (e) {
      if (generacion !== E.generacion) return;
      if (e.estado === 422 || e.estado === 400) return mostrarError(e.message);
      errorEnvio.textContent = 'No se pudo enviar el pedido. ' + (e instanceof TypeError ? 'Comprueba tu conexión e inténtalo de nuevo.' : e.message);
      errorEnvio.hidden = false;
    } finally {
      boton.disabled = false; $('#btn-enviar-texto').textContent = 'Crear juego';
    }
  }

  // ───────── arranque ─────────
  $('#form-pedido').addEventListener('submit', enviar);
  campo.addEventListener('input', actualizarGrado);
  grado.addEventListener('change', () => {
    gradoElegido = true;
    campo.value = campo.value.replace(patronGrado, grado.selectedOptions[0].textContent);
    actualizarGrado();
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#form-pedido').requestSubmit(); }
  });
  document.querySelectorAll('.ejemplo').forEach((b) => b.addEventListener('click', () => {
    $('#como-funciona').close();
    if (!gradoElegido || grado.value === 'secundaria') grado.value = b.dataset.grado;
    campo.value = b.dataset.pedido;
    actualizarGrado();
    campo.focus({ preventScroll: true });
    campo.setSelectionRange(campo.value.length, campo.value.length);
  }));
  document.querySelectorAll('[data-ejemplo]').forEach(b => {
    b.addEventListener('click', () => document.getElementById(b.dataset.ejemplo).click());
  });
  document.querySelectorAll('.cabecera [aria-controls]').forEach(b => {
    b.addEventListener('click', () => {
      const dialogo = document.getElementById(b.getAttribute('aria-controls'));
      if (dialogo.id === 'historial') cargarHistorial();
      dialogo.showModal();
    });
  });
  document.querySelectorAll('dialog').forEach(dialogo => {
    dialogo.querySelector('[data-cerrar]').addEventListener('click', () => dialogo.close());
    dialogo.addEventListener('click', e => {
      if (e.target !== dialogo) return;
      const r = dialogo.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialogo.close();
    });
  });
  $('.saltar').addEventListener('click', e => {
    e.preventDefault();
    ($('#inicio').hidden ? $('#titulo-pedido') : campo).focus();
  });
  $('#btn-nuevo').addEventListener('click', mostrarInicio);
  $('#btn-recargar-historial').addEventListener('click', cargarHistorial);
  window.addEventListener('hashchange', () => {
    const m = /^#pedido=(.+)$/.exec(location.hash);
    if (m) { const id = decodeURIComponent(m[1]); if (id !== E.id) abrirPedido(id, false); }
    else if (E.id) mostrarInicio();
  });

  setInterval(cargarEstado, 30000);
  cargarEstado().then(() => {
    cargarHistorial();
    const inicial = /^#pedido=(.+)$/.exec(location.hash);
    if (inicial) abrirPedido(decodeURIComponent(inicial[1]), false);
  });
})();
