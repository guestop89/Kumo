'use strict';
// Coque commune aux pages de gestion plein écran : menu, recherche, confirmation
// et barre « Modifications non enregistrées ».
const T = (text) => KumoI18n.t(text);
const TR = (text, values) => T(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const KumoPage = (() => {
  const pages = [];
  const code = (id) => 'K-' + String(id).padStart(6, '0');
  const when = (time) => new Date(time).toLocaleString(KumoI18n.code, { dateStyle: 'medium', timeStyle: 'short' });
  const day = (time) => new Date(time).toLocaleDateString(KumoI18n.code, { dateStyle: 'medium' });
  const attributes = (values) =>
    Object.entries(values)
      .map(([key, value]) => ` data-${key}="${esc(value)}"`)
      .join('');
  // Tous les libellés reçus ici sont déjà traduits.
  const btn = (action, label, glyph = '', values = {}, cls = 'secondary') =>
    `<button type="button" class="${cls}" data-do="${action}"${attributes(values)}>${glyph ? icon(glyph, 17) : ''}<span>${esc(label)}</span></button>`;
  const iconBtn = (action, label, glyph, values = {}, cls = '', off = false) =>
    `<button type="button" class="icon ${cls}" data-do="${action}"${attributes(values)} title="${esc(label)}" aria-label="${esc(label)}" ${off ? 'disabled' : ''}>${icon(glyph, 18)}</button>`;
  const text = (title, note = '') =>
    `<span class="kp-text"><strong>${esc(title)}</strong>${note ? '<small>' + esc(note) + '</small>' : ''}</span>`;
  const set = (title, body, note = '') =>
    body
      ? `<section class="kp-set">${title ? '<h3>' + esc(title) + '</h3>' : ''}${note ? '<p class="kp-note">' + esc(note) + '</p>' : ''}<div class="kp-rows">${body}</div></section>`
      : '';
  const row = (title, note, control = '', lead = '') =>
    `<div class="kp-row">${lead}${text(title, note)}${control}</div>`;
  const open = (action, title, note, values, lead = '', extra = '') =>
    `<button type="button" class="kp-row kp-open" data-do="${action}"${attributes(values)}>${lead}${text(title, note)}${extra}${icon('ChevronRight', 17)}</button>`;
  const toggle = (action, title, note, on, values = {}, off = false) =>
    `<label class="kp-row">${text(title, note)}<input type="checkbox" role="switch" data-change="${action}"${attributes(values)} ${on ? 'checked' : ''} ${off ? 'disabled' : ''}></label>`;
  const select = (action, label, options, current, values = {}) =>
    `<select data-change="${action}"${attributes(values)} aria-label="${esc(label)}">${options
      .map(
        ([value, name, off]) =>
          `<option value="${esc(value)}" ${String(value) === String(current) ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(name)}</option>`,
      )
      .join('')}</select>`;
  const empty = (label) =>
    `<div class="kp-empty"><img src="assets/kumo.svg" width="54" height="54" alt=""><p>${esc(label)}</p></div>`;
  const search = (label, value) =>
    `<label class="kp-search">${icon('Search', 17)}<input type="search" name="kp-q" maxlength="80" autocomplete="off" spellcheck="false" placeholder="${esc(label)}" aria-label="${esc(label)}" value="${esc(value)}"></label>`;
  // Un compte hors du cercle du fondateur n'a pas de fiche publique dans sa vue.
  const portrait = (p, size = 34) => {
    const known = person(p.id);
    return known
      ? face(known, size)
      : `<span class="avatar" style="--d:${size}px;--ink:var(--accent)"><b>${esc([...(p.name || '?')][0].toUpperCase())}</b></span>`;
  };

  // Enregistre une opération puis redessine. Les erreurs remontent à l'appelant.
  async function send(op) {
    const next = await KumoStore.state(who, op);
    if (next.revision >= data.revision) data = next;
    if (!KumoGroups.reconcile()) render(atEnd());
  }

  function confirm({ title, note = '', label, fn, danger = false, typed = '', body = '' }) {
    modal(
      title,
      `<form id="kp-confirm" autocomplete="off">${note ? '<p class="hint">' + esc(note) + '</p>' : ''}${body}
      ${typed ? `<label class="field">${esc(TR('Recopie « {name} » pour confirmer', { name: typed }))}<input type="text" name="typed" maxlength="64" autocapitalize="off" spellcheck="false"></label>` : ''}
      <p id="form-error" role="alert"></p>
      <div class="form-actions"><button type="button" class="secondary" data-act="close">${esc(T('Annuler'))}</button>
      <button type="submit" class="primary ${danger ? 'kp-danger' : ''}" ${typed ? 'disabled' : ''}>${esc(label)}</button></div></form>`,
      'kp-dialog',
    );
    const form = $('#kp-confirm');
    const submit = form.querySelector('[type=submit]');
    if (typed) form.elements.typed.oninput = (e) => (submit.disabled = e.target.value.trim() !== typed);
    // Une touche Entrée de trop ne doit pas valider une action destructrice.
    else if (!body) (danger ? form.querySelector('[data-act=close]') : submit).focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        await fn(new FormData(form));
        if (form.isConnected) dialog.close();
      } catch (error) {
        if (form.isConnected) form.querySelector('#form-error').textContent = KumoI18n.message(error.message);
        submit.disabled = false;
      }
    };
    return form;
  }

  function create({ id, sections, view, title, brand, watch, actions, search: finder, command }) {
    const el = document.createElement('dialog');
    el.id = id;
    el.className = 'kp';
    document.body.append(el);
    const page = { section: '', detail: null, el, state: {}, back: null };
    let form,
      save,
      initial = '',
      dirty = false,
      seenRefs = [],
      statusTimer;
    const serialize = () => JSON.stringify([...new FormData(form)].map(([k, v]) => [k, String(v)]));
    const status = (message, error = false) => {
      const node = el.querySelector('.kp-status');
      if (!node) return;
      node.textContent = message;
      node.classList.toggle('kp-error', error);
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => (node.textContent = ''), error ? 7000 : 3000);
    };
    page.status = status;
    function mark(value) {
      dirty = value;
      const bar = el.querySelector('.kp-bar');
      if (bar) bar.hidden = !dirty;
    }
    // La barre reste visible tant que les changements ne sont ni enregistrés ni annulés.
    function leave(fn) {
      if (!dirty) return fn();
      const bar = el.querySelector('.kp-bar');
      bar.classList.remove('kp-nudge');
      void bar.offsetWidth;
      bar.classList.add('kp-nudge');
      bar.querySelector('strong').textContent = T('Enregistre ou annule tes modifications avant de continuer.');
      bar.querySelector('[data-kp=save]').focus();
    }
    page.leave = leave;
    page.form = (node, fn) => {
      form = node;
      save = fn;
      initial = serialize();
      form.onsubmit = (e) => {
        e.preventDefault();
        if (dirty) submit();
      };
      const update = () => mark(serialize() !== initial);
      form.addEventListener('input', update);
      form.addEventListener('change', update);
      page.touched = update;
    };
    async function submit() {
      if (!form.reportValidity()) return;
      const buttons = el.querySelectorAll('.kp-bar button');
      buttons.forEach((b) => (b.disabled = true));
      const current = form;
      try {
        const op = save(new FormData(form));
        if (op) await send(op);
        if (form === current) mark(false);
        draw();
        status(T('Modifications enregistrées.'));
      } catch (error) {
        status(KumoI18n.message(error.message), true);
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    }
    const usable = () => sections().find((s) => s.id === page.section) || sections()[0];
    const focusKey = () => {
      const node = document.activeElement;
      if (!node || !el.contains(node)) return null;
      const caret = node.type === 'search' || node.type === 'text' ? node.selectionStart : null;
      for (const key of ['do', 'change', 'kp', 'go']) {
        if (node.dataset[key])
          return {
            path: `[data-${key}="${CSS.escape(node.dataset[key])}"]${node.dataset.id ? `[data-id="${CSS.escape(node.dataset.id)}"]` : ''}`,
          };
      }
      return node.name ? { path: `[name="${CSS.escape(node.name)}"]`, caret } : null;
    };
    function draw() {
      if (!el.open || !data) return;
      const current = usable();
      if (!current) return el.close();
      if (page.section !== current.id) page.detail = null;
      page.section = current.id;
      page.back = null;
      form = null;
      mark(false);
      seenRefs = watch();
      const body = el.querySelector('.kp-body');
      const top = body.scrollTop,
        focus = focusKey();
      el.querySelector('.kp-brand').innerHTML = brand();
      el.querySelector('nav').innerHTML = sections()
        .map(
          (s) =>
            `<button type="button" data-go="${s.id}" ${s.danger ? 'class="danger"' : ''} aria-current="${s.id === current.id ? 'page' : 'false'}">${icon(s.icon, 18)}<span>${esc(s.name)}</span></button>`,
        )
        .join('');
      page.title = current.name;
      body.innerHTML = view(current.id, page);
      el.querySelector('h2').textContent = page.title;
      el.querySelector('[data-kp=back]').hidden = !page.back;
      el.setAttribute('aria-label', title());
      page.after?.(body);
      page.after = null;
      body.scrollTop = top;
      if (focus) {
        const node = el.querySelector(focus.path);
        node?.focus({ preventScroll: true });
        if (focus.caret != null) node?.setSelectionRange?.(focus.caret, focus.caret);
      }
    }
    page.draw = draw;
    page.go = (section, detail = null) =>
      leave(() => {
        page.section = section;
        page.detail = detail;
        page.state.q = '';
        status('');
        const field = el.querySelector('.kp-side [name=kp-find]');
        if (field) field.value = page.state.find = '';
        draw();
        el.querySelector('.kp-body').scrollTop = 0;
        el.querySelector('nav [aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      });
    page.open = (section, detail = null) => {
      if (!el.open) {
        page.state = { q: '', find: '' };
        dirty = false;
        el.innerHTML = `<aside class="kp-side"><div class="kp-brand"></div>
          ${finder ? `<label class="kp-search kp-find">${icon('Search', 17)}<input type="search" name="kp-find" maxlength="120" autocomplete="off" spellcheck="false" placeholder="${esc(finder())}" aria-label="${esc(finder())}"></label>` : ''}
          <nav aria-label="${esc(title())}"></nav></aside>
          <div class="kp-main"><header><button type="button" class="icon kp-back" data-kp="back" aria-label="${esc(T('Retour'))}" title="${esc(T('Retour'))}" hidden>${icon('ChevronRight', 20)}</button>
          <h2 tabindex="-1" autofocus></h2><span class="kp-status" role="status"></span>
          <button type="button" class="icon kp-close" data-kp="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">${icon('X', 21)}</button></header>
          <div class="kp-body scroll"></div>
          <div class="kp-bar" role="group" aria-live="polite" hidden><strong>${esc(T('Modifications non enregistrées'))}</strong>
          <button type="button" class="secondary" data-kp="reset">${esc(T('Annuler'))}</button><button type="button" class="primary" data-kp="save">${esc(T('Enregistrer'))}</button></div></div>`;
        el.showModal();
      }
      page.go(section || page.section || sections()[0]?.id, detail);
    };
    page.close = () => el.open && el.close();
    // Appelé après chaque rendu : ne redessine que si les données affichées ont changé.
    page.sync = () => {
      if (!el.open) return;
      const refs = watch();
      if (!refs) {
        if (dialog.open) dialog.close();
        return el.close();
      }
      if (!dirty && (refs.length !== seenRefs.length || refs.some((r, i) => r !== seenRefs[i]))) draw();
    };
    // Une action rapide : bouton neutralisé pendant l'envoi, résultat annoncé.
    page.run = async (op, note = T('Action enregistrée')) => {
      try {
        await (typeof op === 'function' ? op() : send(op));
        draw();
        status(note);
      } catch (error) {
        draw();
        status(KumoI18n.message(error.message), true);
      }
    };
    page.confirm = (options) =>
      confirm({
        ...options,
        fn: async (values) => {
          await (typeof options.op === 'function' ? options.op(values) : send(options.op));
          draw();
          status(options.done || T('Action enregistrée'));
        },
      });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !el.contains(b)) return;
      const { kp, go, do: action } = b.dataset;
      if (kp === 'close') return leave(() => el.close());
      if (kp === 'back') return leave(() => page.back?.());
      if (kp === 'reset') return draw();
      if (kp === 'save') return submit();
      if (go) return page.go(go);
      if (action) return leave(() => actions[action]?.(b.dataset, b));
    });
    el.addEventListener('change', (e) => {
      const { change } = e.target.dataset;
      if (!change) return;
      const input = e.target;
      const value = input.type === 'checkbox' ? input.checked : input.value;
      if (dirty) {
        // Remettre la valeur affichée avant ce geste, sans perdre le formulaire en cours.
        if (input.type === 'checkbox') input.checked = input.defaultChecked;
        else for (const option of input.options || []) option.selected = option.defaultSelected;
        return leave(() => {});
      }
      actions[change]?.(input.dataset, input, value);
    });
    el.addEventListener('input', (e) => {
      if (!['kp-q', 'kp-find'].includes(e.target.name)) return;
      page.state[e.target.name === 'kp-q' ? 'q' : 'find'] = e.target.value;
      if (dirty) return leave(() => {});
      draw();
      page.typed?.(e.target.name);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.name === 'kp-find' && command) {
        e.preventDefault();
        command(e.target.value.trim(), page);
      }
    });
    el.addEventListener('cancel', (e) => {
      if (e.target !== el) return;
      e.preventDefault();
      if (page.back && !dirty) page.back();
      else leave(() => el.close());
    });
    el.addEventListener('close', (e) => {
      if (e.target !== el) return;
      el.replaceChildren();
      dirty = false;
      form = null;
    });
    pages.push(page);
    return page;
  }
  const sync = () => pages.forEach((page) => page.sync());
  return {
    create,
    sync,
    send,
    confirm,
    code,
    when,
    day,
    btn,
    iconBtn,
    text,
    set,
    row,
    open,
    toggle,
    select,
    empty,
    search,
    portrait,
  };
})();
// Bouton « Soutenir Kumo » : aucun paiement ici, seulement un lien choisi par le fondateur.
const KumoDonate = (() => {
  function open() {
    const { url, text } = data.donation || {};
    const host = url ? new URL(url).hostname : '';
    modal(
      T('Soutenir Kumo'),
      `<section class="kp-give" translate="no"><b aria-hidden="true">♥</b>
      <p>${esc(text || T('Un coup de pouce pour l’hébergement et le développement de Kumo.'))}</p>
      ${
        url
          ? `<div class="kp-domain">${icon('ExternalLink', 18)}<span><small>${esc(T('Tu vas ouvrir'))}</small><strong>${esc(host)}</strong></span></div>
        <a class="primary wide" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(T('Ouvrir dans le navigateur'))}</a>
        <p class="hint">${esc(T('Le don se fait sur ce site. Kumo ne voit ni paiement ni moyen de paiement.'))}</p>`
          : `<p class="hint">${esc(T('Aucune cagnotte n’est ouverte pour le moment.'))}</p>`
      }
      ${data.moderation ? `<button type="button" class="secondary wide" id="kp-give-setup">${icon('Settings', 17)}${esc(T('Régler les dons'))}</button>` : ''}
      </section>`,
      'kp-dialog',
    );
    const setup = $('#kp-give-setup');
    if (setup)
      setup.onclick = () => {
        dialog.close();
        KumoFounder.open('donations');
      };
  }
  return { open };
})();
