'use strict';
// Mouvements d'ensemble : la sélection glisse d'un choix à l'autre, les listes arrivent en cascade, les images
// se dévoilent, les cartes suivent le pointeur. Uniquement des transformations et des opacités, et rien du tout
// quand les animations sont coupées.
const KumoMouvements = (() => {
  const on = () => typeof KumoThemes !== 'undefined' && KumoThemes.motion() && !document.hidden;
  const ease = 'cubic-bezier(.2,.8,.3,1)',
    spring = 'cubic-bezier(.2,1.5,.4,1)';
  const later = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
  const onScreen = (r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight;

  // ---- Arrivée en cascade, limitée à ce qui se voit
  function cascade(nodes, { x = 0, y = 12, step = 32, time = 300, max = 14 } = {}) {
    let i = 0;
    for (const el of nodes) {
      if (i >= max) break;
      if (!onScreen(el.getBoundingClientRect())) continue;
      el.animate([{ opacity: 0, translate: `${x}px ${y}px` }, { opacity: 1, translate: '0 0' }], { duration: time, delay: i++ * step, easing: ease, fill: 'backwards' });
    }
    return i;
  }
  const all = (s, from = document) => [...from.querySelectorAll(s)];

  // ---- La sélection glisse de l'ancien choix au nouveau
  const groups = [
    '#channels .channel.active, #sidebar .user-row.active',
    '#friends .kf-tabs [aria-pressed=true]',
    '.pr-tabs [aria-pressed=true]',
    '.sx-tiles [aria-pressed=true]',
    '.st-side [aria-current=page]',
  ];
  const snap = () =>
    groups.map((s) => {
      const el = document.querySelector(s);
      return el && { el, key: el.dataset.id || el.dataset.page || el.dataset.prTab || el.textContent, r: el.getBoundingClientRect() };
    });
  function glide(before) {
    const now = snap();
    before.forEach((a, i) => {
      const b = now[i];
      if (!a || !b || a.key === b.key || !a.r.width || !b.r.width || Math.abs(a.r.left - b.r.left) + Math.abs(a.r.top - b.r.top) < 6) return;
      const host = b.el.closest('dialog') || document.body,
        base = host === document.body ? { left: 0, top: 0 } : host.getBoundingClientRect(),
        look = getComputedStyle(b.el),
        ghost = document.createElement('i');
      ghost.className = 'km-glisse';
      ghost.style.cssText = `left:${b.r.left - base.left + (host.scrollLeft || 0)}px;top:${b.r.top - base.top + (host === document.body ? 0 : host.scrollTop)}px;width:${b.r.width}px;height:${b.r.height}px;border-radius:${look.borderRadius};position:${host === document.body ? 'fixed' : 'absolute'}`;
      host.append(ghost);
      const run = ghost.animate(
        [
          { transform: `translate(${a.r.left - b.r.left}px,${a.r.top - b.r.top}px) scale(${a.r.width / b.r.width},${a.r.height / b.r.height})`, opacity: 0.55 },
          { transform: 'none', opacity: 0.4, offset: 0.75 },
          { transform: 'none', opacity: 0 },
        ],
        { duration: 330, easing: ease },
      );
      run.onfinish = run.oncancel = () => ghost.remove();
    });
  }

  // ---- Ce qui suit un clic : quelle zone vient de changer ?
  const areas = {
    inbox: () => cascade(all('#friends .friend-row, #channels .user-row'), { x: -10, y: 0 }),
    'friend-tab': () => cascade(all('#friends .friend-row')),
    server: () => cascade(all('#channels .category, #channels .channel, #channels .in-voice, #members .user-row'), { x: -12, y: 0, step: 22, max: 18 }),
    collapse: (id) => {
      const head = document.querySelector(`#channels [data-act=collapse][data-id="${CSS.escape(id)}"]`);
      if (!head) return;
      const open = head.getAttribute('aria-expanded') === 'true';
      head.querySelector('svg')?.animate([{ rotate: open ? '-90deg' : '90deg' }, { rotate: '0deg' }], { duration: 240, easing: ease });
      if (!open) return;
      const top = head.getBoundingClientRect().top;
      const next = all('#channels [data-act=collapse]').map((el) => el.getBoundingClientRect().top).find((y) => y > top + 1) ?? Infinity;
      cascade(all('#channels .channel, #channels .user-row').filter((el) => { const y = el.getBoundingClientRect().top; return y > top && y < next; }), { y: -8, step: 24, time: 220 });
    },
    activity: () => page(),
  };
  function page() {
    cascade(all('#pr-levels:not([hidden]) > *, #pr-stats:not([hidden]) > section'), { y: 18, step: 55, time: 380, max: 7 });
    all('#pr-stats:not([hidden]) .sx-tiles strong').forEach((el, i) =>
      el.animate([{ opacity: 0, transform: 'translateY(60%)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 140 + i * 60, easing: spring, fill: 'backwards' }),
    );
  }
  document.addEventListener(
    'click',
    (e) => {
      if (!on() || !(e.target instanceof Element)) return;
      const b = e.target.closest('button');
      if (!b || b.closest('#jx')) return;
      const before = snap(),
        { act, id, prTab, page: section } = b.dataset;
      const place = b.getBoundingClientRect(),
        settings = !!b.closest('.st-side');
      later(() => {
        if (!on()) return;
        glide(before);
        areas[act]?.(id);
        if (prTab) page();
        if (section && settings) cascade(all('.st-inner > *'), { y: 14, step: 45, max: 8 });
        // Un nouvel ami : une grande gerbe là où tu as dit oui.
        if (act === 'accept') KumoClics.sparks(place.left + place.width / 2, place.top + place.height / 2, ['#ff8fb0', '#ffd76b', '#8fe6c0', '#8fb4ff'], 18, 84);
      });
    },
    true,
  );

  // ---- Première ouverture : l'appli se met en place, une seule fois
  const tiles = document.getElementById('servers');
  const first = new MutationObserver(() => {
    if (!tiles.querySelector('.tile')) return;
    first.disconnect();
    if (!on()) return;
    later(() => {
      all('#servers .tile').forEach((el, i) => el.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], { duration: 420, delay: i * 45, easing: spring, fill: 'backwards' }));
      areas.server();
      areas.inbox();
      document.getElementById('account')?.animate([{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], { duration: 420, delay: 160, easing: ease, fill: 'backwards' });
    });
  });
  if (tiles) first.observe(tiles, { childList: true });

  // ---- Images reçues : elles se dévoilent à leur premier affichage
  const seen = new Set();
  document.getElementById('messages')?.addEventListener(
    'load',
    (e) => {
      const img = e.target;
      if (img.localName !== 'img' || !img.closest('.picture, .mz-sticker')) return;
      const key = (img.closest('.msg')?.dataset.mid || '') + (img.closest('[data-index]')?.dataset.index || '');
      // Un envoi confirmé remplace sa version locale : l'image a déjà été dévoilée.
      if (img.closest('.msg.own') && !key.startsWith('local-')) return;
      if (seen.has(key)) return;
      seen.add(key);
      if (seen.size > 600) seen.delete(seen.values().next().value);
      if (on()) img.animate([{ opacity: 0, filter: 'blur(14px)', scale: 1.05 }, { opacity: 1, filter: 'blur(0)', scale: 1 }], { duration: 420, easing: ease });
    },
    true,
  );

  // ---- Vocal : ceux qui arrivent prennent leur place, la barre d'appel monte
  const who = (el) => (el.classList.contains('kr-tile') ? 'k' : 'v') + (el.dataset.kvUser || el.dataset.id || el.querySelector('[data-face]')?.dataset.face || '');
  let present = null,
    queued = 0;
  function voices() {
    queued = 0;
    const list = all('#channels .in-voice, .kr-window .kr-tile'),
      now = new Set(list.map(who));
    if (present && on())
      for (const el of list) {
        if (present.has(who(el))) continue;
        el.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.65 }, { transform: 'none' }], { duration: 380, easing: ease });
      }
    present = now;
  }
  const watchVoices = new MutationObserver(() => (queued ||= requestAnimationFrame(voices)));
  for (const el of [document.getElementById('channels'), document.getElementById('modal')]) if (el) watchVoices.observe(el, { childList: true, subtree: true });
  const call = document.getElementById('call');
  let calling = false;
  if (call)
    new MutationObserver(() => {
      const live = call.childElementCount > 0;
      if (live && !calling && on()) call.animate([{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: spring });
      calling = live;
    }).observe(call, { childList: true });

  // ---- Cartes inclinées sous la souris
  const cards = '.jx-ouverte, .sx-tiles button, .theme-choice, .ks-carte:not(.ks-ferme), .kr-tile, .pr-hero';
  let tilted = null;
  const flat = () => {
    if (!tilted) return;
    tilted.style.removeProperty('--km-x');
    tilted.style.removeProperty('--km-y');
    tilted.classList.remove('km-penche');
    tilted = null;
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      const card = on() && e.target instanceof Element ? e.target.closest(cards) : null;
      if (card !== tilted) flat();
      if (!card) return;
      if (!tilted && getComputedStyle(card).rotate !== 'none') return;
      tilted = card;
      const r = card.getBoundingClientRect(),
        most = Math.min(7, 1100 / r.width);
      const dx = ((e.clientX - r.left) / r.width) * 2 - 1,
        dy = ((e.clientY - r.top) / r.height) * 2 - 1,
        far = Math.min(1, Math.hypot(dx, dy));
      // Axe perpendiculaire à la direction du pointeur : la carte s'enfonce sous lui.
      card.style.setProperty('--km-x', `${(-dy).toFixed(2)} ${dx.toFixed(2)} 0 ${(far * most).toFixed(2)}deg`);
      card.classList.add('km-penche');
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', flat);
  document.addEventListener('scroll', flat, { capture: true, passive: true });

  // ---- Saisie : le bouton d'envoi s'éveille, un champ refusé dit non de la tête
  const send = document.querySelector('#composer .send'),
    text = document.getElementById('draft');
  const awake = () => send?.classList.toggle('km-pret', !!text?.value.trim());
  text?.addEventListener('input', awake);
  document.getElementById('composer')?.addEventListener('submit', () => setTimeout(awake));
  document.addEventListener(
    'invalid',
    (e) => {
      // Message vide : le champ suffit à répondre, sans la bulle du navigateur.
      if (e.target === text) e.preventDefault();
      if (on()) (e.target.closest('.entry, .field') || e.target).animate([0, -7, 6, -4, 3, 0].map((x) => ({ translate: x + 'px 0' })), { duration: 340, easing: 'ease-out' });
    },
    true,
  );
  // ---- Fermeture : la fenêtre garde son contenu pendant le fondu, sauf s'il porte un mot de passe
  function vider(box) {
    const clear = () => box.open || box.replaceChildren();
    if (on() && !box.querySelector('input[type=password]')) setTimeout(clear, 170);
    else clear();
  }
  return { cascade, vider };
})();
