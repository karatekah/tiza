  function cuadro() {
    window.requestAnimationFrame(cuadro);
    if (window.innerWidth !== vistaAncho || window.innerHeight !== vistaAlto) ajustar(); // por si el navegador no avisa del cambio de tamaño
    var ahora = window.performance.now();
    if (ultimo == null) ultimo = ahora;
    var delta = (ahora - ultimo) / 1000; ultimo = ahora;
    if (delta < 0) delta = 0; if (delta > 0.25) delta = 0.25;
    if (modo === 'jugando' && !pausado && juego) {
      acum += delta;
      while (acum >= DT - 1e-9 && modo === 'jugando') {
        try { juego.paso(); } catch (err) { console.error('Error en el paso del juego', err); modo = 'final'; break; }
        pasos++; acum -= DT;
        if(recording && ++recording.finalTick>36000)recording.overflow=true;
        if (trasPaso()) break;
      }
      actualizarHud();
    } else if (modo === 'final' && esperaFinal > 0) {
      esperaFinal -= delta;
      if (esperaFinal <= 0) { mostrar('pantalla-final', true); var b = $('btn-reintentar'); if (b) b.focus(); }
    }
    dibujar();
  }
