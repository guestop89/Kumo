'use strict';

window.KumoThemes = (() => {
  const themes = new Map([
    ['galaxy', ['Galaxy', 'Verre nocturne et constellations']],
    ['liquid', ['Frutiger Aero', 'Verre liquide sur un lagon']],
    ['dark-matter', ['Dark Matter', 'Lentille gravitationnelle et ambre']],
    ['colosse', ['Colosse', 'Hangar géant, acier et feux de signalisation']],
    ['light', ['Light', 'Feuilles de papier et brume']],
    ['nuit', ['Nuit', 'Aplats gris, sans décor']],
    ['save', ['Save', 'Sans effets, ultra léger']],
    ['neko', ['Neko', 'Papier doux et coutures']],
    ['perso', ['Perso', 'Ton image, tes couleurs et tes polices']],
    ['alpes', ['Brume des Alpes', 'Courbes de niveau et brume']],
    ['slate', ['Ardoise', 'Pierre mate et joints fins']],
    ['aurore', ['Aurore boréale', 'Frederic Edwin Church, 1865']],
    ['crepuscule', ['Crépuscule', 'Frederic Edwin Church, 1860']],
    ['etoilee', ['Nuit étoilée', 'Vincent van Gogh, 1889']],
    ['nympheas', ['Nymphéas', 'Claude Monet, 1906']],
    ['vague', ['Grande vague', 'Hokusai, vers 1831']],
    ['amandier', ['Amandier en fleurs', 'Vincent van Gogh, 1890']],
  ]);
  const families = [
    ['kumo', 'Kumo', '', ['galaxy', 'liquid', 'dark-matter', 'colosse', 'neko', 'light', 'alpes', 'nuit', 'slate', 'save', 'perso']],
    ['tableaux', 'Tableaux', 'De vraies œuvres, peintes ou gravées à la main.', ['aurore', 'crepuscule', 'etoilee', 'nympheas', 'vague', 'amandier']],
  ];
  // Thèmes avec une image : « clair » ou « sombre » règle la lisibilité des textes posés dessus.
  const walls = {
    liquid: 'clair',
    alpes: 'clair',
    vague: 'clair',
    amandier: 'clair',
    'dark-matter': 'sombre',
    neko: 'sombre',
    colosse: 'sombre',
    aurore: 'sombre',
    crepuscule: 'sombre',
    etoilee: 'sombre',
    nympheas: 'sombre',
  };
  const fonts = [
    'DM Sans',
    'Quicksand',
    'Manrope',
    'Inter',
    'Nunito',
    'Fraunces',
    'Grenze Gotisch',
    'Système',
  ];
  // Une seule option par thème, choisie selon ce qui le caractérise.
  const options = {
    liquid: ['Bulles en mouvement', 'Des bulles montent lentement derrière la discussion.', true],
    'dark-matter': ['Disque en mouvement', 'Le trou noir dérive lentement derrière la discussion.', true],
    light: ['Lumière selon l’heure', 'La brume se teinte le matin, le soir et la nuit.', true],
    nuit: ['Noir profond', 'Fond entièrement noir, reposant sur un écran OLED.', false],
    save: ['Contraste maximal', 'Noir, blanc et bords nets.', false],
    neko: ['Pétales au vent', 'Quelques pétales tombent derrière la discussion.', true],
  };
  options.amandier = options.neko;
  for (const id of Object.keys(walls))
    options[id] ||= ['Décor en mouvement', 'L’image dérive très lentement derrière la discussion.', true];
  const palettes = [
    ['Aurore', '#1b1530', '#ffb199', '#a78bfa'],
    ['Lagune', '#06222b', '#5fe0d3', '#4aa8ff'],
    ['Sous-bois', '#121c16', '#9fd98a', '#d8c27a'],
    ['Encre', '#10131c', '#8fa8ff', '#5d6ad6'],
    ['Cerise', '#24101a', '#ff8fab', '#ffc48c'],
    ['Braise', '#1c1210', '#ff9a4d', '#e0472f'],
    ['Ardoise', '#20242b', '#c5d0de', '#7f93ad'],
    ['Givre', '#eef3f8', '#255f9e', '#5aa9c9'],
    ['Menthe', '#eaf7f1', '#08704f', '#3d8fd1'],
    ['Lavande', '#f2effc', '#6040bd', '#d0649a'],
  ];
  const plain = (id) => id === 'save' || id === 'nuit';
  const bare = (id) => plain(id) || id === 'slate';
  const t = (text) => (typeof KumoI18n === 'undefined' ? text : KumoI18n.t(text));
  const defaults = {
    base: '#000000',
    accent: '#f7bba2',
    second: '#c3a7fa',
    radius: 13,
    horizontal: 50,
    vertical: 50,
    blur: 0,
    zoom: 100,
    saturation: 100,
    brightness: 100,
    angle: 135,
    fit: 'cover',
    type: 'DM Sans',
    display: 'Fraunces',
    image: '',
  };
  const logo = (id) => (id === 'galaxy' ? 'assets/kumo.svg' : 'assets/themes/' + id + '.svg');
  const root = document.documentElement;
  const last = 'kumo.theme.last';
  let account = null;
  let changedOnLogin = false;
  const loginTheme = () => read(last) || { id: 'galaxy', level: 55, own: { ...defaults }, extras: {} };
  let saved = loginTheme();

  // Un thème enregistré ou importé est toujours revérifié champ par champ.
  function clean(custom, keepImage = true) {
    const own = { ...defaults };
    custom = custom && typeof custom === 'object' ? custom : {};
    for (const k of ['base', 'accent', 'second']) if (/^#[0-9a-f]{6}$/i.test(custom[k])) own[k] = custom[k];
    for (const k of ['type', 'display']) if (fonts.includes(custom[k])) own[k] = custom[k];
    if (Number.isInteger(custom.radius) && custom.radius >= 0 && custom.radius <= 22)
      own.radius = custom.radius;
    for (const [k, min, max] of [
      ['horizontal', 0, 100],
      ['vertical', 0, 100],
      ['blur', 0, 16],
      ['zoom', 100, 200],
      ['saturation', 0, 180],
      ['brightness', 40, 145],
      ['angle', 0, 360],
    ]) {
      if (Number.isInteger(custom[k]) && custom[k] >= min && custom[k] <= max) own[k] = custom[k];
    }
    if (['cover', 'contain', 'repeat'].includes(custom.fit)) own.fit = custom.fit;
    if (keepImage && typeof custom.image === 'string' && /^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(custom.image))
      own.image = custom.image;
    return own;
  }

  function read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const id = ({ kawaii: 'neko', bora: 'liquid', 'trou-noir': 'dark-matter', cerisiers: 'neko' })[value?.id] || value?.id;
      if (!themes.has(id) || !Number.isInteger(value.level) || value.level < 0 || value.level > 100)
        return null;
      const own = clean(value.own, key !== last);
      const extras = {};
      for (const k of Object.keys(options))
        if (typeof value.extras?.[k] === 'boolean') extras[k] = value.extras[k];
      return { id, level: value.level, own, extras };
    } catch {
      return null;
    }
  }

  function store(value) {
    // Une photo de compte ne doit jamais être rendue publique sur l'écran de connexion.
    localStorage.setItem(
      account || last,
      JSON.stringify(account ? value : { ...value, own: { ...value.own, image: '' } }),
    );
    if (account && value.id !== 'perso') {
      const own = read(last)?.own;
      try {
        localStorage.setItem(last, JSON.stringify({ ...value, own }));
      } catch {}
    }
  }

  function user(id, createdAt) {
    const key = id == null ? null : 'kumo.theme.account.' + id + '.' + (createdAt || 0);
    if (account && key !== account) saved = loginTheme();
    account = key;
    const previous = read(account || last);
    if (previous && !changedOnLogin) saved = previous;
    else if (account && saved.id !== 'perso') saved.own = previous?.own || { ...defaults };
    else if (previous && !saved.own.image) saved.own.image = previous.own.image;
    changedOnLogin = false;
    apply(saved);
    try {
      store(saved);
    } catch {}
  }

  function updateLogos() {
    const src = logo(root.dataset.theme);
    for (const img of document.querySelectorAll(
      '.brand img, .dm-title img, .tile.home img, .st-brand img, #kumo-start img',
    ))
      if (img.getAttribute('src') !== src) img.src = src;
  }

  // Contraste relatif des couleurs sRGB, y compris pour les boutons dégradés.
  function luminance(hex) {
    const [r, g, b] = hex
      .slice(1)
      .match(/../g)
      .map((pair) => {
        const v = parseInt(pair, 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  const font = (name) => (name === 'Système' ? 'system-ui, sans-serif' : '"' + name + '", sans-serif');
  // Calculer une taille de fond au lieu d'agrandir le conteneur défilant des messages.
  let photo, framing;
  const surfaces = ['chat', 'friends'].map((id) => document.getElementById(id)).filter(Boolean);
  function frame() {
    for (const node of surfaces) {
      if (!framing || !photo?.naturalWidth || framing.zoom === 100 || !node.clientHeight) {
        node.style.removeProperty('--own-chat-size');
        continue;
      }
      const ratio = photo.naturalWidth / photo.naturalHeight;
      const scale = framing.zoom / 100;
      const width =
        framing.fit === 'repeat'
          ? 280
          : Math[framing.fit === 'contain' ? 'min' : 'max'](node.clientWidth, node.clientHeight * ratio);
      node.style.setProperty('--own-chat-size', Math.ceil(width * scale) + 'px auto');
    }
  }
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => {
      if (framing) frame();
    });
    for (const node of surfaces) observer.observe(node);
  }
  const extra = (id, extras) => !!options[id] && (extras?.[id] ?? options[id][2]);
  function daylight() {
    const h = new Date().getHours();
    if (root.dataset.theme === 'light' && root.dataset.extra === 'on')
      root.dataset.hour = h >= 5 && h < 9 ? 'matin' : h >= 9 && h < 17 ? 'jour' : h >= 17 && h < 21 ? 'soir' : 'nuit';
    else delete root.dataset.hour;
  }
  setInterval(daylight, 600000);
  function apply({ id, level, own, extras }) {
    framing = id === 'perso' && own.image ? own : null;
    if (!framing) photo = null;
    else if (photo?.src !== own.image) {
      photo = new Image();
      photo.onload = frame;
      photo.src = own.image;
    }
    frame();
    const light = luminance(own.base) > 0.179;
    const button = luminance(own.accent) > 0.179;
    const vars = {
      base: own.base,
      accent: own.accent,
      second: own.second,
      radius: own.radius + 'px',
      position: own.horizontal + '% ' + own.vertical + '%',
      size: own.fit === 'repeat' ? '280px auto' : own.fit,
      repeat: own.fit === 'repeat' ? 'repeat' : 'no-repeat',
      zoom: own.zoom / 100,
      angle: own.angle + 'deg',
      filter: 'blur(' + own.blur + 'px) saturate(' + own.saturation + '%) brightness(' + own.brightness + '%)',
      type: font(own.type),
      display: font(own.display),
      mode: light ? 'light' : 'dark',
      ink: light ? '#08090c' : '#ffffff',
      button: button ? '#050508' : '#ffffff',
      image: own.image ? 'url("' + own.image + '")' : '',
    };
    for (const [key, val] of Object.entries(vars)) root.style.setProperty('--own-' + key, val);
    root.style.setProperty('--decor', level / 100);
    if (root.dataset.theme !== id) {
      root.dataset.theme = id;
      root.style.setProperty('--theme-name', JSON.stringify(themes.get(id)[0]));
      updateLogos();
      document.querySelector('link[rel="icon"]').href = logo(id);
    }
    if (options[id]) root.dataset.extra = extra(id, extras) ? 'on' : 'off';
    else delete root.dataset.extra;
    // Les tableaux partagent leur cadre et leur cartel, voir matieres.css.
    if (families[1][3].includes(id)) root.dataset.famille = 'tableaux';
    else delete root.dataset.famille;
    if (walls[id]) root.dataset.mur = walls[id];
    else delete root.dataset.mur;
    daylight();
    const meta = document.querySelector('meta[name="theme-color"]');
    meta.content = id === 'perso' ? own.base : getComputedStyle(root).getPropertyValue('--rail').trim();
  }

  function symbol(name, size = 17) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
  }

  function choice([id, [name, description]]) {
    return `<label class="theme-choice">
      <input type="radio" name="palette" aria-label="${t(name)}" value="${id}">
      <span class="theme-card" data-palette="${id}">
        <span class="theme-art"><img alt="" width="42" height="42" src="${logo(id)}"></span>
        <span class="theme-label"><strong>${t(name)}</strong><small>${t(description)}</small></span>
        <span class="theme-dots" aria-hidden="true"></span>
      </span>
      <span class="theme-check" aria-hidden="true">${symbol('Check', 15)}</span>
    </label>`;
  }

  const range = ([key, title, min, max, unit]) =>
    `<label>${t(title)}<input type="range" min="${min}" max="${max}" name="${key}"><output data-unit="${unit}" for="${key}"></output></label>`;
  const swatch = ([name, base, accent, second], i) =>
    `<button type="button" data-ready="${i}" style="--b:${base};--a:${accent};--s:${second}"><i aria-hidden="true"></i>${t(name)}</button>`;

  function editor() {
    const choices = fonts.map((f) => `<option value="${f}">${t(f)}</option>`).join('');
    return `<section class="theme-studio" hidden>
      <div class="theme-sample" aria-hidden="true">
        <div class="ts-rail"><img alt="" width="30" height="30" src="${logo('perso')}"><i></i><i></i></div>
        <div class="ts-side"><b>Kumo</b><span class="on"># ${t('général')}</span><span># ${t('partages')}</span><span># ${t('musique')}</span></div>
        <div class="ts-chat">
          <div class="theme-photo"></div>
          <div class="ts-line"><em>K</em><p><strong>Kumo</strong>${t('Bienvenue dans ton espace !')}</p></div>
          <div class="ts-line"><em>N</em><p><strong>Nuage</strong>${t('Les couleurs changent en direct.')}<u>@Kumo</u></p></div>
          <div class="theme-compose">${t('Écris un message…')}<i>${symbol('Send')}</i></div>
        </div>
      </div>
      <div class="theme-controls">
        <section>
          <h3>${t('Palettes prêtes')}</h3>
          <div class="theme-ready">${palettes.map(swatch).join('')}</div>
        </section>
        <section>
          <h3>${t('Couleurs')}</h3>
          <div class="theme-swatches">
            <label>${t('Fond')}<input type="color" name="base"></label>
            <label>${t('Accent')}<input type="color" name="accent"></label>
            <label>${t('Nuance')}<input type="color" name="second"></label>
          </div>
        </section>
        <section>
          <h3>${t('Image de fond')}</h3>
          <div class="theme-pick">
            <button type="button" class="secondary" data-upload>${symbol('Image')} ${t('Choisir un fond')}</button>
            <input type="file" id="theme-file" accept="image/jpeg,image/png,image/webp" hidden>
            <button type="button" class="icon" data-remove aria-label="${t('Retirer l’image')}" title="${t('Retirer l’image')}">${symbol('Trash2')}</button>
          </div>
          <small>${t('JPEG, PNG ou WebP, 8 Mo maximum.')} ${t(account ? 'Sur cet appareil uniquement.' : 'L’image reste temporaire jusqu’à la connexion.')}</small>
          <details class="theme-position" hidden>
            <summary>${t('Cadrage et filtres')}</summary>
            <label>${t('Format')}<select name="fit"><option value="cover">${t('Remplir')}</option><option value="contain">${t('Image entière')}</option><option value="repeat">${t('Mosaïque')}</option></select></label>
            ${[
              ['horizontal', 'Horizontal', 0, 100, '%'],
              ['vertical', 'Vertical', 0, 100, '%'],
              ['zoom', 'Zoom', 100, 200, '%'],
              ['blur', 'Flou', 0, 16, 'px'],
              ['saturation', 'Couleur', 0, 180, '%'],
              ['brightness', 'Luminosité', 40, 145, '%'],
            ]
              .map(range)
              .join('')}
          </details>
        </section>
        <section>
          <h3>${t('Polices et formes')}</h3>
          <label>${t('Texte')}<select name="type">${choices}</select></label>
          <label>${t('Titres')}<select name="display">${choices}</select></label>
          ${range(['radius', 'Arrondi', 0, 22, 'px'])}
          ${range(['angle', 'Angle du dégradé', 0, 360, '°'])}
        </section>
        <section>
          <h3>${t('Partager ce thème')}</h3>
          <div class="theme-share">
            <button type="button" class="secondary" data-export>${symbol('Download')} ${t('Exporter')}</button>
            <button type="button" class="secondary" data-import>${symbol('Plus')} ${t('Importer')}</button>
            <button type="button" class="secondary" data-code>${symbol('Copy')} ${t('Copier le code')}</button>
            <input type="file" id="theme-import" accept=".json,application/json" hidden>
          </div>
          <label class="theme-code">${t('Coller un code')}<input type="text" id="theme-code" autocomplete="off" spellcheck="false" placeholder="kumo-theme:"></label>
          <small>${t('Le fichier exporté contient ton image. Le code n’en contient pas.')}</small>
        </section>
        <button type="button" class="link" data-reset>${t('Réinitialiser Perso')}</button>
      </div>
    </section>`;
  }

  // Le code tient dans un message : les réglages seuls, sans image.
  const encode = (own) => 'kumo-theme:' + btoa(JSON.stringify({ ...own, image: undefined }));
  function decode(text) {
    text = String(text).trim();
    if (!text || text.length > 6e6) throw Error();
    const value = JSON.parse(text.startsWith('kumo-theme:') ? atob(text.slice(11).trim()) : text);
    const own = value?.kumo === 'theme' ? value.own : value;
    if (!own || typeof own !== 'object' || !/^#[0-9a-f]{6}$/i.test(own.base)) throw Error();
    return clean(own);
  }

  function open() {
    if (document.getElementById('appearance')) return;
    const el = document.createElement('dialog');
    el.id = 'appearance';
    el.setAttribute('aria-labelledby', 'appearance-title');
    el.innerHTML = `
      <div class="modal-head">
        <h2 id="appearance-title">${t('Apparence')}</h2>
        <button type="button" class="icon" data-cancel aria-label="${t('Fermer')}">${symbol('X', 20)}</button>
      </div>
      <div class="theme-scroll scroll">
        <div class="theme-list">
          <div role="radiogroup" aria-label="${t('Thème de Kumo')}">
            ${families
              .map(
                ([key, name, note, ids]) => `<section class="theme-family">
              <h3>${t(name)}${note ? `<small>${t(note)}</small>` : ''}</h3>
              <div class="theme-grid" data-family="${key}">${ids.map((id) => choice([id, themes.get(id)])).join('')}</div>
            </section>`,
              )
              .join('')}
          </div>
        </div>
        ${editor()}
        <p class="theme-note" role="status"></p>
        <p class="error" role="alert"></p>
      </div>
      <div class="theme-tune">
        <button type="button" class="secondary" data-edit>${symbol('Palette')} ${t('Personnaliser')}</button>
        <label class="theme-extra"><span><strong></strong><small></small></span><input type="checkbox" role="switch" id="theme-extra"></label>
        <div class="theme-level">
          <label for="decor-level">${t('Décor des discussions')}</label>
          <input id="decor-level" type="range" min="0" max="100" step="5">
          <output for="decor-level"></output>
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="link" data-back hidden>${t('Retour aux thèmes')}</button>
        <button type="button" class="secondary" data-cancel>${t('Annuler')}</button>
        <button type="button" class="primary" data-save>${symbol('Check')}${t('Appliquer')}</button>
      </div>`;
    document.body.append(el);
    const get = (selector) => el.querySelector(selector);
    const level = get('#decor-level');
    const error = get('.error');
    const note = get('.theme-note');
    const setRadio = (id) => (get('input[value="' + id + '"]').checked = true);
    const own = { ...saved.own };
    const extras = { ...saved.extras };
    const selected = () => ({ id: get('[name=palette]:checked').value, level: level.valueAsNumber, own, extras });
    const fail = (text) => {
      error.textContent = t(text);
      error.scrollIntoView({ block: 'nearest' });
    };
    const preview = () => {
      const value = selected();
      const setting = options[value.id];
      get('.theme-extra').hidden = !setting;
      if (setting) {
        get('.theme-extra strong').textContent = t(setting[0]);
        get('.theme-extra small').textContent = t(setting[1]);
        get('#theme-extra').checked = extra(value.id, extras);
      }
      get('[data-edit]').hidden = value.id !== 'perso' || !get('.theme-studio').hidden;
      get('.theme-level').hidden = bare(value.id);
      get('.theme-tune').hidden = bare(value.id) && !setting;
      get('.theme-level output').value = value.level + ' %';
      get('[data-remove]').hidden = get('.theme-position').hidden = !own.image;
      for (const out of el.querySelectorAll('[data-unit]')) {
        const k = out.getAttribute('for');
        out.value = own[k] + ' ' + out.dataset.unit;
      }
      for (const b of el.querySelectorAll('[data-ready]')) {
        const [, base, accent, second] = palettes[b.dataset.ready];
        b.setAttribute('aria-pressed', String(own.base === base && own.accent === accent && own.second === second));
      }
      apply(value);
    };
    const loadFields = () => {
      // Un réglage sans champ ne doit jamais empêcher le menu de s'ouvrir.
      for (const key of Object.keys(own)) {
        const field = get('[name=' + key + ']');
        if (field) field.value = own[key];
      }
    };
    function adopt(next) {
      Object.assign(own, next);
      error.textContent = '';
      loadFields();
      preview();
      note.textContent = t('Thème importé. Applique-le pour le garder.');
    }
    function edit(active) {
      get('.theme-list').hidden = active;
      get('.theme-studio').hidden = get('[data-back]').hidden = !active;
      get('#appearance-title').textContent = t(active ? 'Thème Perso' : 'Apparence');
      setRadio('perso');
      preview();
      get('.theme-scroll').scrollTop = 0;
      get(active ? '[data-ready]' : '[data-edit]').focus();
    }
    let spot = null;
    el.addEventListener('pointerdown', (e) => (spot = [e.clientX, e.clientY]));
    el.addEventListener('input', (e) => {
      const key = e.target.name;
      // Nouveau thème : il s'étend depuis la carte touchée.
      if (key === 'palette') {
        note.textContent = '';
        const from = spot;
        spot = null;
        return KumoVivant.reveal(preview, from);
      }
      note.textContent = '';
      if (e.target.id === 'theme-extra') extras[selected().id] = e.target.checked;
      else if (e.target.id === 'theme-code') {
        if (!e.target.value.trim()) return;
        try {
          adopt({ ...decode(e.target.value), image: own.image });
          e.target.value = '';
        } catch {
          error.textContent = t('Ce code de thème n’est pas valide.');
        }
        return;
      } else if (Object.hasOwn(own, key)) own[key] = e.target.type === 'range' ? e.target.valueAsNumber : e.target.value;
      preview();
    });
    get('#theme-import').onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        if (file.size > 6e6) throw Error();
        adopt(decode(await file.text()));
      } catch {
        fail('Ce fichier n’est pas un thème Kumo.');
      }
    };
    get('#theme-file').onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let bmp;
      error.textContent = '';
      get('[data-save]').disabled = get('[data-upload]').disabled = true;
      try {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8388608) throw Error();
        bmp = await createImageBitmap(file);
        if (!el.open) return;
        const canvas = document.createElement('canvas');
        const ratio = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
        canvas.width = Math.max(1, Math.round(bmp.width * ratio));
        canvas.height = Math.max(1, Math.round(bmp.height * ratio));
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        own.image = canvas.toDataURL('image/webp', 0.81);
        preview();
      } catch {
        fail('Choisis une image JPEG, PNG ou WebP valide de 8 Mo maximum.');
      } finally {
        bmp?.close();
        get('[data-save]').disabled = get('[data-upload]').disabled = false;
      }
    };
    el.addEventListener('close', () => {
      el.remove();
      apply(saved);
    });
    el.addEventListener('click', async (e) => {
      const on = (selector) => e.target.closest(selector);
      if (on('[data-save]')) {
        const value = selected();
        try {
          store(value);
        } catch {
          return fail('Stockage plein ou bloqué. Retire l’image ou libère de la place sur cet appareil.');
        }
        saved = value;
        changedOnLogin = !account;
        el.close();
      } else if (on('[data-cancel]')) el.close();
      else if (on('[data-upload]')) get('#theme-file').click();
      else if (on('[data-import]')) get('#theme-import').click();
      else if (on('[data-back]')) edit(false);
      else if (on('[data-edit]')) edit(true);
      else if (on('[data-ready]')) {
        const [, base, accent, second] = palettes[on('[data-ready]').dataset.ready];
        Object.assign(own, { base, accent, second });
        loadFields();
        preview();
      } else if (on('[data-export]')) {
        const link = document.createElement('a');
        link.download = 'theme-kumo.json';
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify({ kumo: 'theme', version: 1, own }, null, 1)], { type: 'application/json' }),
        );
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 4000);
        note.textContent = t('Thème exporté.');
      } else if (on('[data-code]')) {
        const code = encode(own);
        try {
          await navigator.clipboard.writeText(code);
          note.textContent = t('Code copié.');
        } catch {
          // Sans accès au presse-papiers, le code reste sélectionnable à la main.
          get('#theme-code').value = code;
          get('#theme-code').select();
        }
      } else if (on('[data-remove],[data-reset]')) {
        if (on('[data-reset]')) Object.assign(own, defaults);
        own.image = '';
        error.textContent = '';
        loadFields();
        preview();
      } else if (e.target === el) {
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el.close();
      }
    });
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && e.target.matches('[type=radio],[type=range]')) {
        e.preventDefault();
        get('[data-save]').click();
      }
    });
    setRadio(saved.id);
    level.value = saved.level;
    loadFields();
    preview();
    el.showModal();
    get('[name=palette]:checked').focus({ preventScroll: true });
    get('.theme-choice:has(:checked)').scrollIntoView({ block: 'nearest' });
  }
  function makeButton(onLogin) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Apparence';
    button.setAttribute('aria-label', 'Apparence');
    button.setAttribute('aria-haspopup', 'dialog');
    button.className = onLogin ? 'theme-login' : 'tile theme-tile';
    button.innerHTML = symbol('Palette', onLogin ? 17 : 21) + (onLogin ? '<span>Apparence</span>' : '');
    button.addEventListener('click', open);
    return button;
  }

  apply(saved);
  document.getElementById('update-start').before(makeButton(true));

  // Les deux listes sont recréées quand l'utilisateur change d'espace.
  const rail = document.getElementById('servers');
  const tile = makeButton(false);
  const refresh = () => {
    if (!rail.contains(tile)) rail.querySelector('.updates')?.before(tile);
    updateLogos();
  };
  const observer = new MutationObserver(refresh);
  observer.observe(rail, { childList: true });
  observer.observe(document.getElementById('server'), { childList: true });
  refresh();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () =>
    !plain(root.dataset.theme) &&
    !reduced.matches &&
    !document.body.classList.contains('opt-reducedMotion');
  function enterServer() {
    if (!motion()) return;
    document.querySelector('#app main').animate(
      [
        { transform: 'translateX(-12px)', opacity: 0.5 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 225, easing: 'cubic-bezier(.2,.8,.25,1)' },
    );
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!motion() || e.button !== 0 || !e.target.closest('button:not(:disabled), .theme-choice')) return;
      const ripple = document.createElement('i');
      ripple.className = 'kumo-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.left = e.clientX + 'px';
      ripple.style.top = e.clientY + 'px';
      (e.target.closest('dialog') || document.body).append(ripple);
      setTimeout(() => ripple.remove(), 370);
    },
    { passive: true, capture: true },
  );

  // Le démarrage suit l'état réel de la vérification de version et de la reprise de session.
  const start = document.getElementById('kumo-start');
  if (start) {
    start.style.setProperty('--dance', ['hop', 'sway', 'twist'][Math.floor(Math.random() * 3)]);
    start.classList.add('loading');
    const gate = document.getElementById('gate');
    const ready = new MutationObserver(() => {
      if (gate.inert && !gate.hidden) return;
      ready.disconnect();
      if (motion()) start.classList.add('leaving');
      else start.remove();
      setTimeout(() => start.remove(), 390);
    });
    ready.observe(gate, { attributes: true, attributeFilter: ['inert', 'hidden'] });
  }
  return Object.freeze({ user, open, motion, enterServer, clean, encode, decode });
})();
