'use strict';
// Confort : réactions rapides, messages gardés, rappels, mise en forme, retour en non lu.
// Tout reste sur cet appareil. Le texte des messages n'est jamais recopié : seul leur numéro est gardé.
const KumoConfort = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const load = (key, initial) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Stockage refusé : valable pour cette page seulement. */
    }
  };

  // ---- Réactions rapides : les trois derniers émojis utilisés pour réagir
  let quick = [],
    owner = null;
  const usual = ['❤️', '😂', '👍', '🔥', '🎉'];
  function own() {
    const id = who + '.' + (me()?.createdAt || me()?.trackedAt || 0);
    if (owner === id) return;
    owner = id;
    const list = load('kumo.reactions.' + id, []);
    quick = Array.isArray(list) ? list.filter((e) => typeof e === 'string' && e.length < 40).slice(0, 5) : [];
    const items = load('kumo.garde.' + id, []);
    kept = Array.isArray(items) ? items.filter((x) => typeof x?.m === 'string' && typeof x.c === 'string').slice(0, 200) : [];
  }
  const favorites = (n) => {
    own();
    return [...new Set([...quick, ...usual])].filter((e) => !e.startsWith(':')).slice(0, n);
  };
  function used(emoji) {
    own();
    if (emoji.startsWith(':')) return;
    quick = [emoji, ...quick.filter((e) => e !== emoji)].slice(0, 5);
    save('kumo.reactions.' + owner, quick);
  }
  const chip = (id, emoji) =>
    `<button type="button" class="icon kq" data-act="react" data-id="${id}" data-emoji="${esc(emoji)}" title="${esc(fill('Réagir avec {emoji}', { emoji }))}" aria-label="${esc(fill('Réagir avec {emoji}', { emoji }))}">${KumoMedias.reaction(emoji)}</button>`;
  const bar = (id) => (KumoSpaces.allowed('react') ? `<span class="kq-bar">${usualOrder(id)}</span>` : '');
  // L'ordre ne change pas pendant la lecture : les boutons ne bougent pas sous la souris.
  let order = null;
  function usualOrder(id) {
    order ||= favorites(3);
    return order.map((e) => chip(id, e)).join('');
  }
  const row = (id) => (KumoSpaces.allowed('react') ? `<div class="kq-row">${favorites(5).map((e) => chip(id, e)).join('')}</div>` : '');

  // ---- Messages gardés et rappels
  let kept = [];
  const store = () => save('kumo.garde.' + owner, kept);
  const has = (id) => {
    own();
    return kept.some((x) => x.m === id);
  };
  const place = (c) => {
    const s = data.servers.find((s) => s.channels.some((x) => x.id === c));
    const other = !s && allDms().find((p) => dm(who, p.id) === c);
    return s ? [s.id, KumoGroups.isGroup(s) ? s.name : nameOf(s.channels.find((x) => x.id === c))] : other ? ['', '@' + other.name] : null;
  };
  // Seulement ce qui est encore lisible : un message supprimé ou un salon quitté disparaît de la liste.
  const alive = () => {
    own();
    return kept.filter((x) => findMsg(x.m) && place(x.c));
  };
  function keep(m, due = 0) {
    own();
    const at = kept.findIndex((x) => x.m === m.id);
    if (at >= 0) kept.splice(at, 1);
    kept.unshift({ m: m.id, c: m.channel, at: Date.now(), due });
    kept.length = Math.min(kept.length, 200);
    store();
    drawHeader();
  }
  function release(id) {
    own();
    kept = kept.filter((x) => x.m !== id);
    store();
    if (!home()) drawHeader();
  }
  const options = (m) =>
    m.local
      ? ''
      : option('kc-keep', 'Star', has(m.id) ? 'Ne plus garder' : 'Garder pour plus tard', m.id) +
        option('kc-later', 'Bell', 'Me le rappeler…', m.id) +
        (m.author !== who && !m.thread ? option('kc-unread', 'EyeOff', 'Marquer non lu', m.id) : '');
  const badge = () => {
    const n = alive().length;
    return n ? button('kc-list', 'Star', 'Messages gardés', '', 'kc-list') : '';
  };
  const when = (time) =>
    new Intl.DateTimeFormat(KumoBadges.locale(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(time);
  function delays() {
    const now = Date.now(),
      dawn = new Date();
    dawn.setDate(dawn.getDate() + 1);
    dawn.setHours(9, 0, 0, 0);
    return [
      ['Dans 20 minutes', now + 20 * 60000],
      ['Dans 1 heure', now + 3600000],
      ['Dans 3 heures', now + 3 * 3600000],
      ['Demain à 9 h', +dawn],
    ];
  }
  function list() {
    const items = alive();
    modal(
      t('Messages gardés'),
      items.length
        ? `<div class="kc-items">${items
            .map((x) => {
              const m = findMsg(x.m),
                p = person(m.author);
              return `<div class="kc-item"><button type="button" class="result" data-kc-go="${m.id}"><span class="byline">${face(p, 23)}${username(p)}<small class="cut">${esc(place(x.c)[1])}</small></span>
              <span class="snippet">${esc(KumoMessages.plain(m.text) || m.image?.name || KumoMedias.label(m))}</span>${x.due ? `<small class="kc-due">${icon('Bell', 13)}${esc(when(x.due))}</small>` : ''}</button>
              <button type="button" class="icon" data-kc-drop="${m.id}" title="${esc(t('Ne plus garder'))}" aria-label="${esc(t('Ne plus garder'))}">${icon('X', 17)}</button></div>`;
            })
            .join('')}</div><p class="hint">${esc(t('Cette liste reste sur cet appareil. Les rappels arrivent quand Kumo est ouvert.'))}</p>`
        : `<p class="hint">${esc(t('Rien de gardé. Ouvre le menu d’un message pour le garder ici.'))}</p>`,
      'kc-modal',
    );
  }
  function visit(id) {
    const m = findMsg(id),
      at = m && place(m.channel);
    if (!at) return notify(t('Cette discussion n’est plus accessible.'));
    for (const open of document.querySelectorAll('dialog[open]')) open.close();
    if (cid !== m.channel || KumoActivity.active) go(at[0], m.channel);
    if (m.thread) KumoThreads.open(m.thread, id);
    else jumpTo(id);
  }
  // Un rappel échu devient une petite carte, et une notification si Kumo est en arrière-plan.
  function ring() {
    if (!data || who === null) return;
    for (const x of alive()) {
      if (!x.due || x.due > Date.now()) continue;
      x.due = 0;
      store();
      const m = findMsg(x.m),
        text = data.settings.previews ? KumoMessages.plain(m.text).slice(0, 80) : '';
      const card = document.createElement('div');
      card.className = 'kc-bell';
      card.setAttribute('role', 'status');
      card.innerHTML = `<button type="button" data-kc-go="${m.id}">${icon('Bell', 20)}<span><strong>${esc(t('Rappel'))} · ${esc(place(x.c)[1])}</strong><small class="cut">${esc(text || t('Tu voulais revoir ce message.'))}</small></span></button><button type="button" class="icon" data-kc-shut aria-label="${esc(t('Fermer'))}">${icon('X', 16)}</button>`;
      document.body.append(card);
      if (document.hidden && data.settings.systemAlerts && 'Notification' in window && Notification.permission === 'granted')
        try {
          const n = new Notification(t('Rappel'), { body: text || t('Tu voulais revoir ce message.'), tag: 'kumo-rappel-' + m.id });
          n.onclick = () => {
            KumoStore.desktop?.focus?.();
            window.focus();
            card.remove();
            visit(m.id);
          };
        } catch {
          /* Android refuse ce type de notification : la carte suffit. */
        }
      break;
    }
  }
  setInterval(() => {
    if (!document.querySelector('.kc-bell')) ring();
  }, 15000);

  // Remettre en non lu : la discussion se ferme, sinon elle serait relue aussitôt.
  function unreadFrom(m) {
    const room = m.channel;
    go('', 'friends');
    seen[profileKey(room)] = m.time - 1;
    seen[profileKey('!' + room)] = Date.now();
    temp.set('seen', seen);
    seen[profileKey(room)] = m.time - 1;
    try {
      // `temp` garde la date la plus récente : ici, on veut justement revenir en arrière.
      const all = JSON.parse(localStorage.getItem('kumo.seen')) || {};
      all[profileKey(room)] = m.time - 1;
      localStorage.setItem('kumo.seen', JSON.stringify(all));
    } catch {
      /* Stockage refusé : valable pour cette page. */
    }
    render();
    notify(t('Marqué non lu.'));
  }

  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return;
      const act = e.target.closest('[data-act^="kc-"]');
      if (act) {
        e.stopPropagation();
        const m = findMsg(act.dataset.id);
        closePopIfAny(act.dataset.act);
        if (act.dataset.act === 'kc-list') return list();
        if (!m) return;
        if (act.dataset.act === 'kc-keep') {
          const was = has(m.id);
          was ? release(m.id) : keep(m);
          notify(t(was ? 'Message retiré de ta liste.' : 'Gardé. L’étoile en haut du salon ouvre ta liste.'));
        }
        if (act.dataset.act === 'kc-later') {
          const at = document.querySelector(`#msg-${CSS.escape(m.id)} [data-act=more]`) || act;
          popup(at, `<p class="kc-title">${esc(t('Me le rappeler…'))}</p>` + delays().map(([label, due]) => `<button class="option" data-kc-due="${due}" data-id="${m.id}">${icon('Bell', 18)}${esc(t(label))}</button>`).join(''), '', true);
        }
        if (act.dataset.act === 'kc-unread') unreadFrom(m);
        return;
      }
      const due = e.target.closest('[data-kc-due]');
      if (due) {
        const m = findMsg(due.dataset.id);
        closePop();
        if (m) keep(m, Number(due.dataset.kcDue));
        return notify(fill('Rappel prévu : {date}.', { date: when(Number(due.dataset.kcDue)) }));
      }
      const target = e.target.closest('[data-kc-go]');
      if (target) {
        target.closest('.kc-bell')?.remove();
        return visit(target.dataset.kcGo);
      }
      const drop = e.target.closest('[data-kc-drop]');
      if (drop) {
        release(drop.dataset.kcDrop);
        return list();
      }
      if (e.target.closest('[data-kc-shut]')) e.target.closest('.kc-bell').remove();
      const react = e.target.closest('[data-act=react]');
      if (react?.classList.contains('kq')) {
        used(react.dataset.emoji);
        if (!pop.hidden) setTimeout(closePop);
      }
    },
    true,
  );
  const closePopIfAny = (act) => act !== 'kc-later' && closePop();
  // La souris quitte la discussion : l'ordre des réactions rapides peut se mettre à jour.
  $('#chat').addEventListener('mouseleave', () => (order = null));

  // ---- Mise en forme : une petite barre quand du texte est sélectionné
  const marks = [
    ['**', 'G', 'Gras', 'B'],
    ['*', 'I', 'Italique', 'I'],
    ['~~', 'S', 'Barré', ''],
    ['`', '‹›', 'Code', 'E'],
    ['||', '▒', 'Spoiler', ''],
  ];
  const tools = document.createElement('div');
  tools.id = 'kc-format';
  tools.hidden = true;
  tools.setAttribute('role', 'toolbar');
  const relabel = () => {
    tools.setAttribute('aria-label', t('Mise en forme'));
    tools.innerHTML = marks
      .map(([mark, sign, name, key]) => `<button type="button" data-mark="${mark}" title="${esc(t(name) + (key ? ' (Ctrl + ' + key + ')' : ''))}" aria-label="${esc(t(name))}">${sign}</button>`)
      .join('');
  };
  $('#composer').append(tools);
  function wrap(mark) {
    const { selectionStart: a, selectionEnd: b, value } = draft;
    const size = mark.length,
      picked = value.slice(a, b);
    const around = value.slice(a - size, a) === mark && value.slice(b, b + size) === mark;
    // `*` ne doit pas être confondu avec la moitié de `**`.
    const single = mark !== '*' || (value[a - 2] !== '*' && value[b + 1] !== '*');
    draft.focus();
    if (around && single) {
      draft.setSelectionRange(a - size, b + size);
      put(picked);
      draft.setSelectionRange(a - size, b - size);
    } else {
      if (value.length + size * 2 > draft.maxLength) return;
      put(mark + picked + mark);
      draft.setSelectionRange(a + size, b + size);
    }
  }
  // Garde l'annulation du navigateur (Ctrl+Z), avec un repli si la commande manque.
  function put(text) {
    if (document.execCommand?.('insertText', false, text)) return;
    draft.setRangeText(text, draft.selectionStart, draft.selectionEnd, 'end');
    draft.dispatchEvent(new Event('input', { bubbles: true }));
  }
  tools.addEventListener('pointerdown', (e) => e.preventDefault());
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mark]');
    if (b) wrap(b.dataset.mark);
  });
  document.addEventListener('selectionchange', () => {
    const on = document.activeElement === draft && draft.selectionEnd - draft.selectionStart > 0;
    if (on && tools.hidden) relabel();
    tools.hidden = !on;
  });
  draft.addEventListener('blur', () => (tools.hidden = true));
  draft.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.isComposing) return;
    const hit = marks.find(([, , , key]) => key && key === e.key.toUpperCase());
    if (!hit) return;
    e.preventDefault();
    wrap(hit[0]);
  });

  return { bar, row, options, badge, used, list, ring, has };
})();
