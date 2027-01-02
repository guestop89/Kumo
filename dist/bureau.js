'use strict';
// Pont avec l'application installée : arrière-plan, raccourcis hors de Kumo et partage d'écran direct.
const KumoBureau = (() => {
  const t = (s) => KumoI18n.t(s);
  const shell = KumoStore.desktop?.shell;
  const store = 'kumo.bureau';
  // « choisir » remplace l'ancien « ask » : on choisit désormais l'écran ou la fenêtre à chaque partage.
  let prefs = { global: true, choisir: true, mode: 'net', son: true };
  try {
    const saved = JSON.parse(localStorage.getItem(store)) || {};
    for (const k of Object.keys(prefs)) if (typeof saved[k] === typeof prefs[k]) prefs[k] = saved[k];
  } catch {
    /* Réglages de départ. */
  }
  function keep(change) {
    prefs = { ...prefs, ...change };
    try {
      localStorage.setItem(store, JSON.stringify(prefs));
    } catch {
      /* Valable pour cette fenêtre. */
    }
  }
  Voice.shareMode = prefs.mode;
  Voice.shareSound = prefs.son;
  let info = null;
  async function ask(action, value) {
    if (!shell) return null;
    const answer = await shell(action, value).catch(() => null);
    if (answer?.error) {
      notify(KumoI18n.message(answer.error));
      return null;
    }
    if (answer && 'tray' in answer) info = answer;
    return answer;
  }

  // ---- État envoyé à l'icône près de l'horloge, seulement quand il change
  let sent = '';
  function report() {
    if (!shell || !data) return;
    const unseen = data.servers.flatMap((s) => s.channels.map((c) => c.id)).reduce((n, id) => n + KumoMessages.count(id), 0);
    const value = {
      voice: !!Voice.room,
      muted: Voice.muted || Voice.deaf,
      deaf: Voice.deaf,
      unread: unseen + allDms().reduce((n, p) => n + unread(dm(who, p.id)), 0) + incoming().length,
      locale: KumoI18n.code,
    };
    const key = JSON.stringify(value);
    if (key === sent) return;
    sent = key;
    ask('status', value);
  }
  function keys() {
    return ask('keys', { enabled: prefs.global, mic: KumoShortcuts.binding('mic'), sound: KumoShortcuts.binding('sound'), leave: '' });
  }
  if (shell) {
    keys();
    setInterval(report, 2000);
    window.addEventListener('kumo-voice', report);
    KumoStore.on((msg) => {
      if (msg.type !== 'shell' || !data) return;
      if (msg.action === 'devant') return KumoOverlay.front(msg.now);
      if (msg.action === 'overlay') return KumoOverlay.toggle();
      const press = (act) => $(`#account [data-act=${act}]`)?.click();
      if (msg.action === 'mic') press('mic');
      if (msg.action === 'sound') press('sound');
      if (msg.action === 'leave' && Voice.room) Voice.stop();
      report();
    });
  }

  // ---- Partage d'écran. Par défaut il part tout de suite ; « Choisir » reste à un geste.
  // `swap` : choisir autre chose pendant un partage, sans le couper pour les autres.
  async function toggleShare(pick = prefs.choisir, swap = false) {
    if (Voice.streaming && !swap) return Voice.share();
    if (!shell) return start(swap);
    if (!pick) {
      await ask('share', { mode: 'screen' });
      return start(swap);
    }
    const found = await ask('sources');
    if (!found) return;
    if (found.system) {
      await ask('share', { mode: 'pick' });
      return start(swap);
    }
    const card = (s, i) =>
      `<button type="button" class="bu-source" data-source="${i}">${s.image ? `<img alt="" src="${esc(s.image)}">` : `<span>${icon('Monitor', 30)}</span>`}<strong class="cut">${esc(s.name)}</strong></button>`;
    const group = (title, list) => (list.length ? `<h3>${esc(t(title))}</h3><div class="bu-sources">${list.join('')}</div>` : '');
    const all = found.list.map((s, i) => [s, card(s, i)]);
    modal(
      t('Choisir quoi partager'),
      `<div class="bu-mode" role="radiogroup" aria-label="${esc(t('Qualité du partage'))}">${[
        ['net', 'Net', 'Texte et images, 1080p'],
        ['fluide', 'Fluide', '720p, 60 images par seconde'],
        ['max', 'Maximale', '1080p, 60 images par seconde'],
      ]
        .map(([id, name, note]) => `<label><input type="radio" name="bu-mode" value="${id}" ${Voice.shareMode === id ? 'checked' : ''}><span><strong>${esc(t(name))}</strong><small>${esc(t(note))}</small></span></label>`)
        .join('')}</div>${row('son', 'Partager aussi le son', 'Le jeu ou la vidéo, jamais les voix de l’appel.', prefs.son)}<div class="bu-pick" translate="no">${group('Écrans', all.filter(([s]) => s.screen).map((x) => x[1]))}${group('Fenêtres', all.filter(([s]) => !s.screen).map((x) => x[1]))}</div>`,
      'bu-window',
    );
    dialog.querySelector('.bu-mode').onchange = (e) => {
      Voice.shareMode = e.target.value;
      keep({ mode: e.target.value });
    };
    dialog.querySelector('.bu-pick').onclick = async (e) => {
      const b = e.target.closest('[data-source]');
      if (!b) return;
      dialog.close();
      await ask('share', { mode: 'pick', id: found.list[Number(b.dataset.source)].id });
      await start(swap);
      if (swap && Voice.room) KumoRoom.open(Voice.room);
    };
  }
  async function start(swap = false) {
    if (await Voice.share(swap)) notify(t('Ton écran est partagé avec le vocal.'));
  }
  // Clic droit ou appui long sur le bouton : choisir une fenêtre ou un écran précis.
  document.addEventListener('contextmenu', (e) => {
    if (!shell || !e.target.closest('[data-ka-screen=share]')) return;
    e.preventDefault();
    toggleShare(true);
  });

  // ---- Réglages
  const row = (id, title, note, on, off = false) =>
    `<label class="st-row"><span class="st-desc"><strong>${esc(t(title))}</strong><small>${esc(t(note))}</small></span><input type="checkbox" role="switch" data-bu="${id}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}></label>`;
  const setting = (group) =>
    !shell
      ? ''
      : group(
          t('Application'),
          row('background', 'Rester en arrière-plan', 'Fermer la fenêtre range Kumo près de l’horloge : tu restes joignable et en vocal.', info?.background !== false) +
            row('startup', 'Lancer avec l’ordinateur', 'Kumo démarre rangé, sans ouvrir de fenêtre.', !!info?.startup),
        );
  const shareSetting = () => (shell ? row('choisir', 'Choisir quoi partager à chaque fois', 'Sinon, un clic partage tout de suite l’écran où se trouve Kumo. Un clic droit permet toujours de choisir.', prefs.choisir) : '') + (navigator.mediaDevices?.getDisplayMedia ? row('son', 'Partager aussi le son', 'Le jeu ou la vidéo, jamais les voix de l’appel.', prefs.son) + quality() : '');
  const quality = () =>
    `<label class="st-row"><span class="st-desc"><strong>${esc(t('Qualité du partage'))}</strong></span><select data-bu-mode>${[['net', 'Net · 1080p, 30 images'], ['fluide', 'Fluide · 720p, 60 images'], ['max', 'Maximale · 1080p, 60 images']].map(([id, name]) => `<option value="${id}" ${Voice.shareMode === id ? 'selected' : ''}>${esc(t(name))}</option>`).join('')}</select></label>`;
  document.addEventListener('change', (e) => {
    if (!('buMode' in (e.target.dataset || {}))) return;
    Voice.shareMode = e.target.value;
    keep({ mode: e.target.value });
  });
  function keySetting(group) {
    if (!shell) return '';
    const bad = info?.failed?.length;
    return (
      group(
        t('Hors de Kumo'),
        row('global', 'Micro et son depuis n’importe où', 'Tes raccourcis marchent aussi dans un jeu ou une autre application pendant un vocal.', prefs.global) +
          (bad ? `<p class="bu-note bu-bad">${esc(t('Un raccourci est déjà pris par un autre logiciel. Choisis-en un autre plus haut.'))}</p>` : ''),
      ) +
      (info?.wayland
        ? `<section class="st-section"><details class="bu-more"><summary>${esc(t('Si le raccourci ne répond pas hors de Kumo'))}</summary>
          <p>${esc(t('Sous Wayland, c’est ton bureau qui décide. Associe ces commandes à des touches dans ses réglages clavier :'))}</p>
          ${[
            ['Micro', '--micro'],
            ['Son', '--son'],
            ['Raccrocher', '--raccrocher'],
            ['Affichage en jeu', '--overlay'],
          ]
            .map(([name, flag]) => `<div class="bu-command"><span>${esc(t(name))}</span><code translate="no">${esc(info.command + ' ' + flag)}</code><button type="button" class="icon" data-bu-copy="${esc(info.command + ' ' + flag)}" aria-label="${esc(t('Copier'))}" title="${esc(t('Copier'))}">${icon('Copy', 16)}</button></div>`)
            .join('')}</details></section>`
        : '')
    );
  }
  document.addEventListener('change', async (e) => {
    const id = e.target.dataset?.bu;
    if (!id) return;
    const on = e.target.checked;
    if (id === 'choisir') return keep({ choisir: on });
    if (id === 'son') {
      Voice.shareSound = on;
      return keep({ son: on });
    }
    if (id === 'global') {
      keep({ global: on });
      return keys();
    }
    if (!(await ask('set', { key: id, on }))) e.target.checked = !on;
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-bu-copy]');
    if (!b) return;
    try {
      await navigator.clipboard.writeText(b.dataset.buCopy);
      notify(t('Copié'));
    } catch {
      getSelection().selectAllChildren(b.previousElementSibling);
    }
  });
  return { setting, shareSetting, keySetting, keys, toggleShare, report, get info() { return info; } };
})();
