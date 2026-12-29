'use strict';
// Avantages des paliers : style du pseudo et halo du portrait, visibles par les autres, et cadre Chat de lune.
// Le service ne connaît pas ces choix : ils voyagent dans le fichier de la bannière, après ses pixels,
// comme l'apparence des serveurs (decor.js). Chaque client revérifie le niveau avant de les montrer.
const KumoPrestige = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const MARK = 'KUMO-PROFIL1:';
  const tiers = KumoProgression.tiers;
  const names = [
    ['degrade', 'Pseudo dégradé', 1],
    ['scintille', 'Pseudo scintillant', 2],
    ['lune', 'Pseudo clair de lune', 3],
    ['comete', 'Pseudo comète', 4],
    ['constellation', 'Pseudo constellation', 6],
    ['aurore', 'Pseudo aurore', 7],
    ['galaxie', 'Pseudo Voie lactée', 8],
  ];
  const halos = [
    ['brume', 'Halo de brume', 1],
    ['etoile', 'Halo étoilé', 2],
    ['lune', 'Halo de lune', 3],
    ['comete', 'Halo comète', 4],
    ['planete', 'Anneau de planète', 5],
    ['constellation', 'Halo constellation', 6],
    ['aurore', 'Halo d’aurore', 7],
    ['galaxie', 'Halo galactique', 8],
  ];
  const frames = ['lune'];
  const lists = { name: names, halo: halos };
  const tierFor = (kind, id) => lists[kind].find((x) => x[0] === id)?.[2] ?? 99;
  function clean(raw) {
    const out = {};
    for (const kind of ['name', 'halo']) if (lists[kind].some((x) => x[0] === raw?.[kind])) out[kind] = raw[kind];
    if (frames.includes(raw?.frame)) out.frame = raw.frame;
    // Comptes liés : identifiants publics seulement.
    if (/^\d{17}$/.test(raw?.steam?.id)) out.steam = { id: raw.steam.id, name: String(raw.steam.name || 'Steam').replace(/[\x00-\x1f<>]/g, '').slice(0, 32) };
    if (/^[\w.-]{1,40}$/.test(raw?.spotify)) out.spotify = raw.spotify;
    // Badges mis en avant, dans l'ordre choisi. Ceux qui ne sont pas obtenus sont ignorés à l'affichage.
    if (Array.isArray(raw?.badges)) {
      const list = [...new Set(raw.badges.filter((x) => typeof x === 'string' && /^[a-z]{2,20}$/.test(x)))].slice(0, 4);
      if (list.length) out.badges = list;
    }
    return out;
  }
  const encode = (list) => {
    let out = '';
    for (let i = 0; i < list.length; i += 8192) out += String.fromCharCode(...list.subarray(i, i + 8192));
    return btoa(out);
  };
  const cache = new Map();
  function read(url) {
    if (!url) return { base: '', extra: {} };
    if (cache.has(url)) return cache.get(url);
    let found = { base: url, extra: {} };
    try {
      // La marque est à la fin : ne décoder que la queue suffit pour les bannières ordinaires.
      const cut = url.indexOf(',') + 1,
        from = cut + Math.max(0, Math.floor((url.length - cut - 1200) / 4) * 4);
      const tail = atob(url.slice(from)),
        at = tail.lastIndexOf(MARK);
      if (at >= 0) {
        const raw = JSON.parse(tail.slice(at + MARK.length));
        const all = atob(url.slice(cut));
        const head = Uint8Array.from(all.slice(0, all.lastIndexOf(MARK)), (c) => c.charCodeAt(0));
        found = { base: raw.bare === true ? '' : url.slice(0, cut) + encode(head), extra: clean(raw) };
      }
    } catch {
      found = { base: url, extra: {} };
    }
    if (cache.size > 120) cache.delete(cache.keys().next().value);
    cache.set(url, found);
    return found;
  }
  function plain(p) {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 24;
    const x = c.getContext('2d'),
      g = x.createLinearGradient(0, 0, 60, 24);
    g.addColorStop(0, p.tint || p.color);
    g.addColorStop(1, p.accent || p.color);
    x.fillStyle = g;
    x.fillRect(0, 0, 60, 24);
    return c.toDataURL('image/webp', 0.8);
  }
  function write(base, extra, p) {
    extra = clean(extra);
    if (!Object.keys(extra).length) return base || '';
    const host = base || plain(p),
      cut = host.indexOf(',') + 1;
    const head = Uint8Array.from(atob(host.slice(cut)), (c) => c.charCodeAt(0)),
      tail = new TextEncoder().encode(MARK + JSON.stringify(base ? extra : { ...extra, bare: true }));
    const all = new Uint8Array(head.length + tail.length);
    all.set(head);
    all.set(tail, head.length);
    const url = host.slice(0, cut) + encode(all);
    if (url.length > 360000) throw Error('Ta bannière est trop lourde pour ajouter cet avantage. Choisis une image plus petite.');
    return url;
  }
  // Appelé une fois par personne et par vue reçue. Sans effet au second passage.
  function apply(p) {
    if (p.extra) return;
    const { base, extra } = read(p.banner);
    const tier = KumoProgression.tierOf(p.level || 1);
    p.banner = base;
    p.extra = extra;
    p.nameStyle = extra.name && tierFor('name', extra.name) <= tier ? extra.name : '';
    p.halo = extra.halo && tierFor('halo', extra.halo) <= tier ? extra.halo : '';
    p.shopFrame = p.frame || '';
    if (extra.frame && p.frame !== undefined) p.frame = extra.frame;
  }

  const starred = (p) => p.extra?.badges || [];
  async function star(id) {
    const now = starred(me());
    await wear({ badges: now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(-4) });
  }
  async function wear(change) {
    const p = me();
    const extra = { ...p.extra, ...change };
    const { name, avatar, status, activity } = p;
    await KumoPage.send({ type: 'profile', name, avatar, status, activity, banner: write(p.banner, extra, p) });
  }

  // Un seul cadre à la fois, qu'il vienne de la boutique du service ou d'ici.
  async function frame(action, id) {
    if (frames.includes(id)) {
      if (action === 'wear' && me().shopFrame) await KumoPage.send({ type: 'frame', action: 'remove', id: me().shopFrame });
      return wear({ frame: action === 'wear' ? id : '' });
    }
    if (action === 'wear' && me().extra?.frame) await wear({ frame: '' });
    await KumoPage.send({ type: 'frame', action, id });
  }

  // ---- Page Niveaux : ce que chaque palier apporte
  const effects = ['Avion en papier', 'Petits nuages', 'Pluie d’étoiles', 'Lunes', 'Comète', 'Planètes', 'Constellation', 'Aurore', 'Voie lactée'];
  const more = (level) => [
    ...(typeof KumoJeux === 'undefined' ? [] : KumoJeux.skins.filter((x) => x.niveau === level).map((x) => ['Gamepad2', fill('Blocs : {nom}', { nom: t(x.nom) })])),
    ...(typeof KumoSpecial === 'undefined' ? [] : KumoSpecial.gifts.filter((x) => x.niveau === level).map((x) => ['Sparkles', x.groupe ? t(x.groupe) + ' : ' + t(x.nom) : fill('Accessoire : {nom}', { nom: t(x.nom) })])),
  ];
  function view() {
    const p = me(),
      at = KumoProgression.tierOf(p.level || 1);
    const button = (kind, [id, label, tier]) => {
      const open = tier <= at,
        worn = p.extra?.[kind] === id && open;
      const sample =
        kind === 'name'
          ? `<span class="username nm-${id}" style="--color:${p.color};--nm2:${p.accent || p.color}">${esc(p.name)}</span>`
          : `<span class="ha-${id} avatar" style="--d:30px;--ink:${p.color}">${p.photo ? `<span class="pf-photo" style="background-image:var(--photo-${p.id})"></span>` : `<b>${esc([...p.name][0].toUpperCase())}</b>`}</span>`;
      return `<button type="button" class="pg-perk ${open ? '' : 'pg-shut'}" data-pg-kind="${kind}" data-pg-id="${id}" aria-pressed="${worn}"><span class="pg-sample" translate="no">${sample}</span><span>${esc(t(label))}</span>${worn ? icon('Check', 14) : open ? '' : icon('LockKeyhole', 13)}</button>`;
    };
    return `<section class="pr-card pg" aria-label="${esc(t('Avantages'))}">
      <div class="pr-head"><h3>${esc(t('Avantages'))}</h3><small>${esc(t('Les styles de pseudo et les halos sont visibles par tout le monde.'))}</small></div>
      <ol>${tiers
        .map((tier, i) => {
          const list = [...names.filter((x) => x[2] === i).map((x) => button('name', x)), ...halos.filter((x) => x[2] === i).map((x) => button('halo', x))];
          const others = [['SendHorizontal', fill('Envoi : {nom}', { nom: t(effects[i]) })], ...more(tier.from)];
          return `<li class="${i <= at ? 'open' : ''} ${i === at ? 'here' : ''}"><div class="pg-tier">${KumoArt.emblem(i, 40)}<span><strong>${esc(t(tier.name))}</strong><small>${esc(fill('niv. {n}', { n: tier.from }))}</small></span></div>
          <div class="pg-list">${list.join('')}${others.map(([glyph, label]) => `<span class="pg-note">${icon(glyph, 13)}${esc(label)}</span>`).join('')}</div></li>`;
        })
        .join('')}</ol></section>`;
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-pg-kind]');
    if (!b) return;
    const { pgKind: kind, pgId: id } = b.dataset;
    const tier = tierFor(kind, id);
    if (tier > KumoProgression.tierOf(me().level || 1))
      return notify(fill('Se débloque au niveau {n}.', { n: tiers[tier].from }));
    const off = me().extra?.[kind] === id;
    b.disabled = true;
    try {
      await wear({ [kind]: off ? '' : id });
      KumoProgress.paint();
      notify(t(off ? 'Avantage retiré.' : 'Avantage porté. Les autres le voient aussi.'));
    } catch (error) {
      notify(KumoI18n.message(error.message));
    } finally {
      b.disabled = false;
    }
  });
  return { starred, star, wear, frame, apply, write, wear, view, frames, read, names, halos };
})();
