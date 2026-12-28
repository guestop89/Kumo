'use strict';
// Effets visuels : nouveau message, arrivée en vocal, et symbole vocal à côté des pseudos.
const KumoNotif = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, values) => t(s).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
  const moving = () => KumoThemes.motion();
  const styles = [
    ['comete', 'Comète', 'Une étincelle part de la discussion et ouvre la carte.'],
    ['halo', 'Halo', 'Des ondes de lumière autour du portrait.'],
    ['bulles', 'Bulles', 'Des bulles montent derrière la carte.'],
    ['sobre', 'Sobre', 'La carte seule, sans effet.'],
  ];
  const key = 'kumo.notif';
  let chosen = 'comete';
  try {
    const saved = localStorage.getItem(key);
    if (styles.some(([id]) => id === saved)) chosen = saved;
  } catch {
    /* Stockage refusé : l'effet de départ reste actif. */
  }

  // ---- Cartes
  let deck;
  function shelf() {
    if (!deck) {
      deck = document.createElement('div');
      deck.id = 'kn';
      deck.setAttribute('role', 'status');
      if (deck.showPopover) deck.popover = 'manual';
      document.body.append(deck);
    }
    // Replacé au-dessus : une fenêtre a pu s'ouvrir depuis.
    if (deck.matches?.(':popover-open')) deck.hidePopover();
    deck.showPopover?.();
    return deck;
  }
  function origin(channel) {
    const space = channel && indexView().spaceOf.get(channel);
    const s = space && data.servers.find((x) => x.id === space);
    const tile =
      s && s.kind !== 'group'
        ? document.querySelector(`#servers [data-act=server][data-id="${CSS.escape(space)}"]`)
        : document.querySelector('#servers .home');
    const r = tile?.getBoundingClientRect();
    return r?.width && r.right > 0 ? r : null;
  }
  function overlay(cls, x, y, color, life) {
    const el = document.createElement('i');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${x}px;top:${y}px;--kn:${color}`;
    shelf().append(el);
    setTimeout(() => el.remove(), life);
    return el;
  }
  function pulse(rect, color) {
    if (!rect || !moving() || chosen === 'sobre') return;
    overlay('kn-ring', rect.left + rect.width / 2, rect.top + rect.height / 2, color, 1300);
  }
  function comet(rect, node, color) {
    const to = node.getBoundingClientRect(),
      from = rect || { left: innerWidth / 2, top: innerHeight, width: 0, height: 0 };
    const x = from.left + from.width / 2,
      y = from.top + from.height / 2,
      dx = to.left + 34 - x,
      dy = to.top + 34 - y;
    const spark = overlay('kn-comet', x, y, color, 620);
    spark.style.rotate = Math.atan2(dy, dx) + 'rad';
    const end = dx + 'px ' + dy + 'px';
    spark.animate(
      [
        { translate: '0 0', scale: '0.2 1', opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { translate: end, scale: '1 1', opacity: 1, offset: 0.92 },
        { translate: end, scale: '0.1 1', opacity: 0 },
      ],
      { duration: 480, easing: 'cubic-bezier(.5,.05,.4,1)', fill: 'both' },
    );
  }
  function sparks(node, count) {
    const host = node.querySelector('.kn-face');
    for (let i = 0; i < count; i++) {
      const s = document.createElement('i');
      s.className = 'kn-spark';
      s.style.cssText = `--a:${(360 / count) * i + Math.random() * 18}deg;--l:${30 + Math.random() * 18}px;--w:${Math.random() * 90}ms`;
      host.append(s);
    }
  }
  function bubbles(node) {
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('i');
      b.className = 'kn-bubble';
      b.style.cssText = `--x:${6 + i * 11 + Math.random() * 6}%;--s:${7 + Math.random() * 14}px;--w:${i * 60 + Math.random() * 160}ms`;
      node.append(b);
    }
  }
  function close(node) {
    clearTimeout(node.timer);
    if (!node.isConnected || node.classList.contains('gone')) return;
    node.classList.add('gone');
    setTimeout(
      () => {
        node.remove();
        if (deck && !deck.childElementCount && deck.matches?.(':popover-open')) deck.hidePopover();
      },
      moving() ? 240 : 0,
    );
  }
  function show({ p, id, title, where, text, open, rect, color = p.color || '#85b9ff', life = 5200 }) {
    const box = shelf();
    // Une seule carte par discussion : la suivante la remplace et compte les messages.
    const old = id && [...box.children].find((x) => x.dataset?.id === id && !x.classList.contains('gone'));
    const n = old ? Number(old.dataset.n) + 1 : 1;
    if (old) {
      clearTimeout(old.timer);
      old.remove();
    }
    const cards = [...box.querySelectorAll('.kn-card:not(.gone)')];
    if (cards.length > 2) close(cards[0]);
    const node = document.createElement('div');
    node.className = `kn-card kn-${chosen}${old ? ' again' : ''}`;
    if (id) node.dataset.id = id;
    node.dataset.n = n;
    node.style.setProperty('--kn', color);
    node.style.setProperty('--life', life + 'ms');
    node.innerHTML = `<button type="button" class="kn-open"><span class="kn-face">${face(p, 44)}</span>
      <span class="kn-text"><span class="kn-head"><strong class="cut">${esc(title)}</strong>${n > 1 ? `<b>${n}</b>` : ''}</span>
      ${where ? `<small class="cut">${esc(where)}</small>` : ''}<span class="kn-body">${esc(text)}</span></span></button>
      <button type="button" class="icon kn-shut" aria-label="${esc(t('Fermer'))}">${icon('X', 15)}</button><i class="kn-time" aria-hidden="true"></i>`;
    node.setAttribute('translate', 'no');
    node.querySelector('.kn-open').onclick = () => {
      close(node);
      open?.();
    };
    node.querySelector('.kn-shut').onclick = () => close(node);
    const arm = () => (node.timer = setTimeout(() => close(node), life));
    node.onmouseenter = () => clearTimeout(node.timer);
    node.onmouseleave = arm;
    box.append(node);
    arm();
    if (moving() && !document.hidden) {
      pulse(rect, color);
      if (chosen === 'comete') {
        if (!old) comet(rect, node, color);
        sparks(node, old ? 6 : 11);
      }
      if (chosen === 'bulles') bubbles(node);
    }
    return node;
  }
  function message(m, where, text) {
    const p = person(m.author);
    if (!p) return;
    KumoSpecial.react('message');
    show({
      p,
      id: m.thread || m.channel,
      title: p.name,
      where,
      text,
      rect: origin(m.channel),
      open: () => KumoAlerts.visit({ id: m.id, channel: m.channel, thread: m.thread || null, who }),
    });
  }
  function friend(p) {
    if (!p) return;
    show({
      p,
      id: 'ami',
      title: p.name,
      where: '',
      text: t('Nouvelle demande d’ami.'),
      rect: origin(''),
      open: () => {
        friendTab = 'pending';
        go('', 'friends');
      },
    });
  }

  // ---- Arrivée et départ en vocal
  function voice(kind, member, label) {
    const p = person(member);
    if (!p) return;
    const leaving = kind === 'leave';
    if (!leaving && member !== who) KumoSpecial.react('vocal');
    document.querySelector('.kn-voice')?.remove();
    const node = document.createElement('div');
    node.className = `kn-voice ${leaving ? 'kn-out' : 'kn-in'}`;
    node.style.setProperty('--kn', leaving ? '#f08a96' : p.color || '#35d48b');
    node.setAttribute('role', 'status');
    node.setAttribute('translate', 'no');
    node.innerHTML = `<span class="kn-stage" aria-hidden="true"><i></i><i></i><i></i>${face(p, 52)}<span class="kn-mark">${icon(leaving ? 'PhoneOff' : 'Headphones', 13)}</span></span>
      <span class="kn-say"><strong class="cut">${esc(label)}</strong><span class="kn-bars" aria-hidden="true">${'<i></i>'.repeat(16)}</span></span>`;
    // Sous la fenêtre du vocal si elle est ouverte, sinon au-dessus de la saisie.
    // La fenêtre du vocal s'ouvre juste après sa propre arrivée : l'attendre pour rester devant elle.
    setTimeout(
      () => {
        (dialog.open ? dialog : document.body).append(node);
        setTimeout(() => node.remove(), 2700);
      },
      member === who && !leaving ? 160 : 0,
    );
  }

  // ---- Symbole vocal à côté du pseudo
  const slot = (id) => `<span class="vx" data-vx="${id}"></span>`;
  // Le serveur n'annonce que les vocaux auxquels ce compte a accès ; details() revérifie ici.
  function room(id) {
    const at = id === who ? Voice.room : KumoCalls.where(id);
    return at ? KumoRoom.details(at) : null;
  }
  function paint() {
    if (!data) return;
    for (const el of document.querySelectorAll('[data-vx]')) {
      const at = room(Number(el.dataset.vx));
      const on = at ? at.id : '';
      if ((el.dataset.on || '') === on) continue;
      if (!at) {
        delete el.dataset.on;
        el.removeAttribute('title');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
        el.replaceChildren();
        continue;
      }
      const label = fill('En vocal · {salon}', { salon: at.friend ? at.label : at.name });
      el.dataset.on = on;
      el.title = label;
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', label);
      el.innerHTML = icon('Volume2', 14);
    }
    for (const el of document.querySelectorAll('[data-vx-card]')) {
      const id = Number(el.dataset.vxCard),
        at = room(id);
      const state = at ? at.id + (Voice.room === at.id) : '';
      if ((el.dataset.on || '') === state) continue;
      el.dataset.on = state;
      el.innerHTML = at
        ? `<div class="vx-card">${icon('AudioLines', 19)}<span><strong>${esc(t('En vocal'))}</strong><small class="cut" translate="no">${esc(at.friend ? at.label : at.name + ' · ' + at.label)}</small></span>
          <button type="button" class="secondary compact" data-vx-go="${esc(at.id)}">${esc(t(Voice.room === at.id ? 'Voir' : 'Rejoindre'))}</button></div>`
        : '';
    }
  }
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('kumo-roster', paint);
  window.addEventListener('kumo-voice', paint);
  document.addEventListener(
    'click',
    (e) => {
      const mark = e.target.closest('[data-vx][data-on]');
      const join = e.target.closest('[data-vx-go]');
      if (!mark && !join) return;
      e.preventDefault();
      e.stopPropagation();
      const id = mark ? mark.dataset.on : join.dataset.vxGo;
      if (dialog.open) dialog.close();
      KumoRoom.open(id);
    },
    true,
  );

  // ---- Réglage, dans Paramètres › Notifications
  const setting = (group) =>
    group(
      t('Effet des notifications'),
      `<div class="kn-choices" role="radiogroup" aria-label="${esc(t('Effet des notifications'))}">${styles
        .map(
          ([id, name, note]) =>
            `<label><input type="radio" name="kn-style" value="${id}" ${id === chosen ? 'checked' : ''}><span><strong>${esc(t(name))}</strong><small>${esc(t(note))}</small></span></label>`,
        )
        .join('')}</div><button type="button" class="st-row st-link" data-kn-try>${icon('Sparkles', 20)}<span class="st-desc"><strong>${esc(t('Essayer l’effet'))}</strong></span></button>`,
    );
  const demo = () =>
    show({ p: me(), id: 'essai', title: me().name, where: t('Aperçu'), text: t('Voici tes prochaines notifications.'), rect: origin('') });
  document.addEventListener('change', (e) => {
    if (e.target.name !== 'kn-style') return;
    chosen = e.target.value;
    try {
      localStorage.setItem(key, chosen);
    } catch {
      /* Valable pour cette page. */
    }
    demo();
  });
  document.addEventListener('click', (e) => e.target.closest('[data-kn-try]') && demo());
  return { message, friend, voice, slot, setting, show };
})();
