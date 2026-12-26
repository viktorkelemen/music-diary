// Give the whole entry a brief tilt as the pointer passes. The spring returns
// it to untransformed text, even when the pointer stops over a video iframe.
export function attachMotion(cards) {
  const view = window;
  const enabled = view.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const planes = cards.map(element => ({element, x: 0, y: 0, vx: 0, vy: 0, spring: 320}));
  let cursor, frame, lastTime, dx = 0, dy = 0;

  function move(event) {
    if (!enabled.matches || event.pointerType === 'touch' || event.buttons) return;
    if (cursor && event.timeStamp - cursor.time < 100) {
      dx += event.clientX - cursor.x;
      dy += event.clientY - cursor.y;
    }
    cursor = {x: event.clientX, y: event.clientY, time: event.timeStamp};
    if (!frame && (dx || dy)) {
      lastTime = view.performance.now();
      frame = view.requestAnimationFrame(update);
    }
  }

  function update(now) {
    const dt = Math.min(1/30, Math.max(1/240, (now - lastTime) / 1000));
    const damping = Math.exp(-16 * dt);
    lastTime = now;
    frame = 0;

    // Measure before writing transforms. Neighbors respond more slowly and
    // receive less of the same impulse than the plane beneath the cursor.
    if (cursor && (dx || dy)) {
      const scale = Math.min(1, 48 / Math.hypot(dx, dy));
      for (const plane of planes) {
        const box = plane.element.getBoundingClientRect();
        if (!box.width || !box.height || box.bottom < 0 || box.top > view.innerHeight) continue;
        const u = (cursor.x - box.left) / box.width - .5;
        const v = (cursor.y - box.top) / box.height - .5;
        const weight = Math.exp(-1.65 * (u*u + v*v));
        if (weight < .025) continue;
        plane.spring = 260 + 100 * weight;
        plane.vx -= dy * scale * weight * .5;
        plane.vy += dx * scale * weight * .8;
      }
      dx = dy = 0;
    }

    for (const p of planes) {
      if (!(p.x || p.y || p.vx || p.vy)) continue;
      p.vx = (p.vx - p.spring * p.x * dt) * damping;
      p.vy = (p.vy - p.spring * p.y * dt) * damping;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.abs(p.x) + Math.abs(p.y) + (Math.abs(p.vx) + Math.abs(p.vy)) / 18 < .012) {
        p.x = p.y = p.vx = p.vy = 0;
        p.element.style.removeProperty('transform');
        continue;
      }
      const x = 1.05 * Math.tanh(p.x / 1.05);
      const y = 1.6 * Math.tanh(p.y / 1.6);
      p.element.style.transform = `perspective(1050px) rotateX(${x}deg) rotateY(${y}deg)`;
      if (!frame) frame = view.requestAnimationFrame(update);
    }
  }

  function reset() {
    view.cancelAnimationFrame(frame);
    frame = dx = dy = 0;
    cursor = null;
    for (const p of planes) {
      p.x = p.y = p.vx = p.vy = 0;
      p.element.style.removeProperty('transform');
    }
  }

  document.addEventListener('pointermove', move, {passive: true});
  document.documentElement.addEventListener('pointerleave', () => { cursor = null; dx = dy = 0; });
  document.addEventListener('visibilitychange', reset);
  enabled.addEventListener('change', reset);
}
