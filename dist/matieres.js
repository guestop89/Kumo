'use strict';
// Verre de Frutiger Aero. Le lagon est immobile : au lieu d'un flou recalculé à chaque image, chaque panneau reçoit
// une fois son arrière-plan flouté, dévié sur les bords comme par une lentille. Le défilement ne coûte donc rien.
(() => {
  const root = document.documentElement,
    app = document.getElementById('app');
  const parts = ['servers', 'sidebar', 'top', 'members'];
  const ratio = 0.5, // moitié de la définition : l'image est floue de toute façon
    margin = 70,
    band = 30,
    bend = 64;
  const calm = matchMedia('(prefers-reduced-transparency: reduce)');
  if (typeof ResizeObserver !== 'function') return;
  let on = false,
    photo = null,
    source = '',
    wait = 0,
    round = 0;
  const made = new Map();

  function sheet(w, h, wash) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(w));
    canvas.height = Math.max(1, Math.ceil(h));
    const pen = canvas.getContext('2d', { willReadFrequently: !wash });
    pen.imageSmoothingQuality = 'high';
    return [canvas, pen];
  }
  // Ce qui se trouve derrière le panneau, marge comprise. Même cadrage que #app : couvrir, calé en bas.
  function behind(box, view, scale) {
    const [canvas, pen] = sheet((box.width + margin * 2) * scale, (box.height + margin * 2) * scale);
    const zoom = Math.max(view.width / photo.naturalWidth, view.height / photo.naturalHeight);
    const w = photo.naturalWidth * zoom,
      h = photo.naturalHeight * zoom;
    pen.scale(scale, scale);
    pen.drawImage(photo, (view.width - w) / 2 - (box.left - view.left) + margin, view.height - h - (box.top - view.top) + margin, w, h);
    return [canvas, pen];
  }
  function grind(node, turn) {
    const box = node.getBoundingClientRect(),
      view = app.getBoundingClientRect();
    if (!box.width || !box.height || !view.width) return;
    const key = [box.left - view.left, box.top - view.top, box.width, box.height, view.width, view.height].map(Math.round) + source;
    if (made.get(node)?.key === key) return;
    const [near, pen] = behind(box, view, ratio);
    const cols = near.width,
      rows = near.height;
    const sharp = pen.getImageData(0, 0, cols, rows).data;
    // Flou large : l'image réduite puis agrandie avec lissage.
    const [tiny] = behind(box, view, 1 / 22);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(tiny, 0, 0, cols, rows);
    const soft = pen.getImageData(0, 0, cols, rows).data;
    const w = Math.ceil(box.width * ratio),
      h = Math.ceil(box.height * ratio),
      edge = margin * ratio;
    const [glass, ink] = sheet(w, h);
    const out = ink.createImageData(w, h);
    const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, box.width / 2, box.height / 2);
    for (let i = 0, y = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const px = (x + 0.5) / ratio - box.width / 2,
          py = (y + 0.5) / ratio - box.height / 2;
        const qx = Math.abs(px) - box.width / 2 + r,
          qy = Math.abs(py) - box.height / 2 + r;
        const corner = qx > 0 && qy > 0,
          far = corner ? Math.hypot(qx, qy) : Math.max(qx, qy);
        const force = Math.max(0, 1 - Math.max(0, r - far) / band) ** 2;
        let at = ((y + edge) * cols + x + edge) * 4;
        if (force) {
          const shift = force * bend * ratio;
          const nx = corner ? qx / far : qx > qy ? 1 : 0,
            ny = corner ? qy / far : qx > qy ? 0 : 1;
          const sx = Math.round(x + edge - Math.sign(px) * nx * shift),
            sy = Math.round(y + edge - Math.sign(py) * ny * shift);
          at = (Math.min(rows - 1, Math.max(0, sy)) * cols + Math.min(cols - 1, Math.max(0, sx))) * 4;
        }
        const clear = Math.min(0.85, force * 1.5);
        for (let c = 0; c < 3; c++) out.data[i + c] = soft[at + c] + (sharp[at + c] - soft[at + c]) * clear;
        out.data[i + 3] = 255;
      }
    ink.putImageData(out, 0, 0);
    glass.toBlob((blob) => {
      if (!blob || turn !== round || !on) return;
      const old = made.get(node);
      const url = URL.createObjectURL(blob);
      made.set(node, { key, url });
      node.style.setProperty('--lentille', `url("${url}")`);
      if (old) setTimeout(() => URL.revokeObjectURL(old.url), 500);
    }, 'image/png');
  }
  // Le fond personnel d'une discussion remplace le lagon.
  function image() {
    const own = getComputedStyle(app).getPropertyValue('--wallpaper').trim();
    return own ? own.replace(/^url\(["']?|["']?\)$/g, '') : 'assets/murs/liquid.webp';
  }
  async function polish() {
    if (!on) return;
    const turn = ++round;
    const next = image();
    if (next !== source) {
      const img = new Image();
      img.src = next;
      try {
        await img.decode();
      } catch {
        return;
      }
      if (turn !== round) return;
      photo = img;
      source = next;
    }
    for (const id of parts) grind(document.getElementById(id), turn);
  }
  const soon = () => {
    clearTimeout(wait);
    wait = setTimeout(polish, 140);
  };
  const sizes = new ResizeObserver(soon);
  const moves = new MutationObserver(soon);
  function change() {
    const wanted = root.dataset.theme === 'liquid' && !calm.matches;
    if (wanted === on) return;
    on = wanted;
    if (on) {
      for (const id of parts) sizes.observe(document.getElementById(id));
      moves.observe(app, { attributes: true, attributeFilter: ['data-edge', 'class', 'style'] });
      return soon();
    }
    sizes.disconnect();
    moves.disconnect();
    clearTimeout(wait);
    round++;
    for (const [node, { url }] of made) {
      node.style.removeProperty('--lentille');
      URL.revokeObjectURL(url);
    }
    made.clear();
    photo = null;
    source = '';
  }
  new MutationObserver(change).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  calm.addEventListener('change', change);
  change();
})();
