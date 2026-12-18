'use strict';
// Durées locales par compte. Seul un libellé de présence facultatif traverse le réseau.
const KumoActivity = (() => {
  const { fresh, segment, add, summary, format, caption, keys } = KumoActivityCore;
  const labels = { app: 'Sur Kumo', voice: 'En vocal', stream: 'En stream' };
  const symbols = { app: 'Orbit', voice: 'Headphones', stream: 'TvMinimalPlay' };
  const connected = !!(KumoStore.shared || KumoStore.desktop);
  const live = new Map(),
    desktopMedia = !!window.kumoDesktop?.nowPlaying;
  const defaults = { music: false, live: false, show: true, track: true };
  let key,
    prefs,
    book,
    sample,
    previous,
    timer,
    period = 7,
    metric = 'app',
    opened = false;
  let track = null,
    reading = false,
    nextPoll = 0,
    last = '',
    sent = 0,
    savingShare = false,
    storageFailed = false;
  const flags = () => ({
    app: !document.hidden && document.hasFocus(),
    voice: !!Voice.room,
    stream: !!Voice.streaming,
  });
  const visible = () =>
    data.settings.shareActivity === true && data.settings.showOnline && me().status !== 'offline';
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
    if (immediate || !navigator.locks) write();
    else navigator.locks.request(source, write).catch(write);
  }
  function label(p) {
    if (!p) return '';
    if (p.id === who) return last || p.activity || '';
    if (!prefs?.show || p.status === 'offline') return '';
    const msg = live.get(p.id);
    return (msg && msg.expires > Date.now() && relation(p.id)?.accepted && msg.text) || p.activity || '';
  }
  function updateLabels() {
    friendsNow();
    for (const node of document.querySelectorAll('[data-now-playing]')) {
      const p = person(Number(node.dataset.nowPlaying));
      if (!p) continue;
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
    const text = connected && visible() ? caption(prefs, flags(), track) : '';
    if (text !== last || (text && now - sent >= 15000)) {
      last = text;
      sent = now;
      // Le mode aperçu n'isole pas les comptes sur le bus BroadcastChannel.
      if (connected) KumoStore.signal({ type: 'activity', text, who });
      updateLabels();
    }
  }
  async function poll() {
    if (!key) return;
    if (!visible() || !prefs.music || !desktopMedia) {
      track = null;
      nextPoll = 0;
      return;
    }
    if (reading || Date.now() < nextPoll) return;
    const source = key;
    reading = true;
    nextPoll = Date.now() + 8000;
    try {
      const current = await window.kumoDesktop.nowPlaying();
      if (key === source && prefs.music && visible()) track = current;
    } catch {
      track = null;
    } finally {
      reading = false;
    }
    if (source === key) {
      publish();
      paint();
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
    if (msg.text) live.set(msg.who, { text: msg.text, expires: Date.now() + 45000, from: msg.from });
    else if (live.get(msg.who)?.from === msg.from) live.delete(msg.who);
    updateLabels();
  });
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
          ${[7, 30].map((n) => `<button data-ka-period="${n}">${n} jours</button>`).join('')}</div></div>
        <div class="ka-metrics" role="group" aria-label="Mesure à afficher">
          ${keys.map((k) => `<button class="ka-${k}" data-ka-key="${k}"><span>${icon(symbols[k], 18)}${labels[k]}</span><b></b><small></small></button>`).join('')}
        </div>
        <section class="ka-chart"><div class="ka-row"><h3></h3><span id="ka-count"></span></div>
          <div class="ka-plot" role="group" aria-label="Durée par jour"></div>
          <div id="ka-day" aria-live="off"></div>
        </section>
        <details class="ka-help"><summary>Comment ces durées sont-elles calculées ?</summary>
          <p>Le temps sur Kumo correspond à la fenêtre au premier plan. Le vocal compte dès la connexion au micro, même en sourdine ou en arrière-plan. Le stream compte le temps où tu diffuses ton écran. Ces durées peuvent se chevaucher.</p>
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
          ${toggle('music', 'Musique en cours', desktopMedia ? 'Partage le titre et l’artiste du lecteur système avec tes amis. Les vidéos peuvent aussi apparaître.' : 'La lecture du titre nécessite Kumo pour Windows ou Linux.', 'Music2')}
          ${toggle('show', 'Voir l’activité des autres', 'Affiche leurs statuts personnalisés, écoutes et appels.', 'UsersRound')}
        </section>
        <div class="ka-heading"><h2>Données sur cet appareil</h2></div>
        <section class="ka-panel">
          ${toggle('track', 'Mesurer mes durées', 'Historique privé des 30 derniers jours sur cet appareil, sans titres ni noms de salons.', 'LockKeyhole')}
          <div class="ka-delete"><span id="ka-clear-tip"></span><button class="link" data-ka-reset>Effacer l’historique</button></div>
        </section>
      </div>`;
    }
    paint();
  }
  let inspect = '';
  const dayName = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
  const longDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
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
        <small class="cut">${esc(label(p))}</small></span>${icon('ChevronRight', 16)}</button>`,
      )
      .join('');
  }
  function paint() {
    const page = opened && home() && $('#ka-page');
    if (!page || !key) return;
    friendsNow();
    const { totals, days, count } = summary(book, Date.now(), period);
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
    page.querySelector('h3').textContent = labels[metric] + ' par jour';
    $('#ka-count').textContent = prefs.track
      ? count + (count > 1 ? ' jours suivis' : ' jour suivi')
      : 'Mesure en pause';
    if (plot.children.length !== period || plot.lastElementChild.dataset.kaDay !== days.at(-1).day) {
      plot.classList.toggle('ka-month', period === 30);
      plot.innerHTML = days
        .map(
          (d, i) =>
            `<button data-ka-day="${d.day}"><i></i><small>${period === 7 ? dayName.format(d.date).replace('.', '') : i === 0 || (i + 1) % 5 === 0 ? d.date.getDate() : ''}</small></button>`,
        )
        .join('');
    }
    const max = Math.max(1000, ...days.map((d) => d[metric]));
    const detail = (d) =>
      longDay.format(d.date) + ' · ' + (d.tracked ? format(d[metric], true) : 'Avant le début du relevé');
    days.forEach((d, i) => {
      const b = plot.children[i];
      b.title = detail(d);
      b.setAttribute('aria-label', detail(d));
      b.style.setProperty('--level', (d[metric] / max) * 100 + '%');
      b.classList.toggle('ka-filled', !!d[metric]);
      b.classList.toggle('ka-untracked', !d.tracked);
    });
    $('#ka-day').textContent = detail(days.find((d) => d.day === inspect) || days.at(-1));
    for (const box of page.querySelectorAll('[data-ka-toggle]')) {
      const id = box.dataset.kaToggle;
      box.checked = id === 'share' ? data.settings.shareActivity === true : !!prefs[id];
      box.disabled =
        (id === 'share' && savingShare) ||
        (id === 'live' && !connected) ||
        (id === 'music' && !desktopMedia) ||
        (['music', 'live'].includes(id) && !data.settings.shareActivity);
    }
    $('#ka-current').textContent = !data.settings.shareActivity
      ? 'Partage désactivé'
      : !visible()
        ? 'Masqué par ton statut ou tes réglages'
        : last || me().activity || (prefs.music ? 'Aucune lecture détectée' : 'Aucune activité partagée');
    $('#ka-clear-tip').textContent = storageFailed
      ? 'Stockage indisponible. Relevé temporaire.'
      : 'Tes durées restent sur cet appareil.';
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
    if (b.dataset.kaPeriod) period = Number(b.dataset.kaPeriod);
    if (b.dataset.kaKey) metric = b.dataset.kaKey;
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
      if (!enabled) prefs.music = prefs.live = false;
    } else {
      if (!Object.hasOwn(defaults, id)) return;
      if (id === 'track') {
        measure(true);
        sample = null;
      }
      prefs[id] = enabled;
      if (!prefs.show) live.clear();
    }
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
    get active() {
      return opened;
    },
  };
})();
