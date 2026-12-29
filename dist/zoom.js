'use strict';
// Zoom là où se trouve le pointeur : molette, pincement, double-clic, puis on déplace l'image à la main.
// Sert aux images, aux partages d'écran et aux caméras.
const KumoZoom = (() => {
  const all = new WeakMap();
  function attach(view, target, { max = 10, tap = 2.5, change = () => {} } = {}) {
    if (all.has(view)) return all.get(view);
    let s = 1, x = 0, y = 0, dragged = false;
    const points = new Map();
    let pinch = null;
    const center = (e) => {
      const r = view.getBoundingClientRect();
      return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r];
    };
    function draw(soft = false) {
      // Jamais plus loin que le bord : on ne perd pas l'image.
      const w = Math.max(0, (target.offsetWidth * s - view.clientWidth) / 2), h = Math.max(0, (target.offsetHeight * s - view.clientHeight) / 2);
      x = Math.max(-w, Math.min(w, x));
      y = Math.max(-h, Math.min(h, y));
      target.style.transition = soft && KumoThemes.motion() ? 'transform .2s ease-out' : 'none';
      target.style.transform = s === 1 ? '' : `translate(${x}px,${y}px) scale(${s})`;
      view.classList.toggle('zo-loin', s > 1);
      change(s);
    }
    function to(next, px = 0, py = 0, soft = false) {
      next = Math.max(1, Math.min(max, next));
      const k = next / s;
      x = px - (px - x) * k;
      y = py - (py - y) * k;
      s = next;
      if (s === 1) x = y = 0;
      draw(soft);
    }
    view.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [px, py] = center(e);
      to(s * Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 30 : 1))) * 0.0032), px, py);
    }, { passive: false });
    view.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('button:not(.mz-zoom)')) return;
      points.set(e.pointerId, e);
      dragged = false;
      if (points.size === 2) {
        const [a, b] = [...points.values()];
        pinch = { far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), s };
      }
      if (s > 1 || points.size > 1) view.setPointerCapture?.(e.pointerId);
    });
    view.addEventListener('pointermove', (e) => {
      const last = points.get(e.pointerId);
      if (!last) return;
      points.set(e.pointerId, e);
      if (points.size === 2 && pinch) {
        const [a, b] = [...points.values()];
        const [px, py] = center({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
        dragged = true;
        return to((pinch.s * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) / pinch.far, px, py);
      }
      if (s === 1) return;
      const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 1) dragged = true;
      x += dx;
      y += dy;
      draw();
    });
    const up = (e) => {
      points.delete(e.pointerId);
      if (points.size < 2) pinch = null;
    };
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    // Un glissé n'est pas un clic.
    view.addEventListener('click', (e) => {
      if (!dragged) return;
      dragged = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);
    view.addEventListener('dblclick', (e) => {
      if (e.target.closest('button:not(.mz-zoom)')) return;
      const [px, py] = center(e);
      to(s > 1 ? 1 : tap, px, py, true);
    });
    const api = { to, by: (k) => to(s * k, 0, 0, true), reset: () => to(1, 0, 0, true), get scale() { return s; }, get dragged() { return dragged; } };
    all.set(view, api);
    return api;
  }
  return { attach, of: (view) => all.get(view) };
})();
