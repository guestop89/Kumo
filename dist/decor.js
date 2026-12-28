'use strict';
// Personnalisation d'un serveur. Le service ne connaît que le nom, la couleur et l'image : tout le reste
// voyage dans le fichier de l'image, après ses pixels. Une version plus ancienne affiche l'image seule.
const KumoDecor = (() => {
  const t = (s) => KumoI18n.t(s);
  const MARK = 'KUMO-DECOR1:';
  const LIMIT = 118000;
  const designs = [
    ['halo', 'Halo'],
    ['ribbon', 'Rubans'],
    ['quiet', 'Uni'],
    ['degrade', 'Dégradé'],
    ['aurore', 'Aurore'],
    ['etoiles', 'Étoiles'],
    ['vagues', 'Vagues'],
    ['grille', 'Grille'],
    ['bulles', 'Bulles'],
  ];
  const shapes = [
    ['', 'Kumo'],
    ['rond', 'Rond'],
    ['carre', 'Carré'],
    ['hexa', 'Hexagone'],
    ['goutte', 'Goutte'],
    ['fleur', 'Fleur'],
  ];
  const empty = () => ({ v: 1, design: '', second: '', shape: '', tint: false, hello: '', rules: '', rooms: {}, roles: {}, sounds: {} });

  // ---- Lecture. Ces données viennent d'une autre personne : tout est vérifié, rien n'est exécuté.
  const line = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, max) : '');
  const colour = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '');
  const glyph = (v) => {
    const s = line(v, 16).trim();
    // Un emoji, pas du texte.
    return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) && !/[a-z<>&"']/i.test(s) ? s : '';
  };
  const table = (v, read, max = 120) =>
    Object.fromEntries(
      Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {})
        .slice(0, max)
        .filter(([k]) => /^[\w-]{1,80}$/.test(k))
        .map(([k, x]) => [k, read(x)])
        .filter(([, x]) => x),
    );
  function clean(raw) {
    return {
      v: 1,
      design: designs.some(([id]) => id === raw.design) ? raw.design : '',
      second: colour(raw.second),
      shape: shapes.some(([id]) => id === raw.shape) ? raw.shape : '',
      tint: raw.tint === true,
      hello: line(raw.hello, 400),
      rules: line(raw.rules, 1200),
      rooms: table(raw.rooms, glyph),
      roles: table(raw.roles, glyph),
      sounds: table(raw.sounds, (x) => (x && typeof x === 'object' ? { e: glyph(x.e), c: colour(x.c) } : null)),
    };
  }
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  function b64(list) {
    let out = '';
    for (let i = 0; i < list.length; i += 8192) out += String.fromCharCode(...list.subarray(i, i + 8192));
    return btoa(out);
  }
  function sniff(b) {
    if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
    if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
    if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) return 'image/webp';
    return '';
  }
  const cache = new Map();
  function parse(photo) {
    const plain = { base: photo || '', banner: '', custom: false, ...empty() };
    if (!photo) return plain;
    if (cache.has(photo)) return cache.get(photo);
    let result = plain;
    try {
      const cut = photo.indexOf(',');
      const text = atob(photo.slice(cut + 1));
      const at = text.lastIndexOf(MARK);
      if (at > 0) {
        const list = Uint8Array.from(text, (c) => c.charCodeAt(0));
        const start = at + MARK.length;
        const size = new DataView(list.buffer).getUint32(start);
        const raw = JSON.parse(new TextDecoder().decode(list.subarray(start + 4, start + 4 + size)));
        const picture = list.subarray(start + 4 + size);
        const type = picture.length ? sniff(picture) : '';
        result = {
          ...clean(raw),
          base: raw.bare === true ? '' : photo.slice(0, cut + 1) + b64(list.subarray(0, at)),
          banner: type ? 'data:' + type + ';base64,' + b64(picture) : '',
          custom: true,
        };
      }
    } catch {
      result = plain;
    }
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    cache.set(photo, result);
    return result;
  }
  const of = (s) => parse(s?.photo);

  // ---- Écriture
  function initials(name, tone) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = tone || '#33507f';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#fff';
    x.font = '700 50px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(
      name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase() || 'Aa',
      64,
      68,
    );
    return c.toDataURL('image/webp', 0.85);
  }
  function pack(s, change) {
    const now = of(s);
    const next = { ...now, ...change };
    const base = next.base || '';
    const custom = clean(next);
    const used =
      next.banner || custom.design || custom.second || custom.shape || custom.tint || custom.hello || custom.rules ||
      [custom.rooms, custom.roles, custom.sounds].some((x) => Object.keys(x).length);
    if (!used) return base;
    const host = base || initials(change.name || s.name, change.color || s.color);
    const cut = host.indexOf(',');
    const head = bytes(host.slice(cut + 1)),
      mark = new TextEncoder().encode(MARK),
      json = new TextEncoder().encode(JSON.stringify(base ? custom : { ...custom, bare: true })),
      picture = next.banner ? bytes(next.banner.slice(next.banner.indexOf(',') + 1)) : new Uint8Array();
    const all = new Uint8Array(head.length + mark.length + 4 + json.length + picture.length);
    if (all.length > LIMIT) throw Error('Image du serveur et bannière trop lourdes. Choisis une bannière plus simple.');
    all.set(head);
    all.set(mark, head.length);
    new DataView(all.buffer).setUint32(head.length + mark.length, json.length);
    all.set(json, head.length + mark.length + 4);
    all.set(picture, all.length - picture.length);
    return host.slice(0, cut + 1) + b64(all);
  }
  // Le service exige le nom à chaque enregistrement ; les autres réglages restent tels quels.
  const op = (s, change, fields = {}) => ({
    type: 'space-settings',
    server: s.id,
    name: s.name,
    ...fields,
    photo: KumoSpacesModel.photo(pack(s, { ...change, ...fields })),
  });
  // Bannière : recadrée en 5:2 puis réduite jusqu'à tenir avec l'image du serveur.
  async function picture(file) {
    if (!/^image\/(?:png|jpeg|webp|gif|avif)$/.test(file.type) || file.size > 12 * 1024 * 1024)
      throw Error('Choisis une image PNG, JPG ou WebP de 12 Mo maximum.');
    const map = await createImageBitmap(file).catch(() => null);
    if (!map) throw Error('Impossible de lire cette image.');
    const at = await frame(map);
    if (!at) return map.close(), null;
    try {
      for (const [w, q] of [[720, 0.82], [640, 0.74], [560, 0.66], [480, 0.58], [400, 0.5]]) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = Math.round(w / 2.5);
        paintAt(c, map, at);
        const url = c.toDataURL('image/webp', q);
        if (url.length < 88000) return url;
      }
      throw Error('Cette image est trop détaillée. Essaie-en une autre.');
    } finally {
      map.close();
    }
  }
  function paintAt(c, map, { x, y, zoom }) {
    const k = Math.max(c.width / map.width, c.height / map.height) * zoom,
      g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(map, (c.width - map.width * k) * x, (c.height - map.height * k) * y, map.width * k, map.height * k);
  }
  // Cadrage : glisser l'image, ou les flèches, et un curseur de zoom.
  function frame(map) {
    return new Promise((done) => {
      const at = { x: 0.5, y: 0.5, zoom: 1 };
      modal(
        t('Cadrer la bannière'),
        `<div class="dk-crop"><canvas width="720" height="288" tabindex="0" role="img" aria-label="${esc(t('Aperçu'))}"></canvas><p class="hint">${esc(t('Fais glisser l’image pour la placer.'))}</p>
        <label class="field">${esc(t('Zoom'))}<input type="range" min="1" max="3" step="0.02" value="1"></label>
        <div class="form-actions"><button type="button" class="secondary" data-act="close">${esc(t('Annuler'))}</button><button type="button" class="primary" data-ok>${esc(t('Utiliser'))}</button></div></div>`,
        'dk-window',
      );
      const root = dialog.querySelector('.dk-crop'),
        c = root.querySelector('canvas');
      const draw = () => paintAt(c, map, at);
      const shift = (dx, dy) => {
        const k = Math.max(c.width / map.width, c.height / map.height) * at.zoom,
          room = [map.width * k - c.width, map.height * k - c.height];
        const move = (v, d, r) => (r > 1 ? Math.max(0, Math.min(1, v - d / r)) : 0.5);
        at.x = move(at.x, dx, room[0]);
        at.y = move(at.y, dy, room[1]);
        draw();
      };
      root.querySelector('input').oninput = (e) => {
        at.zoom = Number(e.target.value);
        draw();
      };
      c.onpointerdown = (e) => c.setPointerCapture(e.pointerId);
      c.onpointermove = (e) => e.buttons && shift(e.movementX * (c.width / c.clientWidth), e.movementY * (c.width / c.clientWidth));
      c.onkeydown = (e) => {
        const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
        if (!step) return;
        e.preventDefault();
        shift(...step);
      };
      let result = null;
      root.querySelector('[data-ok]').onclick = () => {
        result = at;
        dialog.close();
      };
      dialog.addEventListener('close', () => done(result), { once: true });
      draw();
    });
  }
  // Raccourci sur la bannière elle-même, pour le propriétaire.
  async function edit(id) {
    const s = data.servers.find((x) => x.id === id);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/avif';
    input.onchange = async () => {
      try {
        const banner = input.files[0] && (await picture(input.files[0]));
        if (!banner) return;
        await KumoPage.send(op(data.servers.find((x) => x.id === id) || s, { banner }));
        notify(t('Bannière enregistrée.'));
      } catch (error) {
        notify(KumoI18n.message(error.message), 6000);
      }
    };
    input.click();
  }

  // ---- Affichage
  const vars = (s, d = of(s)) =>
    `--sp-server:${esc(s.color || '#85b9ff')};${d.second ? `--dk2:${d.second};` : ''}${d.banner ? `--dk-img:url(${d.banner})` : ''}`;
  const attrs = (s, d = of(s)) => `data-dk="${d.banner ? 'image' : d.design || s.design || 'halo'}" style="${vars(s, d)}"`;
  function sidebar(s) {
    const d = s && s.kind !== 'group' ? of(s) : null;
    const banner = $('#server .banner');
    if (banner && s && s.kind !== 'group') {
      banner.setAttribute('style', vars(s, d));
      if (d.custom) {
        banner.dataset.dk = d.banner ? 'image' : d.design || s.design || 'halo';
        banner.removeAttribute('data-design');
      }
    }
    if (d && s.owner === who)
      $('#server').insertAdjacentHTML('beforeend', button('dk-banner', 'Image', t(d.banner ? 'Changer la bannière' : 'Ajouter une bannière'), s.id, 'dk-edit', 16));
    // La couleur du serveur teinte les accents de l'interface tant qu'on y est.
    const tone = d?.tint ? s.color || '#85b9ff' : '';
    if ((app.dataset.dkTint || '') !== tone) {
      app.style.setProperty('--dk-tone', tone);
      if (tone) app.dataset.dkTint = tone;
      else delete app.dataset.dkTint;
    }
    for (const tile of document.querySelectorAll('#servers [data-act=server]')) {
      const shape = of(data.servers.find((x) => x.id === tile.dataset.id)).shape;
      if (shape) tile.dataset.forme = shape;
      else delete tile.dataset.forme;
    }
    if (d) greet(s, d);
  }
  const room = (s, c, size = 20) => {
    const e = s && of(s).rooms[c.id];
    return e ? `<span class="dk-emoji" style="--s:${size}px">${esc(e)}</span>` : icon(c.icon, size);
  };
  const role = (s, id) => (s && of(s).roles[id] ? esc(of(s).roles[id]) + ' ' : '');

  // ---- Accueil : montré une fois à l'arrivée, puis disponible dans le menu du serveur
  const stamp = (text) => [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) | 0, 7).toString(36);
  function welcome(s) {
    const d = of(s);
    if (!d.hello && !d.rules) return;
    const owner = person(s.owner);
    modal(
      s.name,
      `<div class="dk-welcome" translate="no"><div class="dk-cover" ${attrs(s, d)}><span class="kp-cover-icon" data-forme="${d.shape}">${KumoGroups.symbol(s)}</span><strong class="cut">${esc(s.name)}</strong></div>
      ${d.hello ? `<p class="dk-hello">${esc(d.hello)}</p>${owner ? `<p class="dk-by">${face(owner, 24)}<span>${esc(owner.name)}</span></p>` : ''}` : ''}
      ${d.rules ? `<h3>${esc(t('Règles du serveur'))}</h3><ol>${d.rules.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      <button type="button" class="primary wide" data-act="close">${esc(t('C’est parti'))}</button></div>`,
      'dk-window',
    );
    dialog.querySelector('h2').setAttribute('translate', 'no');
  }
  let greeting;
  function greet(s, d) {
    if ((!d.hello && !d.rules) || s.owner === who || greeting === s.id) return;
    const key = 'kumo.accueil.' + who;
    let read = {};
    try {
      read = JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return;
    }
    const mark = stamp(d.hello + '\n' + d.rules);
    if (read[s.id] === mark) return;
    greeting = s.id;
    setTimeout(() => {
      greeting = null;
      if (server()?.id !== s.id || document.querySelector('dialog[open]')) return;
      try {
        localStorage.setItem(key, JSON.stringify({ ...read, [s.id]: mark }));
      } catch {
        return;
      }
      welcome(s);
    }, 700);
  }

  // ---- Choix d'un emoji
  const palette = [...'💬📢📌🎮🕹️🎵🎧🎬📷🎨✏️📚💡🧪💻🛠️⚙️🍕☕🍉🎂🌙☀️⭐🔥💎🎁🏆⚽🏀🎯🚗✈️🗺️🏠🌸🌊🐱🐶🐸🦊👻🤖👾💀😂😭😎🥶😱🤡👏👀💥🔔🚨📣🥁🎺🎸'.matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map((m) => m[0]);
  function pick(title, value, done) {
    const form = KumoPage.confirm({
      title,
      label: t('Choisir'),
      body: `<div class="dk-pick" role="group">${palette.map((e) => `<button type="button" data-e="${e}" aria-pressed="${e === value}">${e}</button>`).join('')}</div>
        <label class="field">${esc(t('Ou colle un autre emoji'))}<input type="text" name="emoji" maxlength="16" value="${esc(value || '')}"></label>`,
      fn: async (v) => {
        const raw = v.get('emoji').trim();
        const e = glyph(raw);
        if (raw && !e) throw Error('Choisis un emoji.');
        await done(e);
      },
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]');
      if (!b) return;
      form.elements.emoji.value = form.elements.emoji.value === b.dataset.e ? '' : b.dataset.e;
      for (const x of form.querySelectorAll('[data-e]')) x.setAttribute('aria-pressed', String(x.dataset.e === form.elements.emoji.value));
    });
  }

  // ---- Clic droit ou appui long sur un serveur : tout est à portée de main
  function menu(tile) {
    const s = data.servers.find((x) => x.id === tile.dataset.id);
    if (!s) return;
    const right = (r) => KumoSpacesModel.can(s, who, r);
    const item = (act, glyph, label) => `<button type="button" class="option" data-dk-do="${act}" data-id="${esc(s.id)}">${icon(glyph, 18)}${esc(t(label))}</button>`;
    const d = of(s);
    popup(
      tile,
      `<p class="dk-title cut" translate="no">${esc(s.name)}</p>` +
        item('settings', 'Settings', 'Paramètres du serveur') +
        (s.owner === who ? item('banner', 'Image', d.banner ? 'Changer la bannière' : 'Ajouter une bannière') + item('style', 'Palette', 'Personnaliser l’apparence') : '') +
        (right('invite') ? item('invites', 'UserRoundPlus', 'Inviter des amis') : '') +
        item('sounds', 'Music', 'Soundboard') +
        (d.hello || d.rules ? item('welcome', 'BookOpen', 'Accueil et règles') : '') +
        '<hr>' +
        item('read', 'CheckCheck', 'Tout marquer comme lu'),
      'dk-menu',
    );
  }
  let press;
  const tileOf = (e) => e.target.closest?.('#servers [data-act=server]');
  document.addEventListener('contextmenu', (e) => {
    const tile = data && tileOf(e);
    if (!tile) return;
    e.preventDefault();
    menu(tile);
  });
  document.addEventListener('pointerdown', (e) => {
    const tile = e.pointerType !== 'mouse' && data && tileOf(e);
    clearTimeout(press);
    if (tile) press = setTimeout(() => menu(tile), 520);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointermove'])
    document.addEventListener(type, (e) => (type !== 'pointermove' || Math.hypot(e.movementX, e.movementY) > 5) && clearTimeout(press), { passive: true });
  document.addEventListener('click', (e) => {
    const pen = e.target.closest('[data-act=dk-banner]');
    if (pen) return edit(pen.dataset.id);
    const b = e.target.closest('[data-dk-do]');
    if (!b) return;
    const { dkDo, id } = b.dataset;
    const s = data.servers.find((x) => x.id === id);
    closePop();
    if (!s) return;
    if (dkDo === 'settings') return KumoSpaceSettings.open('overview', null, id);
    if (dkDo === 'welcome') return welcome(s);
    if (dkDo === 'banner') return edit(id);
    if (dkDo === 'read') {
      for (const c of s.channels) markRead(c.id);
      return render(atEnd());
    }
    KumoSpaceSettings.open(dkDo, null, id);
  });
  return { of, op, pack, picture, attrs, sidebar, room, role, welcome, pick, designs, shapes, glyph, parse };
})();
