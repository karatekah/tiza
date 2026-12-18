'use strict';
const DT=1/60;
// Adaptador de física. Con Planck: cuerpos dinámicos con masa real y carrito cinemático. Sin Planck: Euler semiimplícito equivalente.
function crearFisica(pl, g) {
  if (pl && pl.World) {
    const w = new pl.World({ gravity: new pl.Vec2(0, -g), allowSleep: false });
    return {
      motor: 'planck',
      dinamico(x, y, masa, lado) {
        const b = w.createBody({ type: 'dynamic', position: new pl.Vec2(x, y), fixedRotation: true, allowSleep: false });
        b.createFixture({ shape: new pl.Box(lado / 2, lado / 2), density: masa / (lado * lado), isSensor: true });
        return { x: () => b.getPosition().x, y: () => b.getPosition().y, masa: () => b.getMass(), quitar() { w.destroyBody(b); } };
      },
      cinematico(x, y, vx) {
        const b = w.createBody({ type: 'kinematic', position: new pl.Vec2(x, y), allowSleep: false });
        b.setLinearVelocity(new pl.Vec2(vx, 0));
        return {
          x: () => b.getPosition().x,
          velocidad(v) { b.setLinearVelocity(new pl.Vec2(v, 0)); },
          mover(nx) { b.setTransform(new pl.Vec2(nx, y), 0); }
        };
      },
      paso() { w.step(DT); }
    };
  }
  const cuerpos = [];
  return {
    motor: 'respaldo',
    dinamico(x, y, masa) {
      const c = { x, y, vx: 0, vy: 0, masa, din: true, vivo: true }; cuerpos.push(c);
      return { x: () => c.x, y: () => c.y, masa: () => c.masa, quitar() { c.vivo = false; } };
    },
    cinematico(x, y, vx) {
      const c = { x, y, vx, vy: 0, din: false, vivo: true }; cuerpos.push(c);
      return { x: () => c.x, velocidad(v) { c.vx = v; }, mover(nx) { c.x = nx; } };
    },
    paso() { for (const c of cuerpos) { if (!c.vivo) continue; if (c.din) c.vy -= g * DT; c.x += c.vx * DT; c.y += c.vy * DT; } }
  };
}
module.exports={crearFisica};
