'use strict';
// Fils de discussion d'un salon : panneau à droite, plein écran sur téléphone.
const KumoThreads = (() => {
  const t = (s) => KumoI18n.t(s);
  const { fill, stamp, plain } = KumoMessages;
  const glyph = (size = 17) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4v9a4 4 0 0 0 4 4h2"/><path d="M12 5h7"/><path d="M12 10h5"/><circle cx="16.5" cy="17" r="3.5"/></svg>`;
  const panel = document.createElement('aside');
  panel.id = 'thread';
  panel.hidden = true;
  panel.innerHTML = `<header><span class="th-glyph">${glyph(20)}</span><div class="th-title"><h2 class="cut"></h2><small class="cut"></small></div>
      <button type="button" class="icon" data-act="th-menu">${icon('MoreHorizontal', 20)}</button>
      <button type="button" class="icon" data-act="th-close">${icon('X', 20)}</button></header>
    <div id="th-scroll" class="scroll" tabindex="0" role="log"><div id="th-root"></div><div class="th-rule"><span></span></div><div id="th-list"></div></div>
    <form id="th-form" autocomplete="off"><label id="th-name" hidden><span></span><input type="text" maxlength="60"></label>
      <div class="th-context" hidden><span class="cut"></span><button type="button" class="icon" data-act="th-cancel">${icon('X', 16)}</button></div>
      <div class="th-row"><textarea rows="1" maxlength="2000" enterkeyhint="send"></textarea><button type="submit" class="send th-send">${icon('Send', 18)}</button></div>
      <div class="th-typing" aria-live="polite"></div></form>`;
  $('.workspace').append(panel);
  const el = (s) => panel.querySelector(s);
  const form = el('#th-form'),
    field = el('textarea'),
    title = el('#th-name input'),
    list = el('#th-scroll');
  let current = null, // identifiant du fil, donc du message d'origine
    reply = null,
    editing = null,
    busy = false,
    sentAt = 0,
    returnTo = null;
  const texts = {};
  const info = (id = current) => (data?.threads || []).find((x) => x.id === id);
  const replies = (id) => indexView().byThread.get(id) || [];
  const pending = (id) => outbox.filter((m) => m.thread === id);
  const inRoom = () => !!sid && !KumoGroups.isGroup() && !!channel();
  const shows = (id) => current === id && !panel.hidden;
  const seenKey = (id) => profileKey('th-' + id);
  const news = (id) => {
    if (shows(id)) return 0;
    const last = seenAt('th-' + id, data.threads?.find((x) => x.id === id)?.channel);
    return replies(id).filter((m) => m.author !== who && !(m.time <= last)).length;
  };
  const tally = (n) => fill(n > 1 ? '{n} réponses' : '{n} réponse', { n });
  const roomThreads = () => (inRoom() ? (data.threads || []).filter((x) => x.channel === cid) : []);

  // Éléments ajoutés aux messages et à l'en-tête.
  function chip(m) {
    if (m.local || m.thread) return '';
    const x = info(m.id);
    if (!x) return '';
    const items = replies(x.id),
      last = items.at(-1),
      fresh = news(x.id);
    return `<button class="th-chip ${fresh ? 'fresh' : ''}" data-act="th-open" data-id="${m.id}">${glyph(17)}<strong class="cut">${esc(x.name)}</strong><span>${esc(tally(items.length))}</span>${last ? '<time>' + esc(stamp(last.time)) + '</time>' : ''}${fresh ? '<i role="img" aria-label="' + esc(t('Nouvelles réponses')) + '"></i>' : ''}</button>`;
  }
  const label = (m) => t(info(m.id) ? 'Ouvrir le fil' : 'Créer un fil');
  const possible = (m) => inRoom() && !m.local && !m.thread && (info(m.id) || KumoSpaces.allowed('write'));
  function action(m) {
    return possible(m)
      ? `<button type="button" class="icon" data-act="th-open" data-id="${m.id}" title="${esc(label(m))}" aria-label="${esc(label(m))}">${glyph(17)}</button>`
      : '';
  }
  const option = (m) =>
    possible(m)
      ? `<button class="option" data-act="th-open" data-id="${m.id}">${glyph(18)}${esc(label(m))}</button>`
      : '';
  function listButton() {
    if (!inRoom()) return '';
    const fresh = roomThreads().some((x) => news(x.id));
    return `<button type="button" class="icon th-all ${fresh ? 'fresh' : ''}" data-act="th-all" title="${esc(t('Fils'))}" aria-label="${esc(t('Fils'))}">${glyph(20)}</button>`;
  }
  function all(target) {
    const last = (x) => replies(x.id).at(-1)?.time || x.at;
    const items = roomThreads().sort((a, b) => last(b) - last(a));
    popup(
      target,
      `<h3>${esc(t('Fils'))}</h3>` +
        (items.length
          ? items
              .map(
                (x) => `<button class="result th-item" data-act="th-open" data-id="${x.id}">
          <span class="byline"><strong class="cut">${esc(x.name)}</strong>${news(x.id) ? '<i role="img" aria-label="' + esc(t('Nouvelles réponses')) + '"></i>' : ''}</span>
          <small>${esc(tally(replies(x.id).length))} · ${esc(stamp(last(x)))}</small></button>`,
              )
              .join('')
          : `<p class="hint">${esc(t('Aucun fil ici. Ouvre les options d’un message pour en créer un.'))}</p>`),
      'pins th-pop',
      true,
    );
  }

  function size() {
    field.style.height = 'auto';
    field.style.height = Math.min(136, field.scrollHeight) + 'px';
  }
  function context() {
    const m = findMsg(editing || reply);
    el('.th-context').hidden = !m;
    if (m)
      el('.th-context span').textContent = editing
        ? t('Modification du message')
        : fill('Réponse à {nom}', { nom: person(m.author).name }) + ' · ' + (plain(m.text) || m.image?.name || '');
    size();
  }
  function open(id, focus = null) {
    const root = findMsg(id);
    if (!root || root.thread) return notify(t('Ce fil a été supprimé.'));
    if (root.channel !== cid) go(sid, root.channel);
    if (current !== id) {
      if (current && !editing) texts[current] = field.value;
      current = id;
      reply = editing = null;
      field.value = texts[id] || '';
      title.value = plain(root.text).slice(0, 40).trim() || fill('Fil de {nom}', { nom: person(root.author).name });
    }
    if (panel.hidden) returnTo = document.activeElement;
    panel.hidden = false;
    app.classList.add('thread-open');
    if (narrow.matches) app.classList.remove('right-open', 'left-open');
    draw(true);
    context();
    drawMessages(atEnd());
    drawHeader();
    drawSidebar();
    if (focus) setTimeout(() => jumpTo(focus));
    else if (!mobile.matches && !form.hidden) field.focus();
  }
  function close(keepFocus = false) {
    if (panel.hidden) return;
    if (current && !editing) texts[current] = field.value;
    stopTyping();
    panel.hidden = true;
    current = reply = editing = null;
    app.classList.remove('thread-open');
    if (!data) return;
    if (!home()) drawMessages(atEnd());
    drawHeader();
    if (!keepFocus && returnTo?.isConnected) returnTo.focus();
  }
  // Appelé après chaque dessin du salon : le panneau suit les suppressions et les nouveautés.
  function draw(end = false) {
    if (panel.hidden || !current) return;
    const root = findMsg(current);
    const x = info();
    if (!root || root.channel !== cid || home() || (panel.dataset.made === current && !x)) {
      const gone = root?.channel === cid || (!root && !home());
      panel.dataset.made = '';
      close(true);
      if (gone) notify(t('Ce fil a été supprimé.'));
      return;
    }
    panel.dataset.made = x ? current : '';
    const stick = end || list.scrollHeight - list.clientHeight - list.scrollTop < 65;
    el('h2').textContent = x?.name || t('Nouveau fil');
    el('.th-title small').textContent = nameOf(channel());
    panel.setAttribute('aria-label', t('Fil de discussion'));
    el('[data-act=th-menu]').hidden = !x || !(x.by === who || me().admin || manages());
    for (const [s, text] of [
      ['[data-act=th-menu]', 'Options du fil'],
      ['[data-act=th-close]', 'Fermer le fil'],
      ['[data-act=th-cancel]', 'Annuler'],
      ['.th-send', 'Envoyer'],
    ]) {
      el(s).title = t(text);
      el(s).setAttribute('aria-label', t(text));
    }
    el('#th-name').hidden = !!x;
    el('#th-name span').textContent = t('Nom du fil');
    field.placeholder = t(x ? 'Répondre dans le fil' : 'Écrire le premier message du fil');
    field.setAttribute('aria-label', field.placeholder);
    form.hidden = !KumoSpaces.allowed('write');
    // Le message d'origine existe déjà dans le salon : un identifiant distinct évite un doublon.
    patch(el('#th-root'), [[root.id, drawMessage(root).replace('id="msg-', 'id="origin-')]]);
    const items = replies(current);
    el('.th-rule span').textContent = tally(items.length);
    patch(
      el('#th-list'),
      [...items, ...pending(current)].map((m) => [m.id, drawMessage(m)]),
    );
    if (stick) list.scrollTop = list.scrollHeight;
    if (x && items.length && !(seen[seenKey(current)] >= items.at(-1).time)) {
      seen[seenKey(current)] = Date.now();
      temp.set('seen', seen);
    }
    if ((reply || editing) && !findMsg(reply || editing)) {
      if (editing) field.value = '';
      reply = editing = null;
      context();
    }
  }
  const manages = () => KumoSpacesModel.can(server(), who, 'moderate', channel());

  function stopTyping() {
    if (!sentAt) return;
    sentAt = 0;
    KumoStore.signal({ type: 'typing', who, cid, thread: current, active: false });
  }
  field.addEventListener('input', () => {
    size();
    if (!field.value.trim()) return stopTyping();
    if (data.settings.typing === false || !info() || Date.now() - sentAt < 1500) return;
    sentAt = Date.now();
    KumoStore.signal({ type: 'typing', who, cid, thread: current, active: true });
  });
  field.addEventListener('keydown', (e) => {
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.isComposing &&
      (data.settings.enterSend || e.ctrlKey || e.metaKey)
    ) {
      e.preventDefault();
      form.requestSubmit();
    }
    if (e.key === 'ArrowUp' && !field.value && !reply && !editing) {
      const last = replies(current).findLast((m) => m.author === who);
      if (last) {
        e.preventDefault();
        edit(last);
      }
    }
  });
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !pop.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    if (reply || editing) cancel();
    else close();
  });
  function edit(m) {
    if (!editing) texts[current] = field.value;
    reply = null;
    editing = m.id;
    field.value = m.text;
    context();
    field.focus();
  }
  function cancel() {
    if (editing) field.value = texts[current] || '';
    reply = editing = null;
    context();
    field.focus();
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = field.value.trim(),
      id = current;
    if (!text || busy) return;
    if (editing) {
      busy = true;
      const ok = await commit({ type: 'edit', id: editing, text });
      busy = false;
      if (ok && current === id) {
        cancel();
        drawMessages(atEnd());
      }
      return;
    }
    if (!info()) {
      busy = true;
      const ok = await commit({ type: 'thread-create', id, name: title.value.trim() || t('Nouveau fil') });
      busy = false;
      // Une autre personne a pu créer ce fil au même instant : le message y va quand même.
      if ((!ok && !info(id)) || current !== id) return;
    }
    outbox.push({
      id: 'local-' + KumoStore.uuid(),
      local: true,
      op: { type: 'post', text, channel: cid, thread: id, reply },
      author: who,
      channel: cid,
      thread: id,
      text,
      reply,
      time: Date.now(),
      reactions: {},
    });
    delete texts[id];
    field.value = '';
    reply = null;
    stopTyping();
    context();
    draw(true);
    drawMessages(atEnd());
    field.focus();
    deliver();
  });

  function rename() {
    const x = info();
    if (!x) return;
    modal(
      t('Renommer le fil'),
      `<form id="th-rename" autocomplete="off"><label class="field">${esc(t('Nom du fil'))}<input type="text" name="name" maxlength="60" required value="${esc(x.name)}"></label>
      <p id="form-error" role="alert"></p><div class="form-actions"><button type="button" class="secondary" data-act="close">${esc(t('Annuler'))}</button><button class="primary" type="submit">${esc(t('Enregistrer'))}</button></div></form>`,
    );
    $('#th-rename').onsubmit = async (e) => {
      e.preventDefault();
      if (!(await commit({ type: 'thread-edit', id: x.id, name: e.target.name.value }))) return;
      dialog.close();
      drawMessages(atEnd());
    };
  }
  function remove() {
    const x = info();
    if (!x) return;
    modal(
      t('Supprimer ce fil ?'),
      `<p class="hint">${esc(t('Toutes ses réponses seront supprimées pour tout le monde. Le message d’origine reste.'))}</p><p id="form-error" role="alert"></p>
      <div class="form-actions"><button type="button" class="secondary" data-act="close">${esc(t('Annuler'))}</button><button type="button" class="primary" id="th-remove">${esc(t('Supprimer'))}</button></div>`,
    );
    $('#th-remove').onclick = async (e) => {
      e.target.disabled = true;
      panel.dataset.made = '';
      if (!(await commit({ type: 'thread-delete', id: x.id }))) return (e.target.disabled = false);
      dialog.close();
      close();
    };
  }
  function act(target) {
    const { act: name, id } = target.dataset;
    const m = findMsg(id);
    switch (name) {
      case 'th-open':
        return open(id);
      case 'th-close':
        return close();
      case 'th-all':
        return all(target);
      case 'th-cancel':
        return cancel();
      case 'th-menu':
        return popup(
          target,
          `<button class="option" data-act="th-rename">${icon('Pencil', 18)}${esc(t('Renommer'))}</button>
           <button class="option danger" data-act="th-delete">${icon('Trash2', 18)}${esc(t('Supprimer'))}</button>`,
          '',
          true,
        );
      case 'th-rename':
        return rename();
      case 'th-delete':
        return remove();
      case 'reply':
        if (editing) cancel();
        reply = id;
        context();
        return field.focus();
      case 'edit':
        return edit(m);
      case 'result':
        dialog.close();
        return open(m.thread, id);
    }
  }
  function typing(list, line) {
    line(
      el('.th-typing'),
      list.filter((x) => x.cid === cid && x.thread && x.thread === current),
    );
  }
  KumoMentions.attach(field, form);
  return { chip, action, option, listButton, open, close, draw, act, typing, shows, info };
})();
