'use strict';
// Raccourcis clavier, propres à cet appareil et modifiables.
const KumoShortcuts = (() => {
  const t = (s) => KumoI18n.t(s);
  const store = 'kumo.shortcuts';
  const actions = {
    search: ['Chercher un ami ou un message', 'Ctrl+K'],
    jump: ['Aller vite à…', 'Ctrl+J'],
    focus: ['Mode concentration', 'Ctrl+Shift+F'],
    previous: ['Discussion précédente', 'Alt+ArrowUp'],
    next: ['Discussion suivante', 'Alt+ArrowDown'],
    unread: ['Prochaine discussion non lue', 'Alt+Shift+ArrowDown'],
    mic: ['Couper ou activer le micro', 'Ctrl+Shift+M'],
    sound: ['Couper ou activer le son', 'Ctrl+Shift+D'],
    overlay: ['Ouvrir l’affichage en jeu', 'Shift+F1'],
    settings: ['Ouvrir les paramètres', 'Ctrl+,'],
    help: ['Afficher les raccourcis', 'Ctrl+/'],
  };
  // Touches que le système, le navigateur ou la saisie de texte utilisent déjà.
  const reserved = new Set(
    'Ctrl+A Ctrl+C Ctrl+V Ctrl+X Ctrl+Z Ctrl+Y Ctrl+Shift+Z Ctrl+Shift+V Ctrl+N Ctrl+T Ctrl+W Ctrl+Q Ctrl+R Ctrl+Shift+N Ctrl+Shift+T Ctrl+Shift+W Ctrl+Enter Alt+F4 Alt+Tab Ctrl+Tab F5 F11 F12'.split(
      ' ',
    ),
  );
  let custom = {};
  try {
    const saved = JSON.parse(localStorage.getItem(store)) || {};
    for (const id of Object.keys(actions))
      if (typeof saved[id] === 'string' && saved[id].length < 40 && allowed(saved[id])) custom[id] = saved[id];
  } catch {}
  const binding = (id) => custom[id] || actions[id][1];
  function allowed(combo) {
    return (/^(Ctrl|Alt)\+/.test(combo) || /^(?:Shift\+)?F\d{1,2}$/.test(combo)) && !reserved.has(combo);
  }
  // « Ctrl+Shift+M ». Cmd vaut Ctrl sur Mac. AltGr sert à écrire, jamais à un raccourci.
  function read(e) {
    if (e.isComposing || e.getModifierState?.('AltGraph')) return '';
    let key = e.key;
    if (['Control', 'Shift', 'Alt', 'Meta', 'Dead', 'Unidentified'].includes(key)) return '';
    // Clavier russe ou autre : la position de la touche remplace la lettre.
    if (key.length === 1 && !/^[\x21-\x7e]$/.test(key) && /^Key[A-Z]$/.test(e.code)) key = e.code[3];
    if (key === ' ') key = 'Space';
    const symbol = key.length === 1 && !/[a-z]/i.test(key);
    if (key.length === 1) key = key.toUpperCase();
    // Un symbole peut demander Maj selon le clavier : seule la touche obtenue compte.
    return (
      (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && !symbol ? 'Shift+' : '') + key
    );
  }
  const is = (id, e) => read(e) === binding(id);
  const words = { Shift: 'Maj', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espace' };
  const show = (combo) =>
    combo
      .split(/\+(?=.)/)
      .map((k) => (k === 'Ctrl' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : t(words[k] || k)))
      .join(' + ');

  function rows() {
    return [...document.querySelectorAll('#channels :is([data-act=channel],[data-act=dm],[data-act=kg-open])')];
  }
  function step(delta) {
    const list = rows();
    if (!list.length) return;
    const at = list.findIndex((el) => el.classList.contains('active'));
    const next = at < 0 ? (delta > 0 ? 0 : list.length - 1) : (at + delta + list.length) % list.length;
    list[next].click();
    rows()[next]?.scrollIntoView({ block: 'nearest' });
  }
  function nextUnread() {
    const list = [
      ...allDms().map((p) => ['', dm(who, p.id)]),
      ...data.servers.flatMap((s) => s.channels.filter((c) => c.group !== 2).map((c) => [s.id, c.id])),
    ];
    const at = list.findIndex(([, id]) => id === cid);
    const hit = [...list.slice(at + 1), ...list.slice(0, Math.max(0, at))].find(
      ([, id]) => unread(id) || KumoMessages.count(id),
    );
    if (hit) go(...hit);
    else notify(t('Tout est lu.'));
  }
  const row = (id) => `<div class="st-row"><span>${esc(t(actions[id][0]))}</span><kbd>${esc(show(binding(id)))}</kbd></div>`;
  function help() {
    modal(
      t('Raccourcis clavier'),
      `<div class="key-help">${Object.keys(actions).map(row).join('')}</div>
      <div class="form-actions"><button type="button" class="secondary" id="key-edit">${esc(t('Modifier'))}</button></div>`,
      'key-modal',
    );
    $('#key-edit').onclick = () => {
      dialog.close();
      KumoSettings.open('keys');
    };
  }
  const run = {
    jump: () => KumoVivant.jump(),
    focus: () => KumoPratique.focus(),
    previous: () => step(-1),
    next: () => step(1),
    unread: nextUnread,
    mic: () => $('#account [data-act=mic]')?.click(),
    sound: () => $('#account [data-act=sound]')?.click(),
    overlay: () => KumoOverlay.toggle(),
    help,
  };

  let listening = null;
  document.addEventListener(
    'keydown',
    (e) => {
      if (!data || app.hidden) return;
      if (listening) return capture(e);
      const combo = read(e);
      const id = combo && Object.keys(run).find((k) => binding(k) === combo);
      if (!id) return;
      const busy = document.querySelector('dialog[open]');
      if (id === 'help' && dialog.matches('.key-modal[open]')) dialog.close();
      else if (busy && id !== 'mic' && id !== 'sound') return;
      else if (e.repeat && id !== 'previous' && id !== 'next') return e.preventDefault();
      else run[id]();
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  // Page « Raccourcis » des paramètres.
  function settings(description) {
    listening = null;
    return `<section class="st-section" id="key-settings"><h3>${esc(t('Raccourcis modifiables'))}</h3><div class="st-set">
      ${Object.keys(actions)
        .map(
          (id) =>
            `<div class="st-row">${description(t(actions[id][0]))}<button type="button" class="key-pick" data-key-edit="${id}" aria-label="${esc(t(actions[id][0]) + ' · ' + show(binding(id)))}"><kbd>${esc(show(binding(id)))}</kbd></button></div>`,
        )
        .join('')}</div>
      <p class="key-note" role="status">${esc(t('Choisis un raccourci, puis appuie sur les nouvelles touches.'))}</p>
      <button type="button" class="secondary compact" data-keys-reset ${Object.keys(custom).length ? '' : 'disabled'}>${esc(t('Tout réinitialiser'))}</button></section>`;
  }
  function redraw(message = '', focus = '') {
    const old = $('#key-settings');
    if (!old) return;
    const template = document.createElement('template');
    template.innerHTML = settings((title) => '<span class="st-desc"><strong>' + esc(title) + '</strong></span>');
    old.replaceWith(template.content);
    if (message) say(message);
    if (focus) $(`[data-key-edit="${focus}"]`)?.focus();
  }
  function say(message, error = false) {
    const note = $('#key-settings .key-note');
    note.textContent = message;
    note.classList.toggle('st-error', error);
  }
  function save() {
    try {
      localStorage.setItem(store, JSON.stringify(custom));
    } catch {}
    KumoBureau.keys();
  }
  function capture(e) {
    const id = listening;
    if (!$('#key-settings')) return (listening = null);
    if (e.key === 'Tab') return redraw();
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') return redraw('', id);
    const combo = read(e);
    if (!combo) return;
    if (!allowed(combo))
      return say(
        t(reserved.has(combo) ? 'Ces touches sont déjà prises par le système.' : 'Ajoute Ctrl ou Alt à la touche.'),
        true,
      );
    const other = Object.keys(actions).find((k) => k !== id && binding(k) === combo);
    if (other)
      return say(KumoMessages.fill('Déjà utilisé par « {nom} ».', { nom: t(actions[other][0]) }), true);
    if (combo === actions[id][1]) delete custom[id];
    else custom[id] = combo;
    save();
    redraw(t('Raccourci enregistré.'), id);
  }
  $('#settings').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-key-edit]');
    if (pick) {
      redraw();
      listening = pick.dataset.keyEdit;
      const button = $(`[data-key-edit="${listening}"]`);
      button.classList.add('waiting');
      button.firstElementChild.textContent = t('Appuie sur les touches…');
      button.focus();
      return;
    }
    if (listening) redraw();
    if (e.target.closest('[data-keys-reset]')) {
      custom = {};
      save();
      redraw(t('Raccourcis d’origine rétablis.'));
    }
  });
  $('#settings').addEventListener('close', () => (listening = null));
  return { is, settings, show, binding };
})();
