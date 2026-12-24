'use strict';
// Réaction locale au texte déjà reçu. Aucun signal séparé, même en conversation chiffrée.
const KumoCelebrate = (() => {
  let scene,
    timeout,
    next = 0;
  function dismiss() {
    clearTimeout(timeout);
    scene?.remove();
    scene = null;
  }
  function play() {
    if (
      scene ||
      Date.now() < next ||
      document.hidden ||
      !data ||
      !KumoThemes.motion() ||
      document.querySelector('dialog[open]') ||
      $('#chat').hidden ||
      home()
    )
      return;
    if (data.settings.reducedMotion || me().status === 'busy' || muted[profileKey(cid)]) return;
    next = Date.now() + 45000;
    scene = document.createElement('section');
    scene.id = 'kumo-festival';
    scene.setAttribute('role', 'status');
    scene.innerHTML = `<div class="nova-shine"></div><div class="nova-trail"></div>
      <div class="nova-announce"><div>Et bien…</div><strong>c’est <em>Sana !</em></strong></div>
      <button type="button" aria-label="Fermer la surprise">Passer ${icon('X', 17)}</button>`;
    const trail = scene.querySelector('.nova-trail');
    const frames = Array.from({ length: 32 }, (_, i) => ({
      backgroundPosition: ((i % 8) * 100) / 7 + '% ' + (Math.floor(i / 8) * 100) / 3 + '%',
      offset: i / 32,
      easing: 'steps(1,end)',
    }));
    frames.push({ backgroundPosition: '0% 0%', offset: 1 });
    for (let i = 0; i < 18; i++) {
      const star = document.createElement('i');
      const spin = document.createElement('b');
      const size = i < 3 ? 90 + i * 30 : 22 + Math.random() * 56;
      star.style.setProperty('--nova-size', size + 'px');
      star.appendChild(spin);
      trail.appendChild(star);
      const duration = 2850 + Math.random() * 1900;
      const delay = i < 3 ? i * 230 : Math.random() * 1500;
      spin.animate(frames, { duration: 1450 + Math.random() * 900, iterations: Infinity, delay: -i * 127 });
      const x = -55 + ((i + 0.5) * 110) / 18,
        y = Math.random() * 20;
      star.animate(
        [
          { transform: `translate(${x - 12}vw,65vh) rotate(-35deg) scale(.5)`, opacity: 0 },
          { opacity: 0.95, offset: 0.21 },
          {
            transform: `translate(${x}vw,${Math.abs(x) < 20 ? -30 - y : -10 - y}vh) rotate(5deg) scale(1)`,
            offset: 0.52,
          },
          { opacity: 0.9, offset: 0.78 },
          { transform: `translate(${x + 24}vw,72vh) rotate(65deg) scale(.72)`, opacity: 0 },
        ],
        { duration, delay, fill: 'both', easing: 'cubic-bezier(.15,.55,.72,.68)' },
      );
    }
    scene.onclick = dismiss;
    document.body.append(scene);
    timeout = setTimeout(dismiss, 5350);
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (scene && e.key === 'Escape') {
        e.stopImmediatePropagation();
        dismiss();
      }
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) dismiss();
  });
  return { play, dismiss };
})();
