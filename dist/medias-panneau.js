'use strict';
// Panneau GIF, stickers et émojis, à droite de la saisie. Le même sert aux réactions.
const KumoPanel = (() => {
  const t = (text) => KumoI18n.t(text);
  const panel = document.createElement('section');
  panel.id = 'media-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('translate', 'no');
  document.body.append(panel);
  let opener,
    message = '',
    tab = 'emoji',
    room,
    gifs = null,
    query = '',
    favorites = false,
    timer,
    round = 0;
  const tabs = [
    ['gif', 'GIF', 'attach'],
    ['sticker', 'Stickers', 'write'],
    ['emoji', 'Émojis', 'write'],
  ];
  const body = () => panel.querySelector('.mz-body');
  const empty = (text, extra = '') =>
    `<div class="mz-none"><img src="assets/kumo.svg" alt="" width="64" height="64"><p>${esc(t(text))}</p>${extra}</div>`;

  function open(target, id = '') {
    if (!panel.hidden && opener === target) return close();
    opener = target;
    message = id;
    room = cid;
    query = '';
    favorites = false;
    panel.setAttribute('aria-label', t(id ? 'Ajouter une réaction' : 'GIF, stickers et émojis'));
    panel.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    draw();
    place();
  }
  function close(focus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    panel.replaceChildren();
    clearTimeout(timer);
    round++;
    opener?.setAttribute('aria-expanded', 'false');
    if (focus) (opener?.isConnected ? opener : draft).focus();
  }
  function place() {
    if (mobile.matches) {
      panel.removeAttribute('style');
      return;
    }
    const r = (message ? opener : $('#composer')).getBoundingClientRect();
    const height = panel.offsetHeight;
    const top = r.top - height - 8 > 8 ? r.top - height - 8 : Math.min(innerHeight - height - 8, r.bottom + 8);
    panel.style.left = Math.max(8, Math.min(r.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8)) + 'px';
    panel.style.top = Math.max(8, top) + 'px';
  }
  function draw() {
    const choices = message ? [] : tabs.filter(([, , right]) => KumoSpaces.allowed(right) && !(editId && right));
    const current = message || editId ? 'emoji' : choices.some(([id]) => id === tab) ? tab : 'emoji';
    if (!message && !editId) tab = current;
    panel.dataset.tab = current;
    panel.innerHTML = `${
      choices.length > 1
        ? `<div class="mz-tabs" role="tablist">${choices.map(([id, name]) => `<button type="button" role="tab" id="mz-tab-${id}" data-tab="${id}" aria-selected="${id === current}" tabindex="${id === current ? 0 : -1}">${esc(t(name))}</button>`).join('')}</div>`
        : message
          ? '<h3>' + esc(t('Ajouter une réaction')) + '</h3>'
          : ''
    }<div class="mz-find"></div><div class="mz-body scroll" ${choices.length > 1 ? 'role="tabpanel" aria-labelledby="mz-tab-' + current + '"' : ''}></div><div class="mz-foot"></div>`;
    ({ gif: drawGifs, sticker: drawStickers, emoji: drawEmojis })[current]();
  }
  function search(placeholder, label, input) {
    panel.querySelector('.mz-find').innerHTML =
      `<label class="mz-search">${icon('Search', 17)}<input type="search" maxlength="50" autocomplete="off" value="${esc(query)}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}"></label>`;
    const field = panel.querySelector('.mz-search input');
    field.oninput = () => {
      query = field.value;
      input();
    };
    // Sur téléphone, le clavier masquerait le panneau dès l'ouverture.
    if (matchMedia('(hover:hover)').matches) field.focus({ preventScroll: true });
  }

  // GIF
  const saved = () => data.mediaFavorites?.gif || [];
  function tile(gif) {
    const box = document.createElement('div');
    box.className = 'mz-tile';
    box.style.setProperty('--ratio', Math.max(0.5, Math.min(2.4, gif.w / gif.h)));
    const starred = saved().some((g) => g.url === gif.url);
    box.innerHTML = `<button type="button" class="mz-send" aria-label="${esc(t('Envoyer') + ' · ' + (gif.title || 'GIF'))}"><img alt="${esc(gif.title || 'GIF')}"></button>
      <button type="button" class="icon mz-star" aria-pressed="${starred}" title="${esc(t('Favori'))}" aria-label="${esc(t('Favori'))}">${icon('Star', 17)}</button>`;
    const img = box.querySelector('img');
    img.kumoMedia = gif.preview || gif;
    img.dataset.gif = '';
    const { preview, ...value } = gif;
    box.querySelector('.mz-send').onclick = async () => {
      close();
      await KumoMedias.quick({ gif: value });
      draft.focus();
    };
    const star = box.querySelector('.mz-star');
    star.onclick = async () => {
      const on = star.getAttribute('aria-pressed') !== 'true';
      if (await commit({ type: 'media-favorite', kind: 'gif', value, on })) {
        star.setAttribute('aria-pressed', on);
        if (favorites && !on) box.remove();
      }
    };
    return box;
  }
  const columns = () => {
    const pane = document.createElement('div');
    pane.className = 'mz-gifs';
    pane.append(document.createElement('div'), document.createElement('div'));
    const heights = [0, 0];
    pane.kumoAdd = (items) => {
      for (const gif of items) {
        const i = heights[0] <= heights[1] ? 0 : 1;
        heights[i] += 1 / Math.max(0.5, Math.min(2.4, gif.w / gif.h));
        pane.children[i].append(tile(gif));
      }
    };
    return pane;
  };
  async function drawGifs() {
    const now = ++round;
    panel.querySelector('.mz-foot').innerHTML =
      `<button type="button" class="mz-link" data-do="import">${icon('Image', 16)}${esc(t('Importer un GIF'))}</button><button type="button" class="mz-link" data-do="favorites" aria-pressed="${favorites}">${icon('Star', 16)}${esc(t('Favoris'))}</button><small></small>`;
    if (favorites) {
      const pane = columns();
      panel.querySelector('.mz-find').innerHTML = '';
      if (!saved().length) body().innerHTML = empty('Touche l’étoile d’un GIF pour le retrouver ici.');
      else {
        body().replaceChildren(pane);
        pane.kumoAdd(saved());
      }
      return;
    }
    body().innerHTML = `<div class="mz-wait" role="status">${esc(t('Chargement…'))}</div>`;
    let page = 1,
      more = false,
      busy = false;
    const pane = columns();
    const ask = async (first) => {
      busy = true;
      try {
        const found = await KumoMedias.api('gif-search', { q: query, page, lang: KumoI18n.code });
        if (now !== round || panel.hidden) return;
        gifs = found;
        if (!found.enabled) {
          panel.querySelector('.mz-find').innerHTML = '';
          body().innerHTML = empty(
            'La recherche de GIF n’est pas activée sur ce serveur. Tu peux importer un GIF depuis ton appareil.',
          );
          return;
        }
        panel.querySelector('.mz-foot small').textContent = found.credit;
        if (first) {
          const field = panel.querySelector('.mz-search input');
          if (!field) search(found.placeholder, t('Rechercher un GIF'), later);
          if (!found.items.length) body().innerHTML = empty('Aucun GIF trouvé.');
          else body().replaceChildren(pane);
        }
        pane.kumoAdd(found.items);
        more = found.next;
      } catch (error) {
        if (now !== round || panel.hidden) return;
        if (first)
          body().innerHTML = empty(error.message, `<button type="button" class="secondary compact" data-do="again">${esc(t('Réessayer'))}</button>`);
      } finally {
        busy = false;
      }
    };
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(drawGifs, 350);
    };
    body().onscroll = () => {
      const el = body();
      if (more && !busy && el && el.scrollHeight - el.scrollTop - el.clientHeight < 300) {
        page++;
        ask(false);
      }
    };
    await ask(true);
  }

  // Stickers, rangés par serveur
  function group(title, inner, id = '') {
    return `<section ${id ? 'id="' + id + '"' : ''}><h4>${title}</h4>${inner}</section>`;
  }
  const spaceTitle = (s) => `<span class="kg-symbol">${KumoGroups.symbol(s)}</span><span class="cut">${esc(s.name)}</span>`;
  function drawStickers() {
    round++;
    const all = KumoMedias.custom('sticker'),
      kept = data.mediaFavorites?.sticker || [];
    const flat = all.flatMap(([, list]) => list);
    const cell = (e) =>
      `<div class="mz-tile"><button type="button" class="mz-send" data-sticker="${e.id}" data-name="${esc(e.name)}" title=":${esc(e.name)}:" aria-label="${esc(t('Envoyer') + ' · ' + e.name)}"><img data-emoji-id="${e.id}" alt=":${esc(e.name)}:"></button><button type="button" class="icon mz-star" data-star="${e.id}" aria-pressed="${kept.includes(e.id)}" title="${esc(t('Favori'))}" aria-label="${esc(t('Favori') + ' · ' + e.name)}">${icon('Star', 17)}</button></div>`;
    const grid = (list) => '<div class="mz-stickers">' + list.map(cell).join('') + '</div>';
    const fill = () => {
      const match = (e) => e.name.toLowerCase().includes(query.trim().toLowerCase());
      const mine = kept.map((id) => flat.find((e) => e.id === id)).filter((e) => e && match(e));
      const html =
        (mine.length ? group(icon('Star', 15) + esc(t('Favoris')), grid(mine)) : '') +
        all
          .map(([s, list]) => [s, list.filter(match)])
          .filter(([, list]) => list.length)
          .map(([s, list]) => group(spaceTitle(s), grid(list)))
          .join('');
      body().innerHTML = html || empty(flat.length ? 'Aucun sticker trouvé.' : 'Aucun sticker pour le moment.');
    };
    if (flat.length > 8) search(t('Rechercher un sticker'), t('Rechercher un sticker'), fill);
    fill();
    foot();
  }
  function foot() {
    panel.querySelector('.mz-foot').innerHTML =
      !message && KumoMedias.mayManage(server())
        ? `<button type="button" class="mz-link" data-do="manage">${icon('Plus', 16)}${esc(t(panel.dataset.tab === 'sticker' ? 'Ajouter un sticker' : 'Ajouter un émoji'))}</button>`
        : '';
  }

  // Émojis
  function drawEmojis() {
    round++;
    const all = KumoMedias.custom('emoji');
    const plain = (emoji) => `<button type="button" data-emoji="${esc(emoji)}" aria-label="${esc(emoji)}">${KumoMedias.reaction(emoji)}</button>`;
    const own = (e) =>
      `<button type="button" data-emoji=":${esc(e.name)}:${e.id}" title=":${esc(e.name)}:" aria-label=":${esc(e.name)}:"><img class="mz-emoji" data-emoji-id="${e.id}" alt=":${esc(e.name)}:"></button>`;
    const known = new Set(all.flatMap(([, list]) => list.map((e) => ':' + e.name + ':' + e.id)));
    const usual = recentEmojis.filter((e) => !e.startsWith(':') || known.has(e));
    const fill = () => {
      const q = query.trim().toLowerCase().replace(/:/g, '');
      const rows = [
        ...(usual.length && !q ? [[esc(t('Récents')), usual.map(plain), usual[0].startsWith(':') ? '🕘' : usual[0]]] : []),
        ...all
          .map(([s, list]) => [spaceTitle(s), list.filter((e) => e.name.toLowerCase().includes(q)).map(own), s])
          .filter(([, list]) => list.length),
        ...emojiSections
          .filter(([name]) => !q || t(name).toLowerCase().includes(q))
          .map(([name, list]) => [esc(t(name)), list.map(plain), list[0]]),
      ];
      body().innerHTML =
        rows.map(([title, list], i) => group(title, '<div class="mz-emojis">' + list.join('') + '</div>', 'mz-part-' + i)).join('') ||
        empty('Aucun émoji trouvé.');
      const nav = panel.querySelector('.mz-jump');
      nav.hidden = !!q || rows.length < 2;
      nav.innerHTML = rows
        .map(([title, , mark], i) => {
          const name = typeof mark === 'object' ? esc(mark.name) : title;
          return `<button type="button" data-part="${i}" title="${name}" aria-label="${name}">${typeof mark === 'object' ? '<span class="kg-symbol">' + KumoGroups.symbol(mark) + '</span>' : mark}</button>`;
        })
        .join('');
    };
    if (all.length) search(t('Rechercher un émoji'), t('Rechercher un émoji'), fill);
    panel.querySelector('.mz-find').insertAdjacentHTML('beforeend', '<div class="mz-jump scroll"></div>');
    fill();
    foot();
  }
  function remember(emoji) {
    const i = recentEmojis.indexOf(emoji);
    if (i >= 0) recentEmojis.splice(i, 1);
    recentEmojis.unshift(emoji);
    recentEmojis.length = Math.min(recentEmojis.length, 28);
  }
  function insert(value) {
    if (draft.value.length + value.length - (draft.selectionEnd - draft.selectionStart) > draft.maxLength)
      return notify(t('Ton message atteint la limite de caractères.'));
    draft.setRangeText(value, draft.selectionStart, draft.selectionEnd, 'end');
    draft.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function pick(emoji) {
    const [, name, id] = KumoMediaModel.reactionKey.exec(emoji) || [];
    if (!id) return insert(emoji);
    KumoMedias.chosen.set(name, id);
    const before = draft.value[draft.selectionStart - 1];
    insert((before && !/\s/.test(before) ? ' ' : '') + ':' + name + ': ');
  }
  panel.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const { emoji, sticker, star, part, name } = el.dataset;
    if (el.dataset.tab) {
      tab = el.dataset.tab;
      query = '';
      favorites = false;
      draw();
      place();
      if (!panel.querySelector('.mz-search input:focus')) panel.querySelector('[role=tab][aria-selected=true]')?.focus();
    } else if (part) {
      const target = panel.querySelector('#mz-part-' + part);
      body().scrollTo({ top: target.offsetTop - body().offsetTop, behavior: KumoMedias.calm() ? 'auto' : 'smooth' });
    } else if (emoji) {
      remember(emoji);
      if (!message) {
        pick(emoji);
        // Maj permet d'en choisir plusieurs à la suite.
        if (!e.shiftKey && !mobile.matches) {
          close();
          draft.focus();
        }
        return;
      }
      const id = message;
      close();
      await updateMessage({ type: 'react', id, emoji });
    } else if (sticker) {
      close();
      await KumoMedias.quick({ sticker: { id: sticker, name } });
      if (!mobile.matches) draft.focus();
    } else if (star) {
      const on = el.getAttribute('aria-pressed') !== 'true';
      if (await commit({ type: 'media-favorite', kind: 'sticker', value: star, on })) drawStickers();
    } else if (el.dataset.do === 'manage') {
      const kind = panel.dataset.tab;
      close();
      KumoMedias.manage(sid, kind);
    } else if (el.dataset.do === 'favorites') {
      favorites = !favorites;
      drawGifs();
    } else if (el.dataset.do === 'again') drawGifs();
    else if (el.dataset.do === 'import') {
      close();
      const picker = document.createElement('input');
      const active = cid;
      picker.type = 'file';
      picker.accept = 'image/gif';
      picker.onchange = () => {
        if (active !== cid || !picker.files.length) return;
        if (!KumoMedias.attach(picker.files)) attach(picker.files[0]);
      };
      picker.click();
    }
  });
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close(true);
    }
    const now = document.activeElement;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || now?.matches('input')) return;
    const row = now?.closest('[role=tablist],.mz-emojis,.mz-stickers,.mz-jump');
    if (!row) return;
    const items = row.matches('.mz-emojis')
      ? [...panel.querySelectorAll('.mz-emojis button')]
      : [...row.querySelectorAll('button:not(.mz-star)')];
    const wide = row.matches('.mz-emojis') ? getComputedStyle(row).gridTemplateColumns.split(' ').length : 1;
    const jump = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[e.key];
    const next = items[items.indexOf(now) + jump];
    if (!next) return;
    e.preventDefault();
    next.focus();
    if (next.dataset.tab) next.click();
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!panel.hidden && !panel.contains(e.target) && !opener?.contains(e.target)) close();
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) close(true);
  });
  window.addEventListener('resize', () => {
    if (!panel.hidden) place();
  });

  // Autocomplétion de :nom:
  const list = document.createElement('div');
  list.id = 'media-suggest';
  list.hidden = true;
  list.setAttribute('role', 'listbox');
  list.setAttribute('translate', 'no');
  $('.compose-area').append(list);
  let at = 0,
    from = -1;
  function suggest() {
    const before = draft.value.slice(0, draft.selectionStart);
    const match = !home() && /(?:^|[\s(])(:([\p{L}\p{N}_]{2,32}))$/u.exec(before.slice(-40));
    const q = match?.[2].toLowerCase();
    const found = !match
      ? []
      : KumoMedias.custom('emoji')
          .flatMap(([s, items]) => items.map((e) => ({ ...e, space: s.name })))
          .filter((e) => e.name.toLowerCase().includes(q))
          .sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q))
          .slice(0, 6);
    list.hidden = !found.length;
    draft.setAttribute('aria-expanded', String(!list.hidden));
    if (list.hidden) return list.replaceChildren();
    from = before.length - match[1].length;
    at = 0;
    list.setAttribute('aria-label', t('Émojis'));
    list.innerHTML = found
      .map(
        (e, i) =>
          `<button type="button" role="option" tabindex="-1" id="mz-option-${i}" data-name="${esc(e.name)}" data-key="${e.id}" aria-selected="${!i}"><img class="mz-emoji" data-emoji-id="${e.id}" alt=""><span class="cut">:${esc(e.name)}:</span><small class="cut">${esc(e.space)}</small></button>`,
      )
      .join('');
    draft.setAttribute('aria-activedescendant', 'mz-option-0');
  }
  function choose(el) {
    KumoMedias.chosen.set(el.dataset.name, el.dataset.key);
    const end = draft.selectionStart;
    hide();
    draft.focus();
    draft.setRangeText(':' + el.dataset.name + ': ', from, end, 'end');
    draft.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function hide() {
    list.hidden = true;
    list.replaceChildren();
    draft.removeAttribute('aria-activedescendant');
    draft.setAttribute('aria-expanded', 'false');
  }
  draft.addEventListener('input', suggest);
  draft.addEventListener('blur', () => setTimeout(hide, 150));
  list.addEventListener('pointerdown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (el) choose(el);
  });
  // En phase de capture : Entrée choisit l'émoji au lieu d'envoyer le message.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target !== draft || list.hidden || e.isComposing) return;
      const items = [...list.children];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((el, i) => el.setAttribute('aria-selected', String(i === at)));
        draft.setAttribute('aria-activedescendant', 'mz-option-' + at);
      } else if (e.key === 'Enter' || e.key === 'Tab') choose(items[at]);
      else if (e.key === 'Escape') hide();
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  return { open, close };
})();
