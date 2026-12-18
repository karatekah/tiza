  // ── Entrada: teclado y puntero/táctil → M.entrada ──
  var TECLAS_JUEGO = { Space: 1, Enter: 1, NumpadEnter: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };
  function enviar(evento) {
    if (modo !== 'jugando' || pausado || !juego || !M || !M.entrada) return;
    if(recording){
      if(recording.events.length>=36000)recording.overflow=true;
      else recording.events.push({tick:recording.finalTick,input:structuredClone(evento)});
    }
    try { var antes = juego.estado().etapa; M.entrada(juego, evento); var e = juego.estado(); if (e.etapa !== antes) sonidos.toque(); actualizarHud(); dibujar(); }
    catch (err) { console.error('Error en la entrada', err); }
  }
  window.addEventListener('keydown', function (ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.code === 'Escape' && !$('pantalla-creditos').hidden) { cerrarCreditos(); return; }
    if (modo !== 'jugando' || pausado) return;
    var destino = ev.target && ev.target.tagName;
    if ((destino === 'BUTTON' || destino === 'A') && (ev.code === 'Space' || ev.code === 'Enter')) return; // el botón enfocado manda
    if (TECLAS_JUEGO[ev.code] || /^Digit|^Numpad/.test(ev.code)) ev.preventDefault();
    if (ev.repeat) return;
    enviar({ tipo: 'tecla', tecla: ev.code });
  });
  lienzo.addEventListener('pointerdown', function (ev) {
    var r = lienzo.getBoundingClientRect(); if (!r.width || !r.height) return;
    ev.preventDefault();
    enviar({ tipo: 'puntero', x: (ev.clientX - r.left) * ANCHO / r.width, y: (ev.clientY - r.top) * ALTO / r.height });
  });
