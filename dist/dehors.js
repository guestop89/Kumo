'use strict';
// Kumo en dehors de Kumo, avec l'application installée : petits messages en haut à droite de l'écran, et
// vocal affiché par-dessus les jeux. Les comptes Steam et Spotify liés au profil sont aussi ici.
const KumoDehors = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const shell = KumoStore.desktop?.shell;
  const store = 'kumo.dehors';
  let prefs = { avis: true, jeu: 'jeux' };
  try {
    const saved = JSON.parse(localStorage.getItem(store)) || {};
    if (typeof saved.avis === 'boolean') prefs.avis = saved.avis;
    if (['jeux', 'toujours', 'non'].includes(saved.jeu)) prefs.jeu = saved.jeu;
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
    // Sous Linux, ces deux affichages demandent la couche X11 au prochain lancement.
    shell?.('set', { key: 'dehors', on: prefs.avis || prefs.jeu !== 'non' });
  }
  const base = new URL('.', document.baseURI).href;
  const look = `@font-face{font-family:'DM Sans';src:url('${base}assets/dm-sans.woff2') format('woff2');font-weight:100 1000}
    *{box-sizing:border-box;margin:0}html,body{height:100%;background:transparent;overflow:hidden;font:14px/1.4 'DM Sans',system-ui,sans-serif;color:#eef2ff;user-select:none}
    .face{flex:none;display:grid;place-items:center;border-radius:50%;background:var(--ink,#8fb4ff) center/cover;color:#0d1530;font-weight:750}
    @keyframes entre{from{opacity:0;transform:translateX(40px)}}@keyframes sort{to{opacity:0;transform:translateX(40px)}}@keyframes temps{to{transform:scaleX(0)}}`;
  // Fenêtre vide ouverte par cette page ; l'application la place, elle n'a accès à rien d'autre.
  const opened = {};
  function pane(name, css) {
    if (!shell) return null;
    if (opened[name] && !opened[name].closed) return opened[name];
    const w = window.open('about:blank', name, 'popup');
    if (!w) return null;
    w.document.title = 'Kumo';
    const style = w.document.createElement('style');
    style.textContent = look + css;
    w.document.head.append(style);
    return (opened[name] = w);
  }
  function portrait(doc, p, size) {
    const el = doc.createElement('span');
    el.className = 'face';
    el.style.cssText = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px`;
    el.style.setProperty('--ink', p?.color || '#8fb4ff');
    if (p?.photo) el.style.backgroundImage = `url("${p.photo}")`;
    else el.textContent = [...(p?.name || '?')][0].toUpperCase();
    return el;
  }

  // ---- Messages
  const ready = () => !!shell && prefs.avis;
  const cards = new Map();
  const life = 5200;
  let failed = false;
  const tall = (doc) => Math.ceil((doc.body.lastElementChild?.getBoundingClientRect().bottom || 0) + 12);
  function fit(w) {
    const n = cards.size;
    shell('petite', { name: 'avis', on: n > 0, height: n ? tall(w.document) : 0 });
  }
  async function message({ title, body, person: from, key, open }) {
    if (!ready() || failed) return false;
    const w = pane('kumo-avis', `body{height:auto;padding:4px 4px 8px 12px;display:grid;align-content:start;gap:9px}
      .carte{position:relative;display:flex;align-items:center;gap:12px;padding:12px 38px 12px 13px;border-radius:15px;background:#131c3bf5;border:1px solid #3a4a80;box-shadow:0 8px 22px #0009;cursor:pointer;overflow:hidden;animation:entre .28s cubic-bezier(.2,1.1,.4,1)}
      .carte.fin{animation:sort .2s ease-in forwards}.carte:hover{background:#1a254b}
      .carte div{min-width:0}.carte strong,.carte p{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.carte strong{font-weight:700}
      .carte p{color:#c3cdee;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
      .carte button{position:absolute;top:7px;right:7px;width:26px;height:26px;border:0;border-radius:8px;background:none;color:#aebbe6;font:18px/1 system-ui;cursor:pointer}.carte button:hover{background:#ffffff1c}
      .carte i{position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#5f8dff,#a56bff);transform-origin:0 0;animation:temps ${life}ms linear forwards}.carte:hover i{animation-play-state:paused}`);
    if (!w) return false;
    const doc = w.document;
    cards.get(key)?.drop(true);
    while (cards.size >= 3) cards.values().next().value.drop(true);
    const card = doc.createElement('div');
    card.className = 'carte';
    const text = doc.createElement('div'),
      head = doc.createElement('strong'),
      line = doc.createElement('p'),
      close = doc.createElement('button'),
      bar = doc.createElement('i');
    head.textContent = title;
    line.textContent = body;
    close.textContent = '×';
    close.setAttribute('aria-label', t('Fermer'));
    text.append(head, line);
    card.append(portrait(doc, from, 42), text, close, bar);
    doc.body.append(card);
    const drop = (now) => {
      if (cards.get(key)?.card !== card) return;
      cards.delete(key);
      const end = () => {
        card.remove();
        fit(w);
      };
      if (now) return end();
      card.classList.add('fin');
      setTimeout(end, 200);
    };
    cards.set(key, { card, drop });
    bar.onanimationend = () => drop();
    // Si les animations sont coupées par le système, le message part quand même.
    setTimeout(() => !card.matches(':hover') && drop(), life + 1500);
    card.onclick = (e) => {
      drop(true);
      if (e.target !== close) open();
    };
    const answer = await shell('petite', { name: 'avis', on: true, height: tall(doc) }).catch(() => null);
    if (!answer?.shown) {
      // L'application est plus ancienne : le système reprend la main.
      failed = true;
      drop(true);
      return false;
    }
    if (!data.settings.sounds) KumoSounds.play('message');
    return true;
  }

  // ---- Vocal par-dessus les jeux
  let game = null,
    asked = 0,
    shown = false;
  const away = () => document.hidden || !document.hasFocus();
  async function playing() {
    if (Date.now() - asked < 6000) return;
    asked = Date.now();
    game = (await KumoStore.desktop.game?.([], false).catch(() => null)) || null;
  }
  const wanted = () => !!shell && prefs.jeu !== 'non' && !!Voice.room && !!data && away() && (prefs.jeu === 'toujours' || !!game);
  function hide() {
    if (!shown) return;
    shown = false;
    Voice.look([], 'jeu');
    Voice.showCameras(false, 'jeu');
    shell('petite', { name: 'jeu', on: false });
    for (const v of opened['kumo-jeu']?.document.querySelectorAll('video') || []) v.srcObject = null;
    opened['kumo-jeu']?.document.body.replaceChildren();
  }
  function draw() {
    const w = pane('kumo-jeu', `.gens{position:absolute;left:14px;top:18%;display:grid;gap:7px;max-width:230px}
      .gens span.un{display:flex;align-items:center;gap:9px;width:fit-content;max-width:100%;padding:4px 13px 4px 4px;border-radius:26px;background:#0b1024b8;opacity:.72;transition:opacity .15s}
      .gens .un.parle{opacity:1}.gens .parle .face{box-shadow:0 0 0 2.5px #2fdc92}.gens b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}.gens .muet{color:#ff8d9b}
      .gens svg{flex:none;width:15px;height:15px}
      .ecrans{position:absolute;left:14px;bottom:18px;display:flex;align-items:flex-end;gap:9px}
      .ecrans figure{position:relative;width:250px;aspect-ratio:16/9;border-radius:11px;overflow:hidden;background:#000;box-shadow:0 5px 18px #000a}.ecrans figure.cam{width:150px}
      .ecrans video{width:100%;height:100%;object-fit:contain}.ecrans .cam video{object-fit:cover}
      .ecrans figcaption{position:absolute;left:7px;bottom:6px;padding:2px 9px;border-radius:9px;background:#000a;font-size:12px;font-weight:650}`);
    if (!w) return;
    const doc = w.document;
    let list = doc.querySelector('.gens'),
      screens = doc.querySelector('.ecrans');
    if (!list) {
      list = doc.createElement('div');
      list.className = 'gens';
      screens = doc.createElement('div');
      screens.className = 'ecrans';
      doc.body.append(list, screens);
    }
    const room = KumoRoom.details(Voice.room);
    if (!room) return hide();
    const people = KumoRoom.participants(room).slice(0, 14),
      key = JSON.stringify(people.map((p) => [p.user, p.muted, p.deaf, p.member.name, p.member.photo?.length]));
    if (list.dataset.key !== key) {
      list.dataset.key = key;
      list.replaceChildren(
        ...people.map((p) => {
          const el = doc.createElement('span'),
            name = doc.createElement('b');
          el.className = 'un';
          el.dataset.user = p.user;
          name.textContent = p.member.name;
          el.append(portrait(doc, p.member, 32), name);
          if (p.muted || p.deaf) {
            const mark = doc.createElement('span');
            mark.className = 'muet';
            mark.innerHTML = icon(p.deaf ? 'HeadphoneOff' : 'MicOff', 15);
            el.append(mark);
          }
          return el;
        }),
      );
    }
    for (const p of people) list.querySelector(`[data-user="${p.user}"]`)?.classList.toggle('parle', !!p.speaking);
    Voice.look(Voice.streams().filter((s) => !s.own).map((s) => s.user).slice(0, 3), 'jeu');
    Voice.showCameras(true, 'jeu');
    const feeds = [...Voice.streams(), ...Voice.cameras()].filter((s) => !s.own).slice(0, 4).map((s) => ({ ...s, key: s.user + (s.camera ? 'c' : '') }));
    for (const el of [...screens.children]) if (!feeds.some((s) => s.key === el.dataset.key)) el.remove();
    for (const s of feeds) {
      let el = [...screens.children].find((x) => x.dataset.key === s.key);
      if (!el) {
        el = doc.createElement('figure');
        el.dataset.key = s.key;
        if (s.camera) el.className = 'cam';
        const video = doc.createElement('video'),
          name = doc.createElement('figcaption');
        video.muted = video.autoplay = video.playsInline = true;
        name.textContent = person(s.user)?.name || '';
        el.append(video, name);
        screens.append(el);
      }
      const video = el.firstChild;
      if (video.srcObject?.getVideoTracks()[0] !== s.track) {
        video.srcObject = new MediaStream([s.track]);
        video.play().catch(() => {});
      }
    }
    if (!shown) {
      shown = true;
      shell('petite', { name: 'jeu', on: true });
    }
  }
  function tick() {
    if (!shell || typeof Voice === 'undefined') return;
    if (Voice.room && prefs.jeu === 'jeux' && away()) playing().catch(() => {});
    if (wanted()) draw();
    else hide();
  }
  if (shell) {
    setInterval(tick, 1000);
    window.addEventListener('kumo-speaking', () => shown && draw());
    window.addEventListener('focus', tick);
    window.addEventListener('blur', () => setTimeout(tick, 200));
    window.addEventListener('pagehide', () => Object.values(opened).forEach((w) => w.close()));
  }

  // ---- Réglages
  const row = (id, title, note, on) =>
    `<label class="st-row"><span class="st-desc"><strong>${esc(t(title))}</strong><small>${esc(t(note))}</small></span><input type="checkbox" role="switch" data-de="${id}" ${on ? 'checked' : ''}></label>`;
  const alertSetting = () => (shell ? row('avis', 'Petit message en haut à droite de l’écran', 'Avec un son, pendant cinq secondes. Clique dessus pour ouvrir la discussion.', prefs.avis) : '');
  const gameSetting = (group) =>
    shell
      ? group(
          t('Par-dessus les jeux'),
          `<label class="st-row"><span class="st-desc"><strong>${esc(t('Afficher le vocal en jeu'))}</strong><small>${esc(t('Les personnes de l’appel sur le côté, les partages et caméras en petit en bas à gauche. Les clics passent au travers.'))}</small></span>
          <select data-de="jeu">${[['jeux', 'Quand un jeu est lancé'], ['toujours', 'Dès que Kumo n’est pas devant'], ['non', 'Jamais']].map(([id, name]) => `<option value="${id}" ${prefs.jeu === id ? 'selected' : ''}>${esc(t(name))}</option>`).join('')}</select></label>
          <p class="bu-note">${esc(t('Mets le jeu en plein écran fenêtré : en plein écran exclusif, aucun logiciel ne peut s’afficher par-dessus.'))}</p>`,
        )
      : '';
  document.addEventListener('change', (e) => {
    const id = e.target.dataset?.de;
    if (id === 'avis') keep({ avis: e.target.checked });
    if (id === 'jeu') keep({ jeu: e.target.value });
    if (id) tick();
  });

  // ---- Comptes liés
  const spotify = (text) => /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?user\/|spotify:user:)?([\w.-]{1,40})(?:[?#].*)?$/.exec(String(text).trim())?.[1] || '';
  function links(p) {
    const { steam, spotify: music } = p.extra || {};
    if (!steam && !music) return '';
    const link = (href, glyph, name, note) =>
      `<a class="de-lien" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${icon(glyph, 16)}<span class="cut" translate="no">${esc(name)}</span><small>${esc(note)}</small></a>`;
    return `<div class="de-liens">${steam ? link('https://steamcommunity.com/profiles/' + steam.id, 'Gamepad2', steam.name, 'Steam') : ''}${music ? link('https://open.spotify.com/user/' + encodeURIComponent(music), 'Music', music, 'Spotify') : ''}</div>`;
  }
  function accounts(group) {
    const { steam, spotify: music } = me().extra || {};
    const line = (id, name, note, linked, off) =>
      `<div class="st-row"><span class="st-desc"><strong translate="no">${name}</strong><small>${esc(note)}</small></span><button type="button" class="secondary compact" data-de-lien="${id}" ${off ? 'disabled' : ''}>${esc(t(linked ? 'Délier' : 'Lier'))}</button></div>`;
    return group(
      t('Comptes liés'),
      line('steam', 'Steam', steam ? fill('Lié à {nom}. Visible sur ton profil.', { nom: steam.name }) : t(shell ? 'La connexion se fait sur le site de Steam. Kumo ne voit jamais ton mot de passe.' : 'À lier depuis l’application installée.'), steam, !steam && !shell) +
        line('spotify', 'Spotify', music ? fill('Lié à {nom}. Visible sur ton profil.', { nom: music }) : t('Ajoute ton profil. Le morceau en cours, lui, se règle dans Activité et marche sans compte.'), music, false),
    );
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-de-lien]');
    if (!b) return;
    const id = b.dataset.deLien,
      redraw = () => document.querySelector('#settings [data-page=privacy][aria-current=page]')?.click();
    const save = async (change) => {
      try {
        await KumoPrestige.wear(change);
        notify(t(Object.values(change)[0] ? 'Compte lié à ton profil.' : 'Compte délié.'));
      } catch (error) {
        notify(KumoI18n.message(error.message));
      }
      redraw();
    };
    if (me().extra?.[id]) return save({ [id]: '' });
    if (id === 'steam') {
      b.disabled = true;
      b.textContent = t('Dans ton navigateur…');
      const answer = await shell('steam').catch(() => null);
      if (answer?.id) return save({ steam: { id: answer.id, name: answer.name } });
      notify(KumoI18n.message(answer?.error || 'Connexion Steam indisponible.'));
      return redraw();
    }
    modal(
      t('Lier Spotify'),
      `<form id="de-spotify"><p class="hint">${esc(t('Dans Spotify, ouvre ton profil, puis Partager et Copier le lien du profil.'))}</p><label class="field">${esc(t('Lien de ton profil'))}<input type="text" name="lien" required maxlength="200" placeholder="https://open.spotify.com/user/…" autocomplete="off" spellcheck="false"></label><p id="form-error" role="alert"></p><div class="form-actions"><button type="button" class="secondary" data-act="close">${esc(t('Annuler'))}</button><button class="primary" type="submit">${esc(t('Lier'))}</button></div></form>`,
    );
    $('#de-spotify').onsubmit = (ev) => {
      ev.preventDefault();
      const found = spotify(new FormData(ev.target).get('lien'));
      if (!found) return void ($('#form-error').textContent = t('Ce lien n’est pas un profil Spotify.'));
      dialog.close();
      save({ spotify: found });
    };
  });
  return { ready, message, links, accounts, alertSetting, gameSetting, get state() { return { shown, game, prefs }; } };
})();
