'use strict';

window.KumoThemes = (() => {
  const themes = new Map([
    ['galaxy', ['Galaxy', 'Ciel étoilé · DM Sans']],
    ['liquid', ['Liquid Frutiger', 'Lagon de Bora Bora · Quicksand']],
    ['dark-matter', ['Dark Matter', 'Trou noir · Grenze Gotisch']],
    ['light', ['Light', 'Brume alpine · Inter']],
    ['save', ['Save', 'Sans effets · Système']],
    ['neko', ['Neko', 'Cerisiers en fleurs · Nunito']],
    ['perso', ['Perso', 'Ton image, tes couleurs et tes polices']],
  ]);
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
  const loginTheme = () => read(last) || { id: 'galaxy', level: 55, own: { ...defaults } };
  let saved = loginTheme();

  function read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const id = value?.id === 'kawaii' ? 'neko' : value?.id;
      if (!themes.has(id) || !Number.isInteger(value.level) || value.level < 0 || value.level > 100)
        return null;
      const own = { ...defaults },
        custom = value.own || {};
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
      ]) {
        if (Number.isInteger(custom[k]) && custom[k] >= min && custom[k] <= max) own[k] = custom[k];
      }
      if (['cover', 'contain', 'repeat'].includes(custom.fit)) own.fit = custom.fit;
      if (key !== last && /^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(custom.image))
        own.image = custom.image;
      return { id, level: value.level, own };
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
  function apply({ id, level, own }) {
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
      filter: 'blur(' + own.blur + 'px) saturate(' + own.saturation + '%)',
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
    const meta = document.querySelector('meta[name="theme-color"]');
    meta.content = id === 'perso' ? own.base : getComputedStyle(root).getPropertyValue('--rail').trim();
  }

  function symbol(name, size = 17) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
  }

  function choice([id, [name, description]]) {
    return `<label class="theme-choice">
      <input type="radio" name="palette" aria-label="${name}" value="${id}">
      <span class="theme-card" data-palette="${id}">
        <span class="theme-art"><img alt="" width="42" height="42" src="${logo(id)}"></span>
        <span class="theme-label"><strong>${name}</strong><small>${description}</small></span>
        <span class="theme-dots" aria-hidden="true"></span>
      </span>
      <span class="theme-check" aria-hidden="true">${symbol('Check', 15)}</span>
    </label>`;
  }

  function editor() {
    const choices = fonts.map((f) => '<option>' + f + '</option>').join('');
    return `<section class="theme-studio" hidden>
      <div class="theme-sample">
        <div class="theme-photo"></div>
        <div class="theme-message"><img alt="" width="45" height="45" src="${logo('perso')}">
          <div><h3>Kumo</h3><p>Bienvenue dans ton espace !</p></div></div>
        <div class="theme-compose">Écris un message…<i>${symbol('Send')}</i></div>
      </div>
      <div class="theme-controls">
        <div class="theme-pick">
          <button type="button" class="secondary" data-upload>${symbol('Image')} Choisir un fond</button>
          <input type="file" id="theme-file" accept="image/jpeg,image/png,image/webp" hidden>
          <button class="icon" data-remove aria-label="Retirer l’image">${symbol('Trash2')}</button>
        </div>
        <small>JPEG, PNG ou WebP · 8 Mo maximum. ${account ? 'Sur cet appareil uniquement.' : 'L’image reste temporaire jusqu’à la connexion.'}</small>
        <details class="theme-position">
          <summary>Cadrage et filtres</summary>
          <label>Format<select name="fit"><option value="cover">Remplir</option><option value="contain">Image entière</option><option value="repeat">Mosaïque</option></select></label>
          ${[
            ['horizontal', 'Horizontal', 0, 100, '%'],
            ['vertical', 'Vertical', 0, 100, '%'],
            ['zoom', 'Zoom', 100, 200, '%'],
            ['blur', 'Flou', 0, 16, 'px'],
            ['saturation', 'Couleur', 0, 180, '%'],
          ]
            .map(
              ([key, title, min, max, unit]) =>
                `<label>${title}<input type="range" min="${min}" max="${max}" name="${key}"><output data-unit="${unit}" for="${key}"></output></label>`,
            )
            .join('')}
        </details>
        <div class="theme-swatches">
          <label>Fond<input type="color" name="base"></label>
          <label>Accent<input type="color" name="accent"></label>
          <label>Nuance<input type="color" name="second"></label>
        </div>
        <label>Texte<select name="type">${choices}</select></label>
        <label>Titres<select name="display">${choices}</select></label>
        <label>Arrondi<input type="range" min="0" max="22" name="radius"></label>
        <button class="link" data-reset>Réinitialiser Perso</button>
      </div>
    </section>`;
  }

  function open() {
    if (document.getElementById('appearance')) return;
    const el = document.createElement('dialog');
    el.id = 'appearance';
    el.setAttribute('aria-labelledby', 'appearance-title');
    el.innerHTML = `
      <div class="modal-head">
        <h2 id="appearance-title">Apparence</h2>
        <button class="icon" data-cancel aria-label="Fermer">${symbol('X', 20)}</button>
      </div>
      <div class="theme-scroll scroll">
        <div class="theme-grid" role="radiogroup" aria-label="Thème de Kumo">
          ${Array.from(themes, choice).join('')}
          <button type="button" class="secondary" data-edit>Personnaliser ${symbol('ChevronRight')}</button>
        </div>
        ${editor()}
        <div class="theme-level">
          <label for="decor-level">Décor des discussions</label>
          <input id="decor-level" type="range" min="0" max="100" step="5">
          <output for="decor-level"></output>
        </div>
        <details class="theme-credits"><summary>Crédits des fonds</summary>
        <p>Dark Matter · NASA’s Goddard Space Flight Center / Jeremy Schnittman, Black Hole Accretion Disk Visualization, 2019. Teinte violette à l’écran.</p>
        <p>Neko · Hisashi, Stretching black cat on a railing and cherry blossom trees, 2009. CC BY-SA 2.0 · https://creativecommons.org/licenses/by-sa/2.0/</p>
        <p>Liquid · Yves Picq, Bora bora 9601a, 2009. CC BY-SA 3.0 · https://creativecommons.org/licenses/by-sa/3.0/</p>
        <p>Light · Michael Dennler, Misty mountain, CC0. Les images sont redimensionnées en WebP et gardent leurs licences. Galaxy conserve son illustration IA originale.</p></details>
        <p class="error" role="alert"></p>
      </div>
      <div class="form-actions">
        <button type="button" class="link" data-back hidden>Retour aux thèmes</button>
        <button type="button" class="secondary" data-cancel>Annuler</button>
        <button type="button" class="primary" data-save>${symbol('Check')}Appliquer</button>
      </div>`;
    document.body.append(el);
    const get = (selector) => el.querySelector(selector);
    const range = get('#decor-level');
    const error = get('.error');
    const setRadio = (id) => (get('input[value="' + id + '"]').checked = true);
    const own = { ...saved.own };
    const selected = () => ({ id: get('[name=palette]:checked').value, level: range.valueAsNumber, own });
    const preview = () => {
      const value = selected();
      get('.theme-level output').value = value.level + ' %';
      range.disabled = value.id === 'save';
      if (range.disabled) get('.theme-level output').value = 'Désactivé';
      get('[data-remove]').hidden = !own.image;
      for (const out of el.querySelectorAll('[data-unit]')) {
        const k = out.getAttribute('for');
        out.value = own[k] + out.dataset.unit;
      }
      apply(value);
    };
    const loadFields = () => {
      for (const key of Object.keys(own).filter((k) => k !== 'image'))
        get('[name=' + key + ']').value = own[key];
    };
    function edit(active) {
      get('.theme-grid').hidden = active;
      get('.theme-studio').hidden = get('[data-back]').hidden = !active;
      get('#appearance-title').textContent = active ? 'Thème Perso' : 'Apparence';
      setRadio('perso');
      preview();
      get('.theme-scroll').scrollTop = 0;
      get(active ? '[data-upload]' : '[data-edit]').focus();
    }
    el.addEventListener('input', (e) => {
      const key = e.target.name;
      if (Object.hasOwn(own, key))
        own[key] = e.target.type === 'range' ? e.target.valueAsNumber : e.target.value;
      preview();
    });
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
        error.textContent = 'Choisis une image JPEG, PNG ou WebP valide de 8 Mo maximum.';
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        bmp?.close();
        get('[data-save]').disabled = get('[data-upload]').disabled = false;
      }
    };
    el.addEventListener('close', () => {
      el.remove();
      apply(saved);
    });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-save]')) {
        const value = selected();
        try {
          store(value);
        } catch {
          error.textContent =
            'Stockage plein ou bloqué. Retire l’image ou libère de la place sur cet appareil.';
          error.scrollIntoView({ block: 'nearest' });
          return;
        }
        saved = value;
        changedOnLogin = !account;
        el.close();
      } else if (e.target.closest('[data-cancel]')) el.close();
      else if (e.target.closest('[data-upload]')) get('#theme-file').click();
      else if (e.target.closest('[data-back]')) edit(false);
      else if (e.target.closest('[data-edit]')) edit(true);
      else if (e.target.closest('[data-remove],[data-reset]')) {
        if (e.target.closest('[data-reset]')) Object.assign(own, defaults);
        own.image = '';
        error.textContent = '';
        loadFields();
        preview();
      } else if (e.target === el) {
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          el.close();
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
    range.value = saved.level;
    loadFields();
    preview();
    el.showModal();
    get('[name=palette]:checked').focus({ preventScroll: true });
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
    root.dataset.theme !== 'save' &&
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
  return Object.freeze({ user, open, motion, enterServer });
})();
