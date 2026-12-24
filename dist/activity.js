'use strict';
// Durées locales par compte. La présence est facultative et éphémère.
const KumoActivity = (() => {
  const { fresh, segment, add, summary, format, caption, keys } = KumoActivityCore;
  const labels = { app: 'Sur Kumo', voice: 'En vocal', stream: 'En stream', music: 'Musique', game: 'Jeux' };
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
    period = 30,
    metric = 'app',
    opened = false;
  let custom = [],
    own = {},
    game = '',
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
  function label(p) {
    if (!p || (p.id !== who && (!prefs?.show || p.status === 'offline'))) return '';
    return current(p).text || p.activity || '';
  }
  function attrs(p) {
    const value = current(p);
    return `data-now-playing="${p.id}"` + (value.game ? ` data-playing style="--game-hue:${value.hue}"` : '');
  }
  function detail(p) {
    const { song, game, hue, call } = current(p);
    let html = '';
    if (game)
      html += `<div class="ka-playing" style="--game-hue:${hue}">${icon('Gamepad2', 30)}<div><small>Joue à</small><strong>${esc(game)}</strong></div></div>`;
    if (song)
      html += `<div class="ka-album">
      ${song.cover ? `<img alt="Pochette" width="104" height="104" src="${song.cover}">` : `<div class="ka-disc">${icon('Music2', 28)}</div>`}
      <div><small><i aria-hidden="true"><b></b><b></b><b></b><b></b></i> Écoute en ce moment</small>
        <strong>${esc(song.title)}</strong><div>${esc(song.artist)}</div>${song.album ? '<span>' + esc(song.album) + '</span>' : ''}</div>
    </div>`;
    if (call)
      html += `<div class="ka-live">${icon(symbols[call], 18)}${call === 'stream' ? 'Partage son écran' : 'En vocal'}</div>`;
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
      const text = title || (profile ? '' : statuses[p.status]);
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
          song: track,
          call: prefs.live && (state.stream ? 'stream' : state.voice ? 'voice' : ''),
        })
      : {};
    const changed =
      text !== last ||
      own.hue !== info.hue ||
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
        prefs.game ? window.kumoDesktop.currentGame(custom) : '',
      ]);
      if (key !== source || !visible()) return;
      track = (prefs.music && music.value) || null;
      if (track && !prefs.cover) delete track.cover;
      const title = (prefs.game && playing.value) || '';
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
          `<div class="ka-saved"><span>${esc(title)}<small>${esc(executable)}</small></span><button type="button" class="icon" data-remove-game="${i}" aria-label="Retirer ${esc(title)}">${icon('Trash2', 18)}</button></div>`,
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
      <div class="form-actions"><button type="button" data-act="close" class="secondary">Terminé</button><button type="submit" class="primary">Enregistrer · ${custom.length}/12</button></div></form></div>`,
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
  }
  function close() {
    opened = false;
  }
  const toggle = (id, name, detail, symbol) =>
    `<label class="ka-toggle">${icon(symbol, 19)}<span><strong>${name}</strong><small>${detail}</small></span><input type="checkbox" role="switch" aria-label="${name}" data-ka-toggle="${id}"></label>`;
  function draw() {
    if (!opened || !home()) return;
    $('#friends').hidden = false;
    $('#chat').hidden = $('#members').hidden = true;
    app.classList.remove('members-on');
    document.title = 'Activité · Kumo';
    $('#top').innerHTML =
      button('left', 'Menu', 'Afficher les conversations', '', 'open-nav', 23) +
      '<div class="topic">' +
      icon('AudioLines', 22) +
      '<h1>Activité</h1></div>' +
      KumoLayout.admin();
    if (!$('#ka-page')) {
      $('#friends').innerHTML = `<div id="ka-page">
        <div class="ka-heading"><h2>Mon temps sur Kumo</h2><div class="ka-range" role="group" aria-label="Période">
          ${[7, 30].map((n) => `<button data-ka-period="${n}">${n} jours</button>`).join('')}<button data-ka-period="0">Total</button></div></div>
        <div class="ka-metrics" role="group" aria-label="Mesure à afficher">
          ${keys.map((k) => `<button class="ka-${k}" data-ka-key="${k}"><span>${icon(symbols[k], 18)}${labels[k]}</span><b></b><small></small></button>`).join('')}
        </div>
        <section class="ka-chart"><div class="ka-row"><h3></h3><span id="ka-count"></span></div>
          <div class="ka-timeline">
            <svg class="ka-wave" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="ka-shade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
              <path class="ka-area" fill="url(#ka-shade)"/>
              <path class="ka-line" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="2.5" fill="none"/>
            </svg>
            <div class="ka-plot" role="group" aria-label="Durée par jour"></div>
          </div>
          <div id="ka-day" aria-live="off"></div>
          <div id="ka-breakdown" aria-label="Activités du jour"></div>
          <div class="ka-trends">
            <div><small>Jours actifs</small><strong id="ka-active"></strong></div>
            <div><small>Pic sur la période</small><strong id="ka-peak"></strong></div>
            <div><small>Série en cours</small><strong id="ka-streak"></strong></div>
          </div>
        </section>
        <section id="ka-records" aria-label="Totaux sur ce compte"></section>
        <details class="ka-help"><summary>Comment ces durées sont-elles calculées ?</summary>
          <p>Le compteur Kumo tourne tant que ton compte reste connecté sur cet appareil, même en arrière-plan. Les fenêtres simultanées sont comptées une seule fois. La courbe, le pic et les séries couvrent la période affichée, limitée aux 30 derniers jours même dans Total. Le vocal compte dès la connexion au micro, même en sourdine ou en arrière-plan. Le stream compte le temps où tu diffuses ton écran. Les durées de jeu et d’écoute sont estimées toutes les huit secondes quand leur partage est activé. Un jeu ouvert en arrière-plan peut être compté. Ces durées peuvent se chevaucher.</p>
          <p>Les moyennes incluent les jours sans activité depuis le début du relevé et la journée en cours. Les interruptions prolongées du navigateur et les mises en veille peuvent réduire les durées mesurées.</p>
        </details>
        <section id="ka-friends" hidden>
          <div class="ka-heading"><h2>En ce moment chez mes amis</h2></div>
          <div class="ka-friend-list"></div>
        </section>
        <div class="ka-heading"><h2>Mon activité en direct</h2><button class="link" data-ka-privacy>Confidentialité</button></div>
        <section class="ka-panel">
          <div class="ka-preview">${face(me(), 34, true)}<span><small>Aperçu pour mes amis</small><strong id="ka-current"></strong></span></div>
          ${toggle('share', 'Afficher mon activité', 'Autorise aussi le texte libre de ton profil selon tes paramètres de visibilité.', 'Eye')}
          ${toggle('live', 'Vocal et partage d’écran', connected ? 'Indique à tes amis que tu es en vocal ou en stream, sans préciser le salon.' : 'Le partage en direct nécessite une connexion au serveur Kumo.', 'Headphones')}
          ${toggle('music', 'Musique en cours', desktopMedia ? 'Partage le titre, l’album et l’artiste du lecteur système avec tes amis. Les vidéos peuvent aussi apparaître.' : 'La lecture du titre nécessite Kumo pour Windows ou Linux.', 'Music2')}
          ${toggle('cover', 'Partager les pochettes', 'Ajoute une miniature à ton profil. Sur Linux, la miniature Spotify est récupérée sur i.scdn.co. Sur Windows, elle provient du lecteur.', 'Image')}
          ${toggle('game', 'Jeux en cours', desktopMedia ? 'Détecte les jeux reconnus dans ta session et ta bibliothèque Steam locale. Seul le titre est partagé avec tes amis.' : 'Détection disponible dans Kumo pour Windows ou Linux.', 'Gamepad2')}
          ${desktopMedia ? '<div class="ka-delete"><small>Un jeu manque à la liste ?</small><button class="link" data-ka-games>Mes jeux personnalisés</button></div>' : ''}
          ${toggle('show', 'Voir l’activité des autres', 'Affiche leurs statuts personnalisés, écoutes et appels.', 'UsersRound')}
        </section>
        <div class="ka-heading"><h2>Données sur cet appareil</h2></div>
        <section class="ka-panel">
          ${toggle('track', 'Mesurer mes durées', 'Conserve les cumuls et 30 jours de détail ici, sans titres ni noms de salons.', 'LockKeyhole')}
          <div class="ka-delete"><span id="ka-clear-tip"></span><button class="link" data-ka-reset>Effacer l’historique</button></div>
        </section>
      </div>`;
    }
    paint();
  }
  let inspect = '';
  let locale, dayName, longDay, monthDay;
  function refreshDates() {
    const current = document.documentElement?.lang || 'fr';
    if (locale === current) return;
    locale = current;
    dayName = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    longDay = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    monthDay = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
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
    refreshDates();
    friendsNow();
    const { totals, days, count } = summary(book, Date.now(), period);
    const records = $('#ka-records');
    records.hidden = period !== 0;
    if (!period && records.dataset.rev !== String(data.revision)) {
      records.dataset.rev = String(data.revision);
      const mine = data.messages.filter((m) => m.author === who);
      const fmt = new Intl.NumberFormat(locale);
      const stats = [
        ['Send', 'Messages', mine.length],
        ['Image', 'Images', mine.filter((m) => m.image).length],
        [
          'Smile',
          'Réactions',
          data.messages.reduce(
            (n, m) => n + Object.values(m.reactions).filter((ids) => ids.includes(who)).length,
            0,
          ),
        ],
        ['UsersRound', 'Amis', allDms().length],
        ['Orbit', 'Serveurs', data.servers.filter((s) => s.kind !== 'group').length],
        ['MessagesSquare', 'Groupes', data.servers.filter((s) => s.kind === 'group').length],
      ];
      records.innerHTML =
        '<h3>Mon compte en chiffres</h3><div>' +
        stats
          .map(([g, name, n]) => `<div>${icon(g, 17)}<b>${fmt.format(n)}</b><small>${name}</small></div>`)
          .join('') +
        '</div><small>Envois et réactions encore visibles, relations et espaces actuels. Les éléments supprimés ou devenus inaccessibles sont exclus.</small>';
    }
    for (const b of page.querySelectorAll('[data-ka-period]'))
      b.setAttribute('aria-pressed', String(+b.dataset.kaPeriod === period));
    for (const b of page.querySelectorAll('[data-ka-key]')) {
      const k = b.dataset.kaKey;
      b.setAttribute('aria-pressed', String(k === metric));
      b.querySelector('b').textContent = format(totals[k]);
      b.querySelector('small').textContent = format(totals[k] / Math.max(1, count)) + ' / jour';
      b.title = labels[k] + ' · ' + format(totals[k], true);
    }
    const plot = page.querySelector('.ka-plot');
    plot.closest('.ka-chart').className = 'ka-chart ka-' + metric;
    page.querySelector('h3').textContent = labels[metric] + (period ? ' par jour' : ' · 30 derniers jours');
    $('#ka-count').textContent = prefs.track
      ? count + (count > 1 ? ' jours suivis' : ' jour suivi')
      : 'Mesure en pause';
    if (
      plot.lang !== locale ||
      plot.children.length !== days.length ||
      plot.lastElementChild.dataset.kaDay !== days.at(-1).day
    ) {
      plot.lang = locale;
      plot.classList.toggle('ka-month', days.length === 30);
      plot.innerHTML = days
        .map(
          (d, i) =>
            `<button data-ka-day="${d.day}"><i></i><small>${period === 7 ? dayName.format(d.date).replace('.', '') : i === 0 || (i + 1) % 5 === 0 ? d.date.getDate() : ''}</small></button>`,
        )
        .join('');
    }
    const { points, line, area } = KumoActivityCore.wave(days, metric);
    const curve = page.querySelector('.ka-line');
    if (curve.getAttribute('d') !== line) {
      curve.setAttribute('d', line);
      page.querySelector('.ka-area').setAttribute('d', area);
    }
    const { active, peak, streak } = KumoActivityCore.insights(days, metric);
    const daysLabel = (n) => n + (n > 1 ? ' jours' : ' jour');
    $('#ka-active').textContent = active + ' / ' + days.filter((d) => d.tracked).length;
    $('#ka-streak').textContent = daysLabel(streak);
    $('#ka-peak').textContent = peak ? format(peak[metric]) + ' · ' + monthDay.format(peak.date) : '—';
    const detail = (d) =>
      longDay.format(d.date) + ' · ' + (d.tracked ? format(d[metric], true) : 'Avant le début du relevé');
    days.forEach((d, i) => {
      const b = plot.children[i];
      b.title = detail(d);
      b.setAttribute('aria-label', detail(d));
      b.style.setProperty('--level', points[i][1] + '%');
      b.classList.toggle('ka-inspect', d.day === (inspect || days.at(-1).day));
      b.classList.toggle('ka-filled', !!d[metric]);
      b.classList.toggle('ka-untracked', !d.tracked);
    });
    const day = days.find((d) => d.day === inspect) || days.at(-1);
    $('#ka-day').textContent = detail(day);
    const breakdown = $('#ka-breakdown');
    const entries = day.tracked
      ? keys
          .filter((k) => k !== metric && day[k] >= 1000)
          .map((k) => `<span class="ka-${k}">${icon(symbols[k], 14)}${labels[k]} · ${format(day[k])}</span>`)
          .join('')
      : '';
    if (breakdown.kaSignature !== entries) {
      breakdown.kaSignature = entries;
      breakdown.innerHTML = entries;
    }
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
    $('#ka-current').textContent =
      data.activityAllowed === false
        ? 'Activité désactivée par l’administration'
        : !data.settings.shareActivity
          ? 'Partage désactivé'
          : !visible()
            ? 'Masqué par ton statut ou tes réglages'
            : last || me().activity || (prefs.music ? 'Aucune lecture détectée' : 'Aucune activité partagée');
    $('#ka-clear-tip').textContent = storageFailed
      ? 'Stockage indisponible. Relevé temporaire.'
      : 'Cumuls sur cet appareil depuis le ' +
        new Date(book.since + 'T12:00:00').toLocaleDateString(locale) +
        '.';
  }
  for (const type of ['pointerover', 'focusin', 'pointerout', 'focusout'])
    document.addEventListener(type, (e) => {
      const bar = e.target.closest?.('[data-ka-day]');
      if (bar) {
        inspect = type.endsWith('out') ? '' : bar.dataset.kaDay;
        paint();
      }
    });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ka-page button');
    if (!b || !opened) return;
    if (b.dataset.kaPeriod) {
      inspect = '';
      period = Number(b.dataset.kaPeriod);
    }
    if (b.dataset.kaKey) metric = b.dataset.kaKey;
    if (b.hasAttribute('data-ka-games')) return editGames();
    if (b.hasAttribute('data-ka-privacy')) return KumoSettings.open('privacy');
    if (b.hasAttribute('data-ka-reset')) {
      modal(
        'Effacer les durées ?',
        `<p class="hint">Les relevés de ce compte sur cet appareil seront supprimés définitivement.</p>
        <div class="form-actions"><button class="secondary" data-act="close">Annuler</button><button class="primary" id="ka-erase">Effacer</button></div>`,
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
