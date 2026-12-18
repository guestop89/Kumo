'use strict';

window.KumoThemes = (() => {
  const themes = new Map([
    ['nuit', 'Bleu nuit'],
    ['graphite', 'Graphite'],
    ['creme', 'Crème'],
    ['aurore', 'Aurore'],
    ['kawaii', 'Neko'],
    ['pixel', 'Pixel'],
  ]);
  const logo = (id) => (id === 'nuit' ? 'assets/kumo.svg' : 'assets/themes/' + id + '.svg');
  const root = document.documentElement;
  const last = 'kumo.theme.last';
  let account = null;
  let changedOnLogin = false;
  let dialog;
  let saved = read(last) || { id: 'nuit', level: 50 };

  // La préférence est propre à l'appareil. Un stockage bloqué n'empêche pas de changer de thème.
  function read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (themes.has(value?.id) && Number.isInteger(value.level) && value.level >= 0 && value.level <= 100) {
        return { id: value.id, level: value.level };
      }
    } catch {}
    return null;
  }

  function store() {
    try {
      const value = JSON.stringify(saved);
      if (account) localStorage.setItem(account, value);
      localStorage.setItem(last, value);
    } catch {}
  }

  function user(id) {
    account = id == null ? null : 'kumo.theme.account.' + id;
    if (account && !changedOnLogin) saved = read(account) || saved;
    changedOnLogin = false;
    apply(saved);
    store();
  }

  function updateLogos() {
    const src = logo(root.dataset.theme);
    for (const img of document.querySelectorAll('.brand img, .dm-title img, .tile.home img, .st-brand img')) {
      if (img.getAttribute('src') !== src) img.src = src;
    }
  }

  function apply({ id, level }) {
    root.style.setProperty('--decor', level / 100);
    if (root.dataset.theme === id) return;
    root.dataset.theme = id;
    root.style.setProperty('--theme-name', JSON.stringify(themes.get(id)));
    updateLogos();
    document.querySelector('link[rel="icon"]').href = logo(id);
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root)
      .getPropertyValue('--rail')
      .trim();
  }

  function choice([id, name]) {
    return `<label class="theme-choice">
      <input type="radio" name="palette" value="${id}">
      <span class="theme-card" data-palette="${id}">
        <span class="theme-art"><img alt="" width="34" height="34" src="${logo(id)}"></span>
        <span class="theme-label">${name}<span aria-hidden="true" class="theme-dots"></span></span>
      </span>
      <span class="theme-check" aria-hidden="true">${symbol('Check', 15)}</span>
    </label>`;
  }

  function symbol(name, size) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
  }

  function createDialog() {
    const el = document.createElement('dialog');
    el.id = 'appearance';
    el.setAttribute('aria-labelledby', 'appearance-title');
    el.innerHTML = `
      <div class="modal-head">
        <h2 id="appearance-title">Apparence</h2>
        <button type="button" class="icon" data-cancel aria-label="Fermer">${symbol('X', 20)}</button>
      </div>
      <div class="theme-grid" role="radiogroup" aria-label="Thème de Kumo">
        ${Array.from(themes, choice).join('')}
      </div>
      <div class="theme-level">
        <label for="decor-level">Décor des discussions</label>
        <output for="decor-level"></output>
        <input id="decor-level" type="range" min="0" max="100" step="5">
      </div>
      <div class="form-actions">
        <button type="button" class="secondary" data-cancel>Annuler</button>
        <button type="button" class="primary" data-save>${symbol('Check', 17)}Appliquer</button>
      </div>`;
    document.body.append(el);
    const range = el.querySelector('input[type=range]');
    const selected = () => ({ id: el.querySelector(':checked').value, level: range.valueAsNumber });
    const preview = () => {
      const value = selected();
      el.querySelector('output').value = value.level + ' %';
      apply(value);
    };
    el.addEventListener('input', preview);
    el.addEventListener('close', () => apply(saved));
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-save]')) {
        saved = selected();
        changedOnLogin = !account;
        store();
        el.close();
      } else if (e.target.closest('[data-cancel]')) el.close();
      else if (e.target === el) {
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          el.close();
      }
    });
    // Les raccourcis du chat et du profil ne doivent pas agir derrière cette fenêtre.
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
        e.preventDefault();
        el.querySelector('[data-save]').click();
      }
    });
    return () => {
      if (el.open) return;
      const radio = el.querySelector('input[value="' + saved.id + '"]');
      radio.checked = true;
      range.value = saved.level;
      preview();
      el.showModal();
      radio.focus({ preventScroll: true });
    };
  }

  function open() {
    if (!dialog) dialog = createDialog();
    dialog();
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
  return Object.freeze({ user, open });
})();
