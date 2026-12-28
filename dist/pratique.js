'use strict';
// Fonctions pratiques : menu de discussion, sourdine à durée, favoris, recherche filtrée, transfert,
// résumé d'absence, mode concentration et petites commandes. Réglages gardés sur cet appareil.
const KumoPratique = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const load = (key, initial) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Stockage refusé : valable pour cette page seulement. */
    }
  };
  const HOUR = 3600000;
  const account = () => who + '.' + (me()?.createdAt || me()?.trackedAt || 0);
  // Salon, groupe ou conversation privée encore accessible.
  function place(id) {
    const s = data.servers.find((s) => s.members.includes(who) && s.channels.some((c) => c.id === id && c.group !== 2));
    if (s) {
      const c = s.channels.find((c) => c.id === id),
        group = KumoGroups.isGroup(s);
      return { s: s.id, c: id, name: c.name, where: group ? t('Groupe') : s.name, art: group ? KumoGroups.symbol(s) : icon(c.icon, 20) };
    }
    const p = allDms().find((p) => dm(who, p.id) === id);
    return p && { s: '', c: id, name: p.name, where: t('Message privé'), art: face(p, 24, true) };
  }

  // ---- Sourdine : pour toujours, ou jusqu'à une heure donnée
  function dawn() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return +d;
  }
  function mute(id, until) {
    muted[profileKey(id)] = until || false;
    temp.set('muted', muted);
    drawHeader();
    drawSidebar();
    notify(!until ? T('Notifications réactivées.') : until === true ? T('Notifications désactivées pour cette discussion.') : fill('En sourdine jusqu’à {date}.', { date: when(until) }));
  }
  const when = (time) => new Intl.DateTimeFormat(KumoBadges.locale(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(time);
  function wake() {
    const over = Object.keys(muted).filter((k) => typeof muted[k] === 'number' && muted[k] <= Date.now());
    if (!over.length) return;
    for (const k of over) muted[k] = false;
    temp.set('muted', muted);
    if (!data) return;
    if (!home()) drawHeader();
    drawSidebar();
  }
  wake();
  setInterval(wake, 20000);

  // ---- Favoris : tout en haut, quel que soit le serveur ouvert
  let owner = null,
    stars = [];
  function own() {
    if (owner === account()) return;
    owner = account();
    const list = load('kumo.favoris.' + owner, []);
    stars = Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 12) : [];
  }
  const starred = (id) => {
    own();
    return stars.includes(id);
  };
  function star(id) {
    own();
    const had = stars.includes(id);
    if (!had && stars.length >= 12) return notify(t('Douze favoris maximum.'));
    stars = had ? stars.filter((x) => x !== id) : [...stars, id];
    save('kumo.favoris.' + owner, stars);
    drawSidebar();
    notify(t(had ? 'Retiré des favoris.' : 'Ajouté en haut de la liste.'));
  }
  function sidebar() {
    own();
    const box = $('#channels');
    const list = stars.map(place).filter(Boolean);
    const html = list.length
      ? `<div class="category">${icon('Star', 14)}<span class="cut">${esc(t('Favoris'))}</span></div>` +
        list
          .map((x) => {
            const n = unread(x.c),
              quiet = muted[profileKey(x.c)];
            return `<button type="button" class="channel ${cid === x.c ? 'active' : ''} ${n ? 'unread' : ''}" data-kp-go="${x.c}" title="${esc(x.name + ' · ' + x.where)}"><span class="kp-art">${x.art}</span><span class="cut">${esc(x.name)}</span>${KumoMessages.badge(x.c)}${n ? `<span class="count">${n > 99 ? '99+' : n}</span>` : quiet ? icon('BellOff', 15) : ''}</button>`;
          })
          .join('')
      : '';
    let old = $('#kp-stars');
    if (!html) return old?.remove();
    if (!old) {
      old = document.createElement('section');
      old.id = 'kp-stars';
      old.setAttribute('translate', 'no');
    }
    if (old.kumoHtml !== html) old.innerHTML = old.kumoHtml = html;
    if (box.firstElementChild !== old) box.prepend(old);
  }

  // ---- Menu de la discussion : cloche ou titre
  const item = (act, glyph, label, extra = '') => `<button type="button" class="option" data-kp="${act}" ${extra}>${icon(glyph, 18)}${esc(t(label))}</button>`;
  function menu(target) {
    const quiet = muted[profileKey(cid)],
      wide = !narrow.matches;
    popup(
      target,
      `<p class="kc-title">${esc(place(cid)?.name || '')}</p>` +
        item('star', 'Star', starred(cid) ? 'Retirer des favoris' : 'Ajouter aux favoris') +
        (quiet
          ? item('mute', 'Bell', 'Réactiver les notifications', 'data-until="0"') +
            (typeof quiet === 'number' ? `<p class="kc-title">${esc(fill('En sourdine jusqu’à {date}.', { date: when(quiet) }))}</p>` : '')
          : `<p class="kc-title">${esc(t('Mettre en sourdine'))}</p>` +
            item('mute', 'BellOff', 'Pendant 1 heure', `data-until="${Date.now() + HOUR}"`) +
            item('mute', 'BellOff', 'Pendant 8 heures', `data-until="${Date.now() + 8 * HOUR}"`) +
            item('mute', 'BellOff', 'Jusqu’à demain 9 h', `data-until="${dawn()}"`) +
            item('mute', 'BellOff', 'Jusqu’à nouvel ordre', 'data-until="1"')) +
        (wide ? item('focus', 'Expand', focused() ? 'Quitter le mode concentration' : 'Mode concentration') : ''),
      'kp-menu',
      true,
    );
  }

  // ---- Mode concentration
  const focused = () => document.body.classList.contains('kp-focus');
  function focus(on = !focused()) {
    if (on && home()) return;
    document.body.classList.toggle('kp-focus', on);
    if (on) notify(t('Mode concentration. Échap pour revenir.'));
    if (!on) $('#kp-exit')?.remove();
    else if (!$('#kp-exit')) {
      const b = document.createElement('button');
      b.id = 'kp-exit';
      b.type = 'button';
      b.className = 'secondary compact';
      b.innerHTML = icon('PanelLeft', 17) + esc(t('Quitter le mode concentration'));
      b.onclick = () => focus(false);
      $('#chat').append(b);
    }
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && focused() && pop.hidden && !document.querySelector('dialog[open]')) focus(false);
  });

  // ---- Recherche filtrée
  let filters = { from: '', has: '', since: '', all: false };
  const plain = (s) =>
    String(s)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const kinds = {
    image: (m) => !!m.image || !!m.gif || (m.files || []).some((f) => KumoMediaModel.kindOf(f.type) === 'image'),
    video: (m) => (m.files || []).some((f) => KumoMediaModel.kindOf(f.type) === 'video'),
    audio: (m) => (m.files || []).some((f) => KumoMediaModel.kindOf(f.type) === 'audio'),
    file: (m) => (m.files || []).some((f) => KumoMediaModel.kindOf(f.type) === 'file'),
    link: (m) => /https?:\/\/\S/.test(m.text || ''),
    pin: (m) => !!m.pinned,
  };
  const days = { jour: 1, semaine: 7, mois: 30 };
  function search() {
    query = '';
    filters = { from: '', has: '', since: '', all: home() };
    const pick = (name, label, list) =>
      `<label class="kp-pick"><span class="kp-hide">${esc(t(label))}</span><select data-kp-filter="${name}"><option value="">${esc(t(label))}</option>${list.map(([v, text]) => `<option value="${v}">${esc(text)}</option>`).join('')}</select></label>`;
    modal(
      t('Rechercher'),
      `<div class="filter">${icon('Search', 19)}<input type="search" id="query" aria-label="${esc(t('Rechercher un message'))}" placeholder="${esc(t('Mot, phrase ou pseudo…'))}" autocomplete="off"></div>
      <div class="kp-filters">${pick('from', 'De tout le monde', writers())}${pick('has', 'Tous les messages', [
        ['image', t('Avec une image')],
        ['video', t('Avec une vidéo')],
        ['audio', t('Avec du son')],
        ['file', t('Avec un fichier')],
        ['link', t('Avec un lien')],
        ['pin', t('Épinglés')],
      ])}${pick('since', 'Toutes les dates', [
        ['jour', t('Aujourd’hui et hier')],
        ['semaine', t('7 derniers jours')],
        ['mois', t('30 derniers jours')],
      ])}<label class="kp-all"><input type="checkbox" data-kp-filter="all"> ${esc(t('Partout'))}</label></div>
      <p class="kp-count" role="status"></p><div id="results"></div>`,
      'search-modal',
    );
    const box = dialog.querySelector('.kp-filters');
    box.onchange = (e) => {
      const key = e.target.dataset.kpFilter;
      filters[key] = key === 'all' ? e.target.checked : e.target.value;
      if (key === 'all') {
        const from = box.querySelector('[data-kp-filter=from]');
        from.innerHTML = `<option value="">${esc(t('De tout le monde'))}</option>` + writers().map(([v, text]) => `<option value="${v}">${esc(text)}</option>`).join('');
        from.value = filters.from;
        filters.from = from.value;
      }
      results();
    };
    $('#query').oninput = (e) => {
      query = e.target.value;
      results();
    };
    results();
    $('#query').focus();
  }
  const scope = () => (filters.all ? null : new Set(sid ? channels().map((c) => c.id) : [cid]));
  function writers() {
    const ids = scope(),
      found = new Set(data.messages.filter((m) => !ids || ids.has(m.channel)).map((m) => m.author));
    return [...found]
      .map((id) => person(id))
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((p) => [p.id, p.name]);
  }
  function results() {
    if (!$('#results') || !$('#query')) return;
    const ids = scope(),
      words = plain(query).split(/\s+/).filter(Boolean),
      from = filters.from === '' ? null : Number(filters.from),
      after = days[filters.since] ? Date.now() - days[filters.since] * 24 * HOUR : 0;
    const active = words.length || from !== null || filters.has || after;
    const rooms = new Map();
    const at = (id) => (rooms.has(id) ? rooms.get(id) : rooms.set(id, place(id)).get(id));
    const list = !active
      ? []
      : data.messages
          .filter((m) => {
            if ((ids && !ids.has(m.channel)) || m.time < after || (from !== null && m.author !== from)) return false;
            if (filters.has && !kinds[filters.has](m)) return false;
            if (!at(m.channel)) return false;
            if (!words.length) return true;
            const text = plain([m.text, m.image?.name, KumoMedias.label(m), person(m.author)?.name].join(' '));
            return words.every((w) => text.includes(w));
          })
          .reverse();
    dialog.querySelector('.kp-count').textContent = !active
      ? t('Écris un mot ou choisis un filtre.')
      : fill(list.length > 1 ? '{n} résultats' : '{n} résultat', { n: list.length > 100 ? '100+' : list.length });
    $('#results').innerHTML = list
      .slice(0, 100)
      .map((m) => {
        const p = person(m.author),
          x = at(m.channel);
        return `<button type="button" class="result" data-kp-result="${m.id}"><span class="byline">${face(p, 23)}${username(p)}<small class="cut">${esc((filters.all && x.s ? x.where + ' · ' : '') + x.name)}</small><time>${esc(KumoMessages.stamp(m.time))}</time></span>
        <span class="snippet">${light(KumoMessages.plain(m.text) || m.image?.name || KumoMedias.label(m), words)}</span></button>`;
      })
      .join('');
  }
  // Surligne les mots trouvés, accents compris, autour du premier.
  function light(text, words) {
    const flat = [...text].map((c) => plain(c) || c);
    if (!words.length || flat.some((c) => c.length !== 1)) return esc(text);
    const line = flat.join(''),
      chars = [...text],
      on = new Set();
    let first = Infinity;
    for (const w of words)
      for (let i = line.indexOf(w); i >= 0; i = line.indexOf(w, i + w.length)) {
        first = Math.min(first, i);
        for (let k = 0; k < w.length; k++) on.add(i + k);
      }
    const start = first > 60 && first !== Infinity ? first - 40 : 0;
    let html = start ? '…' : '',
      open = false;
    for (let i = start; i < chars.length; i++) {
      if (on.has(i) !== open) html += (open = !open) ? '<mark>' : '</mark>';
      html += esc(chars[i]);
    }
    return html + (open ? '</mark>' : '');
  }
  function visit(id) {
    const m = findMsg(id),
      x = m && place(m.channel);
    if (!x) return notify('Message introuvable.');
    dialog.close();
    if (cid !== m.channel || KumoActivity.active) go(x.s, m.channel);
    if (m.thread) KumoThreads.open(m.thread, id);
    else jumpTo(id);
  }

  // ---- Transférer : le message est préparé dans l'autre discussion, tu le relis avant l'envoi
  function forward(m) {
    KumoVivant.jump(t('Transférer vers…'), async (x) => {
      const from = place(m.channel),
        text = KumoMessages.plain(m.text || '').trim();
      const head = `**${person(m.author).name}**` + (from?.s ? ` · #${from.name}` : '');
      const quote = [head, ...text.split('\n')].filter(Boolean).map((l) => '> ' + l).join('\n');
      const files = m.files || [];
      go(x.s, x.c);
      if (!KumoSpaces.allowed('write')) return;
      draft.value = (quote.slice(0, 1800) + '\n' + draft.value).slice(0, draft.maxLength);
      draft.dispatchEvent(new Event('input', { bubbles: true }));
      autoSize();
      draft.focus();
      draft.setSelectionRange(draft.value.length, draft.value.length);
      notify(t('Message prêt. Relis-le puis envoie-le.'));
      if (!files.length) return;
      if (files.reduce((n, f) => n + f.size, 0) > 25 * 1048576) return notify(t('Fichiers trop lourds pour être transférés ici.'));
      try {
        const copies = [];
        for (const f of files) {
          const res = await fetch(await KumoMedias.source(f));
          if (!res.ok) throw Error();
          copies.push(new File([await res.blob()], f.name, { type: f.type }));
        }
        if (cid === x.c) KumoMedias.attach(copies);
      } catch {
        notify(t('Un fichier n’a pas pu être repris.'));
      }
    });
  }

  // ---- Pendant ton absence
  const stampKey = () => 'kumo.passage.' + account();
  let checked = null;
  function presence() {
    if (!data || who === null) return;
    const id = account();
    if (checked !== id) {
      checked = id;
      const last = Number(load(stampKey(), 0));
      if (last && Date.now() - last > 0.5 * HOUR) setTimeout(summary, 1500);
    }
    if (!document.hidden) save(stampKey(), Date.now());
  }
  setInterval(presence, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !data || who === null) return;
    if (Date.now() - Number(load(stampKey(), 0)) > 0.5 * HOUR) summary();
    save(stampKey(), Date.now());
  });
  const waitingRooms = () =>
    [...new Set(data.messages.map((m) => m.channel))]
      .map((id) => ({ x: place(id), n: unread(id), at: KumoMessages.count(id) }))
      .filter((r) => r.x && (r.n || r.at))
      .sort((a, b) => b.at - a.at || b.n - a.n);
  function summary() {
    const list = waitingRooms(),
      n = list.reduce((s, r) => s + r.n, 0),
      at = list.reduce((s, r) => s + r.at, 0);
    if (n < 3 && !at) return;
    document.querySelector('.kp-back')?.remove();
    const card = document.createElement('div');
    card.className = 'kc-bell kp-back';
    card.setAttribute('role', 'status');
    card.innerHTML = `<button type="button" data-kp-summary>${icon('Inbox', 20)}<span><strong>${esc(t('Pendant ton absence'))}</strong><small class="cut">${esc(fill(n > 1 ? '{n} messages' : '{n} message', { n }) + (at ? ' · ' + fill(at > 1 ? '{n} mentions' : '{n} mention', { n: at }) : ''))}</small></span></button><button type="button" class="icon" data-kc-shut aria-label="${esc(t('Fermer'))}">${icon('X', 16)}</button>`;
    document.body.append(card);
    setTimeout(() => card.remove(), 15000);
  }
  function recap() {
    document.querySelector('.kp-back')?.remove();
    const list = waitingRooms();
    modal(
      t('Pendant ton absence'),
      list.length
        ? `<div class="kv-go kp-recap">${list
            .map((r) => {
              const last = (indexView().byChannel.get(r.x.c) || []).at(-1);
              return `<button type="button" data-kp-go="${r.x.c}"><span>${r.x.art}</span><span class="kp-two"><strong class="cut">${esc(r.x.name)}</strong><small class="cut">${last ? esc(person(last.author).name + ' : ' + (KumoMessages.plain(last.text) || KumoMedias.label(last) || T('Image'))) : esc(r.x.where)}</small></span>${r.at ? `<b>@${r.at}</b>` : ''}${r.n ? `<em>${r.n > 99 ? '99+' : r.n}</em>` : ''}</button>`;
            })
            .join('')}</div><div class="form-actions"><button type="button" class="secondary" data-kp="read-all">${icon('CheckCheck', 17)}${esc(t('Tout marquer comme lu'))}</button></div>`
        : `<p class="hint">${esc(t('Tout est lu.'))}</p>`,
      'kv-jump',
    );
  }

  // ---- Petites commandes, avec une aide dès la touche /
  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
  const commands = [
    [['de', 'dé', 'dice', 'roll'], '/de 6', 'Lancer un dé', (arg) => {
      const n = Math.max(2, Math.min(1000, parseInt(arg, 10) || 6));
      return `🎲 **${1 + Math.floor(Math.random() * n)}** / ${n}`;
    }],
    [['pile', 'coin', 'flip'], '/pile', 'Pile ou face', () => '🪙 **' + t(pickOne(['Pile', 'Face'])) + '**'],
    [['choix', 'choose', 'pick'], '/choix pizza, sushi', 'Choisir au hasard', (arg) => {
      const list = arg.split(/[,|]/).map((x) => x.trim()).filter(Boolean);
      return list.length > 1 ? `🎯 **${pickOne(list)}** (${list.join(', ')})` : null;
    }],
    [['boule', '8ball'], '/boule On joue ?', 'Demander à la boule magique', (arg) => (arg ? '🔮 ' + arg + '\n**' + t(pickOne(['Oui, sans hésiter.', 'Les étoiles disent oui.', 'Peut-être, redemande plus tard.', 'Pas aujourd’hui.', 'Franchement, non.', 'Kumo y croit très fort.'])) + '**' : null)],
    [['bof', 'shrug'], '/bof', 'Hausser les épaules', (arg) => (arg ? arg + ' ' : '') + '¯\\\\\\_(ツ)\\_/¯'],
    [['vocal', 'voice'], '/vocal', 'Enregistrer un message vocal', () => {
      draft.value = '';
      draft.dispatchEvent(new Event('input', { bubbles: true }));
      KumoVocal.record();
      return '';
    }],
  ];
  const known = (names) => (KumoI18n.code === 'fr' ? names[0] : names.at(-1));
  function command(text) {
    const m = /^\/([\p{L}\d]+)(?:\s+([\s\S]*))?$/u.exec(text);
    const hit = m && commands.find(([names]) => names.includes(m[1].toLowerCase()));
    if (!hit) return text;
    const out = hit[3]((m[2] || '').trim());
    if (out === null) {
      notify(fill('Exemple : {n}', { n: t(hit[1]) }));
      return null;
    }
    return out === '' ? null : out.slice(0, 2000);
  }
  const help = document.createElement('div');
  help.id = 'kp-help';
  help.hidden = true;
  help.setAttribute('role', 'listbox');
  $('#composer').append(help);
  let picked = 0,
    shownList = [];
  function assist() {
    const m = /^\/([\p{L}\d]*)$/u.exec(draft.value);
    shownList = m && !editId ? commands.filter(([names]) => names.some((x) => x.startsWith(m[1].toLowerCase()))) : [];
    help.hidden = !shownList.length;
    if (help.hidden) return;
    picked = Math.min(picked, shownList.length - 1);
    help.setAttribute('aria-label', t('Commandes'));
    help.innerHTML = shownList.map(([names, , text], i) => `<button type="button" role="option" aria-selected="${i === picked}" data-kp-command="${known(names)}"><b>/${known(names)}</b><span class="cut">${esc(t(text))}</span></button>`).join('');
  }
  function complete(name) {
    draft.value = '/' + name + ' ';
    draft.dispatchEvent(new Event('input', { bubbles: true }));
    draft.focus();
  }
  draft.addEventListener('input', () => {
    picked = 0;
    assist();
  });
  draft.addEventListener('blur', () => setTimeout(() => (help.hidden = true), 150));
  draft.addEventListener(
    'keydown',
    (e) => {
      if (help.hidden || e.isComposing) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const exact = shownList[picked][0].includes(draft.value.slice(1).toLowerCase());
      if (step) picked = (picked + step + shownList.length) % shownList.length;
      else if (e.key === 'Tab' || (e.key === 'Enter' && !exact)) complete(known(shownList[picked][0]));
      else if (e.key === 'Escape') help.hidden = true;
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (step) assist();
    },
    true,
  );
  help.addEventListener('pointerdown', (e) => e.preventDefault());

  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const hit = (name) => e.target.closest(`[data-kp-${name}]`);
    const jumpHit = hit('go');
    if (jumpHit) {
      const x = place(jumpHit.dataset.kpGo);
      if (dialog.open) dialog.close();
      return x && go(x.s, x.c);
    }
    if (hit('result')) return visit(hit('result').dataset.kpResult);
    if (hit('summary')) return recap();
    if (hit('command')) return complete(hit('command').dataset.kpCommand);
    const act = e.target.closest('[data-kp]');
    if (act) {
      closePop();
      const { kp, until } = act.dataset;
      if (kp === 'star') star(cid);
      if (kp === 'focus') focus();
      if (kp === 'mute') mute(cid, until === '1' ? true : Number(until));
      if (kp === 'forward') forward(findMsg(act.dataset.id));
      if (kp === 'read-all') {
        for (const r of waitingRooms()) markRead(r.x.c);
        dialog.close();
        render();
      }
      return;
    }
    // Toucher le titre d'une discussion ouvre son menu, surtout utile au téléphone.
    const title = e.target.closest('#top .topic h1');
    if (title && data && !home()) {
      e.stopPropagation();
      menu(title);
    }
  });
  const option = (m) => (m.local || m.poll || m.locked ? '' : `<button type="button" class="option" data-kp="forward" data-id="${m.id}">${icon('SendHorizontal', 18)}${esc(t('Transférer…'))}</button>`);
  return { menu, sidebar, search, results, forward, focus, command, option, summary, recap, place, starred };
})();
