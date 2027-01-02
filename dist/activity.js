'use strict';
// Durées locales par compte. La présence est facultative et éphémère.
const KumoActivity = (() => {
  const { fresh, segment, add, caption, keys } = KumoActivityCore;
  const symbols = {
    app: 'Orbit',
    voice: 'Headphones',
    stream: 'TvMinimalPlay',
    music: 'Music2',
    game: 'Gamepad2',
  };
  const connected = !!(KumoStore.shared || KumoStore.desktop);
  const live = new Map(),
    desktopMedia = !!window.kumoDesktop?.nowPlaying;
  const defaults = { game: false, cover: false, music: false, live: false, show: true, track: true };
  let key,
    prefs,
    book,
    sample,
    previous,
    timer,
    opened = false;
  let custom = [],
    own = {},
    game = '',
    art = '',
    hue = 0,
    track = null,
    reading = false,
    nextPoll = 0,
    last = '',
    sent = 0,
    savingShare = false,
    storageFailed = false;
  const flags = () => ({
    app: true,
    voice: !!Voice.room,
    stream: !!Voice.streaming,
    game: !!game,
    music: !!track,
  });
  const visible = () =>
    data.activityAllowed !== false &&
    data.settings.shareActivity === true &&
    data.settings.showOnline &&
    me().status !== 'offline';
  function load(name, fallback) {
    try {
      return JSON.parse(localStorage.getItem(name)) || fallback;
    } catch {
      storageFailed = true;
      return fallback;
    }
  }
  function save(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      storageFailed = true;
    }
  }
  function account() {
    return 'kumo.activity.1.' + who + '.' + (me().createdAt || me().trackedAt || 0);
  }
  function measure(immediate = false) {
    if (!key) return;
    const now = Date.now(),
      mono = performance.now();
    const seen = sample && prefs.track && segment(sample.time, now, mono - sample.mono, previous);
    sample = { time: now, mono };
    previous = flags();
    if (!seen || !keys.some((k) => seen.flags[k])) return;
    const source = key;
    function write() {
      if (source !== key || !prefs.track) return;
      if (!storageFailed) book = load(key, book);
      add(book, seen);
      save(key, book);
      if (opened && !immediate) paint();
    }
    if (immediate || !globalThis.navigator?.locks) write();
    else navigator.locks.request(source, write).catch(write);
  }
  function current(p) {
    if (!p) return {};
    if (p.id === who) return own;
    const remote = live.get(p.id);
    return prefs?.show && p.status !== 'offline' && relation(p.id)?.accepted && remote?.expires > Date.now()
      ? remote
      : {};
  }
  // Les fiches reçues sont composées dans la langue de celui qui lit, pas de celui qui partage.
  function phrase({ text, game, song, call }) {
    if (typeof KumoI18n === 'undefined' || KumoI18n.code === 'fr' || !(game || song || call)) return text;
    const title = song && song.title + (song.artist ? ' · ' + song.artist : '');
    return [
      game && TR('Joue à {jeu}', { jeu: game }),
      call && T(call === 'stream' ? 'Partage son écran' : 'En vocal'),
      song && TR('Écoute {titre}', { titre: title }),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function label(p) {
    if (!p || (p.id !== who && (!prefs?.show || p.status === 'offline'))) return '';
    return phrase(current(p)) || p.activity || '';
  }
  function attrs(p) {
    const value = current(p);
    return `data-now-playing="${p.id}"` + (value.game ? ` data-playing style="--game-hue:${value.hue}"` : '');
  }
  function detail(p) {
    const { song, game, hue, call, art } = current(p);
    let html = '';
    if (game)
      html += `<div class="ka-playing" style="--game-hue:${hue}">${art ? `<img alt="" width="64" height="64" src="${esc(art)}">` : `<span class="ka-manette">${icon('Gamepad2', 30)}</span>`}<div><small>${esc(T('Joue à'))}</small><strong>${esc(game)}</strong></div></div>`;
    if (song)
      html += `<div class="ka-album">
      ${song.cover ? `<img alt="${esc(T('Pochette'))}" width="104" height="104" src="${song.cover}">` : `<div class="ka-disc">${icon('Music2', 28)}</div>`}
      <div><small><i aria-hidden="true"><b></b><b></b><b></b><b></b></i> ${esc(T('Écoute en ce moment'))}</small>
        <strong>${esc(song.title)}</strong><div>${esc(song.artist)}</div>${song.album ? '<span>' + esc(song.album) + '</span>' : ''}</div>
    </div>`;
    if (call)
      html += `<div class="ka-live">${icon(symbols[call], 18)}${esc(T(call === 'stream' ? 'Partage son écran' : 'En vocal'))}</div>`;
    if (html && p.activity && (p.id === who || prefs.show))
      html = '<div class="ka-caption">' + esc(p.activity) + '</div>' + html;
    if (!html && label(p)) html = '<div class="ka-live">' + esc(label(p)) + '</div>';
    return html;
  }
  function updateLabels() {
    for (const node of document.querySelectorAll('[data-detail-id]')) {
      const p = person(Number(node.dataset.detailId));
      node.innerHTML = p ? detail(p) : '';
    }
    friendsNow();
    for (const node of document.querySelectorAll('[data-now-playing]')) {
      const p = person(Number(node.dataset.nowPlaying));
      if (!p) continue;
      const value = current(p);
      node.toggleAttribute('data-playing', !!value.game);
      node.style.setProperty('--game-hue', value.hue ?? 0);
      const title = label(p);
      const profile = node.matches('.pf-activity') || node.closest('.pf-activity');
      const text = title || (profile ? '' : T(statuses[p.status]));
      if (node.textContent !== text) node.textContent = text;
      node.title = text;
      const row = node.closest('.kf-thread');
      if (row) row.title = p.name + ' · ' + text;
    }
  }
  function publish() {
    if (!key) return;
    const now = Date.now();
    const state = flags();
    const text = connected && visible() ? caption(prefs, state, track, game) : '';
    const info = text
      ? KumoActivityCore.presence({
          game,
          hue,
          art,
          song: track,
          call: prefs.live && (state.stream ? 'stream' : state.voice ? 'voice' : ''),
        })
      : {};
    const changed =
      text !== last ||
      own.hue !== info.hue ||
      own.art !== info.art ||
      own.call !== info.call ||
      own.song?.cover !== info.song?.cover ||
      own.song?.album !== info.song?.album ||
      own.song?.title !== info.song?.title ||
      own.song?.artist !== info.song?.artist;
    if (changed || (text && now - sent >= 15000)) {
      last = text;
      sent = now;
      own = { text, ...info };
      if (connected) KumoStore.signal({ type: 'activity', text, who, ...info });
      if (changed) updateLabels();
    }
  }
  async function poll() {
    if (!key) return;
    if (!visible() || !prefs.game) game = '';
    if (!visible() || !prefs.music) track = null;
    if (track && !prefs.cover) delete track.cover;
    if (!visible() || !(prefs.music || prefs.game) || !desktopMedia) {
      nextPoll = 0;
      return;
    }
    if (reading || Date.now() < nextPoll) return;
    const source = key;
    reading = true;
    nextPoll = Date.now() + 8000;
    try {
      const [music, playing] = await Promise.allSettled([
        prefs.music ? window.kumoDesktop.nowPlaying(prefs.cover) : null,
        prefs.game ? (window.kumoDesktop.game ? window.kumoDesktop.game(custom, true) : window.kumoDesktop.currentGame(custom)) : '',
      ]);
      if (key !== source || !visible()) return;
      track = (prefs.music && music.value) || null;
      if (track && !prefs.cover) delete track.cover;
      const found = (prefs.game && playing.value) || '';
      const title = found.title || (typeof found === 'string' ? found : '');
      art = found.art || '';
      if (title !== game) hue = Math.floor(Math.random() * 360);
      game = title;
      measure();
      publish();
      paint();
    } finally {
      reading = false;
    }
  }
  function tick() {
    if (!key) return;
    measure();
    poll();
    publish();
    for (const [id, msg] of live)
      if (msg.expires <= Date.now() || !relation(id)?.accepted || person(id)?.status === 'offline') {
        live.delete(id);
        updateLabels();
      }
    paint();
  }
  function sync() {
    if (!data || who === null) return;
    if (key !== account()) {
      end();
      key = account();
      book = load(key, fresh(Date.now()));
      if (!book.days || !book.since) book = fresh(Date.now());
      save(key, book);
      prefs = { ...defaults, ...load(key + '.settings', {}) };
      custom = load(key + '.games', []);
      if (!Array.isArray(custom)) custom = [];
      timer = setInterval(tick, 1000);
    }
    tick();
  }
  function end() {
    if (!key) return;
    measure(true);
    clearInterval(timer);
    opened = false;
    key = sample = track = null;
    live.clear();
    own = {};
    game = '';
    nextPoll = sent = 0;
    last = '';
  }
  window.addEventListener('pagehide', end);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && data) sync();
  });
  for (const type of ['focus', 'blur', 'kumo-voice']) window.addEventListener(type, tick);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('storage', (e) => {
    if (!key) return;
    if (e.key === key) book = load(key, book);
    if (e.key === key + '.games') {
      custom = load(e.key, []);
      if (!Array.isArray(custom)) custom = [];
      nextPoll = 0;
      tick();
    }
    if (e.key === key + '.settings') {
      prefs = { ...defaults, ...load(e.key, {}) };
      if (!prefs.show) live.clear();
      updateLabels();
      tick();
    }
  });
  KumoStore.on((msg) => {
    if (
      !connected ||
      !key ||
      msg.type !== 'activity' ||
      !prefs.show ||
      !relation(msg.who)?.accepted ||
      msg.who === who
    )
      return;
    if (typeof msg.text !== 'string' || msg.text.length > 120) return;
    if (msg.text)
      live.set(msg.who, {
        ...KumoActivityCore.presence(msg),
        text: msg.text,
        expires: Date.now() + 45000,
        from: msg.from,
      });
    else if (live.get(msg.who)?.from === msg.from) live.delete(msg.who);
    updateLabels();
  });
  function editGames() {
    const lines = custom
      .map(
        ({ executable, title }, i) =>
          `<div class="ka-saved"><span>${esc(title)}<small>${esc(executable)}</small></span><button type="button" class="icon" data-remove-game="${i}" aria-label="${esc(TR('Retirer {name}', { name: title }))}">${icon('Trash2', 18)}</button></div>`,
      )
      .join('');
    modal(
      'Mes jeux personnalisés',
      `<div id="ka-games">
      <p class="hint">Indique le nom du processus tel qu’il apparaît sur cet ordinateur, sans chemin. Kumo le compare uniquement quand le partage des jeux est actif. Tes amis verront le titre choisi.</p>
      ${lines}
      <form><label class="field">Processus<input name="executable" required minlength="2" maxlength="64" placeholder="Ex. jeu.exe" autocomplete="off"></label>
      <label class="field">Titre affiché<input name="title" required maxlength="60" placeholder="Nom du jeu" autocomplete="off"></label>
      <p role="alert" id="form-error"></p>
      <div class="form-actions"><button type="button" data-act="close" class="secondary">Terminé</button><button type="submit" class="primary">${esc(T('Enregistrer'))} · ${custom.length}/12</button></div></form></div>`,
    );
    const host = $('#ka-games');
    function store() {
      save(key + '.games', custom);
      nextPoll = 0;
      tick();
      editGames();
    }
    host.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const executable = f
        .get('executable')
        .trim()
        .toLowerCase()
        .replace(/\.exe$/, '');
      const title = f.get('title').trim();
      if (!/^[\p{L}\p{N}_.! +()-]{2,64}$/u.test(executable) || !title)
        return showError('Indique le processus sans dossier et un titre.');
      const next = custom.filter((c) => c.executable !== executable);
      if (next.length >= 12) return showError('Retire un jeu avant d’en ajouter un autre.');
      custom = [...next, { executable, title }];
      store();
    };
    host.onclick = (e) => {
      const b = e.target.closest('[data-remove-game]');
      if (!b) return;
      custom.splice(Number(b.dataset.removeGame), 1);
      store();
    };
  }
  function open() {
    go('', 'friends');
    opened = true;
    drawSidebar();
    draw();
    $('#friends').scrollTop = 0;
    KumoProgress.opened();
  }
  function close() {
    opened = false;
  }
  const toggle = (id, name, detail, symbol) =>
    `<label class="ka-toggle">${icon(symbol, 19)}<span><strong>${KumoBadges.t(name)}</strong><small>${KumoBadges.t(detail)}</small></span><input type="checkbox" role="switch" aria-label="${KumoBadges.t(name)}" data-ka-toggle="${id}"></label>`;
  function draw() {
    if (!opened || !home()) return;
    $('#friends').hidden = false;
    $('#chat').hidden = $('#members').hidden = true;
    app.classList.remove('members-on');
    document.title = T('Activité · Kumo');
    $('#top').innerHTML =
      button('left', 'Menu', 'Afficher les conversations', '', 'open-nav', 23) +
      '<div class="topic">' +
      icon('AudioLines', 22) +
      '<h1>' + KumoBadges.t('Activité') + '</h1></div>' +
      KumoLayout.admin();
    if (!$('#ka-page')) {
      const t = KumoBadges.t;
      $('#friends').innerHTML = `<div id="ka-page">
        ${KumoProgress.switcher()}
        <div id="pr-levels"></div>
        <div id="pr-stats" hidden>
        <section id="st-board"></section>
        <section id="pr-shelves"></section>
        <section id="ka-friends" hidden>
          <div class="ka-heading"><h2>${t('En ce moment chez mes amis')}</h2></div>
          <div class="ka-friend-list"></div>
        </section>
        <div class="ka-heading"><h2>${t('Mon activité en direct')}</h2><button class="link" data-ka-privacy>${t('Confidentialité')}</button></div>
        <section class="ka-panel">
          <div class="ka-preview">${face(me(), 34, true)}<span><small>${t('Aperçu pour mes amis')}</small><strong id="ka-current"></strong></span></div>
          ${toggle('share', 'Afficher mon activité', 'Autorise aussi le texte libre de ton profil selon tes paramètres de visibilité.', 'Eye')}
          ${toggle('live', 'Vocal et partage d’écran', connected ? 'Indique à tes amis que tu es en vocal ou en stream, sans préciser le salon.' : 'Le partage en direct nécessite une connexion au serveur Kumo.', 'Headphones')}
          ${toggle('music', 'Musique en cours', desktopMedia ? 'Partage le titre, l’album et l’artiste du lecteur système avec tes amis. Les vidéos peuvent aussi apparaître.' : 'La lecture du titre nécessite Kumo pour Windows ou Linux.', 'Music2')}
          ${toggle('cover', 'Partager les pochettes', 'Ajoute une miniature à ton profil. Sur Linux, la miniature Spotify est récupérée sur i.scdn.co. Sur Windows, elle provient du lecteur.', 'Image')}
          ${toggle('game', 'Jeux en cours', desktopMedia ? 'Détecte les jeux reconnus dans ta session et ta bibliothèque Steam locale. Seul le titre est partagé avec tes amis.' : 'Détection disponible dans Kumo pour Windows ou Linux.', 'Gamepad2')}
          ${desktopMedia ? '<div class="ka-delete"><small>' + t('Un jeu manque à la liste ?') + '</small><button class="link" data-ka-games>' + t('Mes jeux personnalisés') + '</button></div>' : ''}
          ${toggle('show', 'Voir l’activité des autres', 'Affiche leurs statuts personnalisés, écoutes et appels.', 'UsersRound')}
        </section>
        <div class="ka-heading"><h2>${t('Suivi et données')}</h2></div>
        <section class="ka-panel">
          ${toggle('track', 'Mesurer jeux et musique', 'Conserve les cumuls et 30 jours de détail sur cet appareil, sans aucun titre.', 'LockKeyhole')}
          <div class="ka-delete"><span id="ka-clear-tip"></span><button class="link" data-ka-reset>${t('Effacer l’historique')}</button></div>
          <details class="ka-help"><summary>${t('Comment ces mesures sont-elles calculées ?')}</summary>
            <p>${t('Le serveur Kumo compte le temps connecté, le vocal à deux ou plus avec micro et son actifs, le partage d’écran et le nombre de messages, sans jamais lire leur texte. Il garde des totaux et 30 jours de détail, visibles par toi uniquement. Ton niveau est visible par les autres membres.')}</p>
            <p>${t('Les jeux et la musique sont mesurés sur cet appareil, seulement quand leur partage est activé.')}</p>
          </details>
        </section>
        </div>
      </div>`;
    }
    paint();
  }
  let friendView = '';
  function friendsNow() {
    if (!opened) return;
    const section = $('#ka-friends');
    if (!section) return;
    const people = prefs.show ? allDms().filter((p) => label(p)) : [];
    section.hidden = !people.length;
    const signature = JSON.stringify(people.map((p) => [p.id, p.name, p.status, !!p.photo, label(p)]));
    if (signature === friendView && section.lastElementChild.childElementCount === people.length) return;
    friendView = signature;
    section.lastElementChild.innerHTML = people
      .map(
        (p) =>
          `<button class="user-row" data-act="member" data-id="${p.id}" title="${esc(label(p))}">
        ${face(p, 36, true)}<span class="user-text"><strong class="cut">${esc(p.name)}</strong>
        <small class="cut" ${attrs(p)}>${esc(label(p))}</small></span>${icon('ChevronRight', 16)}</button>`,
      )
      .join('');
  }
  function paint() {
    const page = opened && home() && $('#ka-page');
    if (!page || !key) return;
    friendsNow();
    KumoProgress.paint();
    for (const box of page.querySelectorAll('[data-ka-toggle]')) {
      const id = box.dataset.kaToggle;
      box.checked = id === 'share' ? data.settings.shareActivity === true : !!prefs[id];
      box.disabled =
        (data.activityAllowed === false && ['share', 'live', 'game', 'music', 'cover'].includes(id)) ||
        (id === 'cover' && !prefs.music) ||
        (id === 'share' && savingShare) ||
        (id === 'live' && !connected) ||
        (['music', 'game', 'cover'].includes(id) && !desktopMedia) ||
        (['game', 'music', 'cover', 'live'].includes(id) && !data.settings.shareActivity);
    }
    const t = KumoBadges.t;
    $('#ka-current').textContent =
      data.activityAllowed === false
        ? t('Activité désactivée par l’administration')
        : !data.settings.shareActivity
          ? t('Partage désactivé')
          : !visible()
            ? t('Masqué par ton statut ou tes réglages')
            : phrase({ ...own, text: last }) || me().activity || t(prefs.music ? 'Aucune lecture détectée' : 'Aucune activité partagée');
    $('#ka-clear-tip').textContent = storageFailed
      ? t('Stockage indisponible. Relevé temporaire.')
      : t('Jeux et musique, sur cet appareil depuis le {date}.', {
          date: new Date(book.since + 'T12:00:00').toLocaleDateString(KumoBadges.locale()),
        });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ka-page button');
    if (!b || !opened) return;
    if (b.hasAttribute('data-ka-games')) return editGames();
    if (b.hasAttribute('data-ka-privacy')) return KumoSettings.open('privacy');
    if (b.hasAttribute('data-ka-reset')) {
      modal(
        KumoBadges.t('Effacer les durées ?'),
        `<p class="hint">${KumoBadges.t('Les relevés de jeux et de musique de cet appareil seront supprimés définitivement.')}</p>
        <div class="form-actions"><button class="secondary" data-act="close">${KumoBadges.t('Annuler')}</button><button class="primary" id="ka-erase">${KumoBadges.t('Effacer')}</button></div>`,
      );
      $('#ka-erase').onclick = () => {
        book = fresh(Date.now());
        save(key, book);
        sample = null;
        dialog.close();
        tick();
      };
    }
    paint();
  });
  document.addEventListener('change', async (e) => {
    const id = e.target.dataset?.kaToggle;
    if (!opened || !id) return;
    const enabled = e.target.checked;
    if (id === 'share') {
      if (savingShare) return;
      const source = key;
      savingShare = e.target.disabled = true;
      const success = await commit({ type: 'preferences', values: { shareActivity: enabled } });
      savingShare = false;
      if (key !== source) return;
      if (!success) {
        notify('Impossible de modifier la visibilité.');
        return paint();
      }
      if (!enabled) prefs.cover = prefs.game = prefs.music = prefs.live = false;
    } else {
      if (!Object.hasOwn(defaults, id)) return;
      if (id === 'track') {
        measure(true);
        sample = null;
      }
      prefs[id] = enabled;
      if (id === 'music' && !enabled) prefs.cover = false;
      if (!prefs.show) live.clear();
    }
    nextPoll = 0;
    save(key + '.settings', prefs);
    tick();
    updateLabels();
  });
  return {
    book: () => book,
    customGames: () => custom,
    open,
    close,
    draw,
    sync,
    end,
    label,
    attrs,
    detail,
    get active() {
      return opened;
    },
  };
})();
