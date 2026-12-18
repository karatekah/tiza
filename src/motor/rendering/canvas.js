  function dibujar() {
    var e = estadoJuego();
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, ANCHO, ALTO);
    ctx.fillStyle = paleta.fondo; ctx.fillRect(0, 0, ANCHO, ALTO);
    if (!M || !e) return;
    util.t = e.t || 0;
    try { ctx.save(); M.dibujar(ctx, e, spec, util); ctx.restore(); }
    catch (err) { ctx.restore(); if (!dibujar.avisado) { dibujar.avisado = true; console.error('Error al dibujar', err); } }
  }
