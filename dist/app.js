'use strict';
const $ = (selector) => document.querySelector(selector);
const { dm, groups, status: statuses } = KumoModel;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icon = (name, size = 20) =>
  '<svg data-i="' +
  name +
  '" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  glyphs[name] +
  '</svg>';
function button(action, glyph, title, id = '', cls = '', size = 20) {
  title = T(title);
  return `<button type="button" class="icon ${cls}" title="${esc(title)}" aria-label="${esc(title)}" data-act="${action}" data-id="${id}">${icon(glyph, size)}</button>`;
}
// Lecture et sourdine survivent à la fermeture. Le reste ne vaut que pour cet onglet.
const lasting = (k) => (k === 'seen' || k === 'muted' ? localStorage : sessionStorage);
const temp = {
  read(k, initial) {
    try {
      return JSON.parse(lasting(k).getItem('kumo.' + k)) ?? initial;
    } catch {
      return initial;
    }
  },
  set(k, v) {
    try {
      // Deux onglets ouverts : garder la lecture la plus récente de chaque discussion.
      if (k === 'seen')
        for (const [id, t] of Object.entries(temp.read(k, {}))) if (!(v[id] >= t)) v[id] = t;
      lasting(k).setItem('kumo.' + k, JSON.stringify(v));
    } catch {}
  },
};
let data,
  who = null,
  sid = '',
  cid = 'friends',
  friendTab = 'all';
let replyId,
  editId,
  attachment,
  sending = false,
  toastTimer,
  query = '',
  panel = '',
  selectingImage = 0;
let showMembers = temp.read('members', true);
const folded = new Set(),
  drafts = temp.read('drafts', {}),
  typists = new Map();
const seen = temp.read('seen', {}),
  muted = temp.read('muted', {}),
  recent = temp.read('recent', {});
const mobile = matchMedia('(max-width: 760px)'),
  narrow = matchMedia('(max-width: 1079px)');
const app = $('#app'),
  draft = $('#draft'),
  timeline = $('#timeline'),
  pop = $('#popover'),
  dialog = $('#modal');
const server = () => data.servers.find((s) => s.id === sid);
const channels = () => server()?.channels || [];
const channel = () => channels().find((c) => c.id === cid);
// Les répertoires ne sont recalculés qu'au changement d'instantané.
let lookup;
function indexView() {
  if (lookup?.data === data && lookup.list === data.messages) return lookup;
  const byChannel = new Map(),
    byId = new Map(),
    members = new Map(),
    links = new Map(),
    byThread = new Map(),
    direct = new Map(),
    spaceOf = new Map(),
    written = new Map();
  for (const s of data.servers) for (const c of s.channels) spaceOf.set(c.id, s.id);
  for (const p of data.people) {
    KumoPrestige.apply(p);
    members.set(p.id, p);
    direct.set(dm(who, p.id), p);
  }
  for (const r of data.relationships) links.set(r.to === who ? r.from : r.to, r);
  for (const m of data.messages) {
    byId.set(m.id, m);
    if (m.author === who) written.set(m.thread ? 'th-' + m.thread : m.channel, m.time);
    if (m.thread) {
      if (!byThread.has(m.thread)) byThread.set(m.thread, []);
      byThread.get(m.thread).push(m);
      continue;
    }
    if (!byChannel.has(m.channel)) byChannel.set(m.channel, []);
    byChannel.get(m.channel).push(m);
  }
  return (lookup = { data, list: data.messages, byChannel, byThread, byId, members, links, direct, spaceOf, written });
}
const person = (id) => indexView().members.get(id);
const me = () => person(who);
const dmUser = () => indexView().direct.get(cid);
const relation = (p) => indexView().links.get(p);
const allDms = () => data.people.filter((p) => p.id !== who && relation(p.id)?.accepted);
const incoming = () => data.relationships.filter((r) => !r.accepted && r.to === who);
const home = () => cid === 'friends';
const msgs = () => indexView().byChannel.get(cid) || [];
const findMsg = (id) => indexView().byId.get(id);
const nameOf = (c) => (c?.group === 2 || (c && c.icon !== 'Hash') ? c.name : '#' + (c?.name || ''));
const profileKey = (key) => who + '|' + key;
const atEnd = () => timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop < 65;
const toEnd = () => {
  timeline.scrollTop = timeline.scrollHeight;
  $('#jump').innerHTML = '';
};
// Ne réécrit le bouton que s'il change : le défilement reste léger.
function drawJump() {
  const html = KumoVivant.jumpButton(timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop > 240);
  if ($('#jump').kumoHtml !== html || !html) $('#jump').innerHTML = html;
  $('#jump').kumoHtml = html;
}
const clock = (t) => KumoMessages.clock(t);
const dateLabel = (t) => {
  return KumoMessages.day(t);
};
function notify(text, ms = 3500) {
  clearTimeout(toastTimer);
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}
function face(p, size = 38, presence = false) {
  return `<span class="avatar${p.halo ? ' ha-' + p.halo : ''}" data-face="${p.id}" style="--d:${size}px;--ink:${p.color}">${p.photo ? '<span class="pf-photo" style="background-image:var(--photo-' + p.id + ')"></span>' : '<b>' + esc([...p.name][0].toUpperCase()) + '</b>'}${presence ? `<span class="dot ${p.status}" title="${esc(T(statuses[p.status]))}"></span>${KumoProfile.mini(p)}` : ''}</span>`;
}
function username(p, crown = false) {
  return `<span class="username${p.nameStyle ? ' nm-' + p.nameStyle : ''}" style="--color:${p.color}${p.nameStyle ? ';--nm2:' + (p.accent || p.color) : ''}">${esc(p.name)}${KumoSettings.hearts(p)}</span>${crown && server()?.owner === p.id ? '<span class="crown" title="' + esc(T('Propriétaire')) + '">' + icon('Crown', 15) + '</span>' : ''}${crown ? KumoSpaces.badge(p.id) + KumoProgress.mark(p) : ''}`;
}
function unread(id) {
  if (id === cid || muted[profileKey(id)]) return 0;
  const last = seenAt(id);
  return (indexView().byChannel.get(id) || []).filter((m) => m.author !== who && (!last || m.time > last))
    .length;
}
// Date à partir de laquelle un message compte comme nouveau. Écrire dans une discussion prouve
// qu'on l'a lue, même depuis un autre appareil. Une discussion jamais ouverte compte depuis son arrivée ici.
function seenAt(id, room = id) {
  const key = profileKey(id),
    space = indexView().spaceOf.get(room);
  const read = seen[key] ?? seen[profileKey('@' + (space ?? ''))] ?? 0;
  if (seen[profileKey('!' + id)] > read) return read; // Remise en non lu volontaire.
  return Math.max(read, indexView().written.get(id) || 0);
}
function markRead(id) {
  // L'horloge de cet appareil peut retarder sur celle du serveur.
  seen[profileKey(id)] = Math.max(Date.now(), indexView().byChannel.get(id)?.at(-1)?.time || 0);
  seen[profileKey('@vu')] = Date.now();
  temp.set('seen', seen);
}
let enteredAt = 0;
// L'historique d'avant l'arrivée dans un serveur, ou d'avant ce premier lancement, n'est pas une nouveauté.
function settleSeen(start) {
  const since = start ? seen[profileKey('@vu')] || Date.now() : Date.now() - 5000;
  for (const id of ['', ...data.servers.map((s) => s.id)]) seen[profileKey('@' + id)] ??= since;
  temp.set('seen', seen);
}
function rail() {
  const unseen = KumoGroups.unseen() || incoming().length || allDms().some((p) => unread(dm(who, p.id)));
  const offset = KumoLayout.offset();
  $('#servers').innerHTML = `
    <button class="tile home ${(!sid || KumoGroups.isGroup()) && !KumoActivity.active ? 'selected' : ''} ${unseen ? 'unseen' : ''}" data-act="inbox" title="Kumo · Amis et messages privés" aria-label="Messages privés"><img alt="" src="assets/kumo.svg">${KumoMessages.badge()}</button>
    <button class="tile ka-tile ${KumoActivity.active ? 'selected' : ''}" data-act="activity" title="Activité" aria-label="Activité" aria-pressed="${KumoActivity.active}">${icon('AudioLines', 22)}</button>
    <div class="rule"></div>
    <div class="tile-list scroll">
    ${data.servers
      .filter((s) => !KumoGroups.isGroup(s) && s.members.includes(who))
      .map(
        (s) => `
      <button class="tile ${s.id === sid ? 'selected' : ''} ${s.channels.some((c) => unread(c.id)) ? 'unseen' : ''}" data-act="server" data-id="${s.id}" title="${esc(s.name)}" aria-label="${esc(s.name)}" aria-pressed="${s.id === sid}">
      ${KumoGroups.symbol(s)}${KumoMessages.badge(...s.channels.map((c) => c.id))}</button>`,
      )
      .join('')}
      <button class="tile create" data-act="add-server" title="Créer un serveur" aria-label="Créer un serveur">${icon('Plus', 26)}</button>
    </div>
    <button class="tile browse" data-act="browse" title="Explorer les serveurs" aria-label="Explorer les serveurs">${icon('Compass', 24)}</button>
    <button class="tile updates ${KumoRelease.ready() ? 'ready' : ''}" title="Mises à jour" aria-label="Mises à jour" data-act="update">${icon(KumoRelease.ready() ? 'Download' : 'RefreshCw', 20)}</button>`;
  KumoLayout.rail(offset);
}
function userRow(p, kind = 'member') {
  const direct = kind === 'dm',
    active = direct && p.id === dmUser()?.id;
  const n = direct ? unread(dm(who, p.id)) : 0;
  const activity = p.status !== 'offline' && KumoActivity.label(p);
  return `<button data-act="${kind}" data-id="${p.id}" class="user-row ${active ? 'active' : ''} ${p.status === 'offline' ? 'faded' : ''}" title="${esc(p.name)} · ${esc(T(statuses[p.status]))}">
    ${face(p, 36, true)}
    <span class="user-text"><span class="user-line">${username(p, !direct)}${KumoNotif.slot(p.id)}</span>
    <span class="activity">${direct ? '' : KumoProgress.mark(p)}<span ${KumoActivity.attrs(p)}>${esc(activity || T(statuses[p.status]))}</span></span></span>
    ${n ? `<span class="count">${n}</span>` : ''}
    </button>`;
}
function drawSidebar() {
  rail();
  const s = server();
  if (!s || KumoGroups.isGroup(s)) {
    KumoFriends.sidebar();
  } else {
    $('#server').innerHTML =
      `<button class="banner sp-cover sp-${s.design || 'halo'}" ${s.design ? 'data-design' : ''} title="${esc(s.description || s.name)}" data-act="server-menu" aria-label="${esc(TR('Menu de {nom}', { nom: s.name }))}"><span>${esc(s.name)}${s.description ? '<small class="cut">' + esc(s.description) + '</small>' : ''}</span>${icon('ChevronDown', 20)}</button>`;
    KumoSpaces.sidebar(s);
  }
  KumoDecor.sidebar(s);
  KumoPratique.sidebar();
  const inCall = !!Voice.room;
  const vc = data.servers.flatMap((s) => s.channels).find((c) => c.id === Voice.room);
  $('#call').innerHTML = inCall
    ? `<div><button data-kumo-room><strong>${icon('AudioLines', 17)} En vocal</strong><small>${esc(TR('{salon} · {n} en direct', { salon: vc?.name, n: 1 + Array.from(Voice.peers.values()).filter((v) => v.pc.connectionState === 'connected').length }))}</small></button></div>
    ${Voice.tools()}${button('leave', 'PhoneOff', 'Quitter le vocal', '', 'danger')}`
    : Voice.joining
      ? '<small>Connexion au micro…</small>'
      : '';
  $('#account').innerHTML =
    `<button class="my-profile" data-act="member" data-id="${who}" title="Mon profil">${face(me(), 38, true)}
    <span class="user-text"><strong class="cut">${esc(me().name)}</strong><small class="cut" ${KumoActivity.attrs(me())}>${esc(KumoActivity.label(me()) || T(statuses[me().status]))}</small></span></button>
    ${button('mic', Voice.muted || Voice.deaf ? 'MicOff' : 'Mic', Voice.muted ? 'Activer le micro' : 'Couper le micro', '', Voice.muted || Voice.deaf ? 'danger' : '', 19)}
    ${button('sound', Voice.deaf ? 'HeadphoneOff' : 'Headphones', Voice.deaf ? 'Activer le son' : 'Couper le son', '', Voice.deaf ? 'danger' : '', 19)}
    ${button('profile', 'Settings', 'Paramètres', '', '', 19)}`;
  KumoRoom.sync();
}
function membersOn() {
  return !!sid && (narrow.matches ? app.classList.contains('right-open') : showMembers);
}
function drawHeader() {
  $('#friends').hidden = !home();
  $('#chat').hidden = home();
  if (home()) {
    $('#members').hidden = true;
    app.classList.remove('members-on');
    if (KumoActivity.active) return KumoActivity.draw();
    $('#top').innerHTML = KumoFriends.header() + KumoLayout.admin();
    document.title = T('Amis · Kumo');
    drawFriends();
    return;
  }
  const c = channel(),
    other = dmUser();
  const quiet = muted[profileKey(cid)];
  app.classList.toggle('members-on', membersOn());
  $('#top').innerHTML = `
    ${button('left', 'Menu', 'Afficher les salons', '', 'open-nav', 23)}
    <div class="topic">
    ${c ? (KumoGroups.isGroup() ? '<span class="kg-symbol">' + KumoGroups.symbol(server()) + '</span>' : KumoDecor.room(server(), c, 24)) : '<button type="button" class="peer-link" data-act="member" title="' + esc(T('Voir le profil')) + '" data-id="' + other.id + '">' + face(other, 29, true) + '</button>'}
    <h1 class="cut">${esc(c?.name || other?.name)}</h1>
    ${c?.topic ? `<span class="subtitle cut">${esc(c.topic)}</span>` : ''}</div>
    <div class="tools">
      ${other ? button('dm-call','Phone', Voice.room === cid ? 'Voir l’appel' : 'Appeler',other.id,'dm-call') + privacyButton() : ''}
      ${sid && data.serverConsole?.[sid] ? button('server-console', 'Shield', 'Console du serveur') : ''}
      ${KumoGroups.isGroup() ? button('kg-settings', 'Settings', 'Paramètres du groupe') : ''}
      ${button('quiet', quiet ? 'BellOff' : 'Bell', 'Notifications et favoris', '', 'bell ' + (quiet ? 'on' : ''))}
      ${button('pinned', 'Pin', 'Messages épinglés', '', 'pin ' + (panel === 'pinned' ? 'on' : ''))}
      ${KumoThreads.listButton()}
      ${KumoConfort.badge()}
      ${c ? button('members', 'UsersRound', KumoGroups.isGroup() ? 'Membres du groupe' : 'Membres du serveur', '', 'people ' + (membersOn() ? 'on' : ''), 21) : ''}
      <button class="search" data-act="search" aria-label="Rechercher" title="Rechercher (Ctrl + K)"><span>Rechercher</span>${icon('Search', 17)}</button>
    </div>${KumoLayout.admin()}`;
  privacyBar(other);
  draft.placeholder = KumoGroups.isGroup()
    ? TR('Écrire dans {nom}', { nom: c.name })
    : c
      ? TR('Envoyer un message dans #{nom}', { nom: c.name })
      : TR('Envoyer un message à @{nom}', { nom: other?.name });
  document.title =
    (KumoGroups.isGroup() ? c.name : c ? nameOf(c) + ' · ' + server().name : '@' + other?.name) + ' · Kumo';
  drawMembers();
}
function drawMembers() {
  const list = $('#members');
  list.hidden = !membersOn();
  if (list.hidden) return;
  const team = server().members.map(person);
  list.innerHTML =
    [true, false]
      .map((online) => {
        const people = team.filter((p) => (p.status !== 'offline') === online);
        return !people.length
          ? ''
          : `<section><div class="category">${online ? 'En ligne' : 'Hors ligne'} <span>— ${people.length}</span></div>${people.map((p) => userRow(p)).join('')}</section>`;
      })
      .join('') +
    ((KumoGroups.isGroup() ? server().owner === who : KumoSpacesModel.can(server(), who, 'invite'))
      ? '<button class="add-first" data-act="add-member">' +
        icon('UserRoundPlus', 18) +
        'Ajouter un membre</button>'
      : '');
}
const richText = (text, m) => KumoMessages.rich(text, m);
// Messages affichés dès l'envoi, en attente de la confirmation du serveur.
const outbox = [];
let delivering = null;
const waiting = () => outbox.filter((m) => m.channel === cid && !m.thread);
function drawMessage(m) {
  const author = person(m.author),
    ref = findMsg(m.reply),
    own = who === m.author;
  const reactions = data.settings.showReactions ? Object.entries(m.reactions) : [];
  return `<article id="msg-${m.id}" class="msg ${own ? 'own' : ''} ${KumoMessages.mine(m) ? 'mentioned' : ''} ${m.local ? (m.error ? 'failed' : 'sending') : ''} ${KumoMedias.jumbo(m)}" data-mid="${m.id}">${KumoMedias.enter(m)}
    ${m.reply ? `<button class="reference" data-act="goto" data-id="${m.reply}">${ref ? face(person(ref.author), 17) + username(person(ref.author)) + '<span class="cut">' + esc(KumoMessages.plain(ref.text) || ref.image?.name || KumoMedias.label(ref)) + '</span>' : KumoI18n.t('Message supprimé')}</button>` : ''}
    <button class="profile-img" data-act="member" data-id="${author.id}" aria-label="${esc(TR('Profil de {nom}', { nom: author.name }))}">${face(author, 42)}</button>
    <div class="content">
      <div class="byline">
        <button data-act="member" data-id="${author.id}">${username(author, true)}${KumoNotif.slot(author.id)}</button>
        <time title="${esc(KumoMessages.full(m.time))}" datetime="${new Date(m.time).toISOString()}">${esc(KumoMessages.stamp(m.time))}</time>
        ${m.legacy ? '<small class="legacy">' + esc(T('Non chiffré')) + '</small>' : ''}
        ${m.edited ? '<small>' + KumoI18n.t('(modifié)') + '</small>' : ''}
      </div>
      ${m.poll ? KumoGroups.poll(m) : m.text ? '<div class="body">' + richText(m.text, m) + '</div>' : ''}
      ${KumoMedias.render(m)}
      ${
        m.error
          ? `<div class="send-error" role="alert"><span>${esc(KumoI18n.message(m.error))}</span><button data-act="resend" data-id="${m.id}">${esc(T('Réessayer'))}</button><button data-act="discard" data-id="${m.id}">${esc(T('Supprimer'))}</button></div>`
          : ''
      }
      ${
        reactions.length
          ? `<div class="reactions">${reactions
              .map(
                ([emoji, people]) => `
        <button class="react ${people.includes(who) ? 'mine' : ''}" data-act="react" data-id="${m.id}" data-emoji="${esc(emoji)}" aria-pressed="${people.includes(who)}" title="${esc(people.map((id) => person(id).name).join(', '))}"><span>${KumoMedias.reaction(emoji)}</span>${people.length}</button>`,
              )
              .join('')}
        ${button('reactions', 'SmilePlus', 'Ajouter une réaction', m.id, 'react add', 17)}</div>`
          : ''
      }
      ${KumoThreads.chip(m)}
    </div>
    ${
      m.local
        ? ''
        : `<div class="msg-actions">${KumoConfort.bar(m.id)}
      ${button('reactions', 'SmilePlus', 'Réagir', m.id, '', 17)}
      ${button('reply', 'Reply', 'Répondre', m.id, '', 17)}
      ${KumoThreads.action(m)}
      ${button('more', 'MoreHorizontal', 'Options du message', m.id, '', 19)}
    </div>`
    }
  </article>`;
}
// Ne remplacer que les éléments modifiés : les images ne clignotent pas et la
// sélection de texte est conservée à l'arrivée d'un message.
function patch(container, items) {
  const old = new Map();
  for (const el of [...container.children]) {
    if (el.kumoKey === undefined || old.has(el.kumoKey)) el.remove();
    else old.set(el.kumoKey, el);
  }
  let next = container.firstElementChild;
  for (const [key, html] of items) {
    let el = old.get(key);
    old.delete(key);
    if (el?.kumoHtml !== html) {
      const template = document.createElement('template');
      template.innerHTML = html.trim();
      const fresh = template.content.firstElementChild;
      fresh.kumoKey = key;
      fresh.kumoHtml = html;
      if (el) {
        if (next === el) next = fresh;
        el.replaceWith(fresh);
      }
      el = fresh;
    }
    if (el === next) next = next.nextElementSibling;
    else container.insertBefore(el, next);
  }
  // Plusieurs départs à la fois : changement de discussion, sans animation.
  for (const el of old.values()) old.size > 3 ? el.remove() : KumoVivant.leave(el);
}
const batch = 90;
let loaded = batch,
  firstVisible = null,
  shownChannel = null;
function drawMessages(scroll = false) {
  if (home()) {
    $('#messages').innerHTML = '';
    return;
  }
  const all = msgs();
  if (shownChannel !== cid || scroll) {
    loaded = batch;
    firstVisible = null;
    shownChannel = cid;
  }
  if (firstVisible && !scroll) {
    const i = all.findIndex((m) => m.id === firstVisible);
    if (i >= 0) loaded = Math.max(loaded, all.length - i);
  }
  const messages = all.slice(-loaded);
  firstVisible = messages[0]?.id;
  let day = '';
  const items = [];
  if (all.length > loaded)
    items.push([
      'history',
      '<button class="secondary compact history-back" data-act="history">' + esc(T('Afficher les messages précédents')) + '</button>',
    ]);
  for (const m of [...messages, ...waiting()]) {
    const nextDay = dateLabel(m.time);
    if (nextDay !== day) {
      day = nextDay;
      items.push(['date-' + m.id, `<div class="date"><span>${day}</span></div>`]);
    }
    if (KumoVivant.starts(m)) items.push(['new-' + m.id, KumoVivant.divider()]);
    items.push([m.id, drawMessage(m)]);
  }
  if (!items.length) {
    const html = `<div class="empty"><div class="panorama">
        ${sid ? '<span class="kg-symbol">' + KumoGroups.symbol(server()) + '</span>' : icon('LockKeyhole', 40)}
        <strong class="cut">${esc(sid ? server().name : T('Conversation privée'))}</strong></div>
      ${sid ? icon(channel().icon, 34) : face(dmUser(), 68)}
      <h2>${sid ? esc(TR('Bienvenue dans {nom} !', { nom: nameOf(channel()) })) : '@' + esc(dmUser().name)}</h2>
      <p>${esc(channel()?.topic || T(KumoGroups.isGroup() ? 'Seuls les membres du groupe peuvent lire et écrire ici.' : sid ? 'Envoie le premier message de ce salon.' : 'Envoie un message pour lancer la conversation.'))}</p>
      ${sid && (KumoGroups.isGroup() ? server().owner === who : KumoSpacesModel.can(server(), who, 'invite')) ? '<button class="secondary" data-act="add-member">' + icon('UserRoundPlus', 17) + esc(T('Inviter des amis')) + '</button>' : ''}
    </div>`;
    items.push(['empty', html]);
  }
  const pos = timeline.scrollTop;
  patch($('#messages'), items);
  if (scroll) {
    toEnd();
    for (const img of document.querySelectorAll('.picture:not(.art) img')) {
      if (!img.complete) img.addEventListener('load', toEnd, { once: true });
    }
  } else {
    timeline.scrollTop = pos;
    drawJump();
  }
  KumoThreads.draw();
  KumoMessages.paint();
}
function drawComposer() {
  KumoGroups.composer();
  const target = findMsg(replyId || editId);
  $('#context').innerHTML = target
    ? `<span class="cut">${esc(editId ? T('Modification du message') : TR('Réponse à {nom}', { nom: person(target.author).name }))} · ${esc((editId ? target.text : KumoMessages.plain(target.text)) || target.image?.name || KumoMedias.label(target))}</span>${button('cancel', 'X', 'Annuler', '', '', 16)}`
    : '';
  $('#file-preview').innerHTML = attachment
    ? `<img src="${attachment.url}" alt=""><span class="cut">${esc(attachment.name)}</span>${button('unfile', 'X', 'Retirer l’image', '', '', 16)}`
    : KumoMedias.tray();
  $('.attach').disabled = !!editId;
  draft.required =
    !attachment && !KumoMedias.count() && !(editId && (target?.image || KumoMedias.has(target)));
  autoSize();
  KumoSpaces.composer();
  KumoVivant.composer();
}
function autoSize() {
  draft.style.height = 'auto';
  draft.style.height = Math.min(136, draft.scrollHeight) + 'px';
}
function render(scroll = false) {
  KumoActivity.sync();
  KumoSettings.sync();
  KumoProgress.sync();
  drawSidebar();
  drawHeader();
  drawComposer();
  drawMessages(scroll);
  drawTyping();
  KumoPage.sync();
}
function clearContext() {
  editId = replyId = attachment = null;
  KumoMedias.clear();
  selectingImage++;
  draft.value = drafts[profileKey(cid)] || '';
  drawComposer();
}
function go(s, c) {
  const entering = s && sid !== s;
  KumoCelebrate.dismiss();
  KumoPanel.close();
  KumoActivity.close();
  if (!editId) drafts[profileKey(cid)] = draft.value;
  setTyping(false);
  sid = s;
  cid = c;
  KumoVivant.enterChannel(cid);
  if (sid) recent[sid] = cid;
  if (!sid) recent[profileKey('dm')] = cid;
  markRead(cid);
  for (const [k, v] of Object.entries({ server: sid, channel: cid, recent })) temp.set(k, v);
  clearContext();
  hideDrawers();
  closePop();
  render(true);
  KumoVivant.settle();
  if (entering && !KumoGroups.isGroup()) KumoThemes.enterServer();
}
function visitServer(id) {
  const s = data.servers.find((s) => s.id === id);
  if (!s?.members.includes(who)) return;
  const c =
    s.channels.find((c) => c.id === recent[id]) ||
    s.channels.find((c) => c.group === 1) ||
    s.channels.find((c) => c.group !== 2);
  if (!c) return notify('Aucun salon textuel accessible.');
  go(id, c.id);
  if (mobile.matches) app.classList.add('left-open');
}
async function commit(op) {
  try {
    const next = await KumoStore.state(who, op);
    if (next.revision >= data.revision) data = next;
    return true;
  } catch (e) {
    showError(e.message);
    return false;
  }
}
function showError(message) {
  const err = $('#form-error');
  if (dialog.open && err) err.textContent = message;
  else notify(message);
}
async function updateMessage(op) {
  const scroll = atEnd();
  if (await commit(op)) {
    if ((editId || replyId) && !findMsg(editId || replyId)) clearContext();
    drawMessages(scroll);
    drawSidebar();
  }
}
async function send(e) {
  e.preventDefault();
  let text = draft.value.trim();
  const editing = findMsg(editId),
    active = cid;
  if (!text && !attachment && !KumoMedias.count() && !editing?.image && !KumoMedias.has(editing)) return;
  if (editing) {
    if (sending) return;
    sending = true;
    const sent = await commit({ type: 'edit', id: editId, text, ...plainMode(editing), ...KumoMedias.names(text) });
    sending = false;
    if (sent && active === cid) {
      clearContext();
      setTyping(false);
      drawMessages(atEnd());
      drawSidebar();
      draft.focus();
    }
    return;
  }
  if (!sid && !cryptoDM.status(cid).ready) return privateSettings(cid);
  if (text.startsWith('/')) {
    const said = KumoPratique.command(text);
    if (said === null) return;
    text = said;
  }
  const named = KumoMedias.names(text);
  const op = { type: 'post', text, image: attachment, channel: cid, reply: replyId, ...plainMode(), ...named };
  outbox.push({
    id: 'local-' + KumoStore.uuid(),
    local: true,
    op,
    author: who,
    channel: cid,
    text,
    image: attachment,
    ...named,
    uploads: KumoMedias.take(),
    reply: replyId,
    time: Date.now(),
    reactions: {},
  });
  delete drafts[profileKey(cid)];
  markRead(cid);
  clearContext();
  setTyping(false);
  KumoVivant.sent(text);
  KumoSpecial.react('envoi');
  drawMessages(true);
  draft.focus();
  deliver();
}
// Message écrit ailleurs que dans la discussion ouverte (affichage en jeu). Faux si ce n'est pas possible.
function sendTo(channel, text) {
  text = String(text).trim().slice(0, 2000);
  if (!text || text.startsWith('/')) return false;
  const mode = indexView().direct.has(channel) ? cryptoDM.status(channel) : { ready: true };
  if (!mode.ready) return false;
  const named = KumoMedias.names(text);
  const op = { type: 'post', text, image: null, channel, reply: null, ...(mode.plain ? { plainId: mode.plainId } : {}), ...named };
  outbox.push({ id: 'local-' + KumoStore.uuid(), local: true, op, author: who, channel, text, image: null, ...named, reply: null, time: Date.now(), reactions: {} });
  markRead(channel);
  if (channel === cid) drawMessages(true);
  deliver();
  return true;
}
function plainMode(editing) {
  if (sid || editing?.box) return {};
  const mode = cryptoDM.status(cid);
  return mode.plain ? { plainId: mode.plainId } : {};
}
// Un seul envoi à la fois, dans l'ordre de saisie.
function deliver() {
  delivering ||= (async () => {
    let m;
    while ((m = outbox.find((m) => !m.error && KumoMedias.uploaded(m)))) {
      let next;
      try {
        KumoMedias.bind(m);
        next = await KumoStore.state(who, m.op, m.id);
      } catch (e) {
        m.error = e.message || 'Message non envoyé.';
        // Les messages suivants attendent aussi, pour ne pas arriver dans le désordre.
        for (const later of outbox)
          if (later.channel === m.channel) later.error ||= 'En attente du message précédent.';
        if (m.channel === cid) drawMessages(atEnd());
        else notify('Un message n’a pas pu être envoyé. Rouvre la discussion pour réessayer.');
        continue;
      }
      const scroll = atEnd();
      outbox.splice(outbox.indexOf(m), 1);
      adopt(next, true, scroll);
      if (m.channel === cid) drawMessages(scroll);
      if (m.op.text === '/sana' && m.channel === cid) KumoCelebrate.play(1, true);
    }
  })().finally(() => {
    delivering = null;
  });
  return delivering;
}
function attach(file) {
  if (!file || editId) return;
  if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type) || file.size > 3 * 1024 * 1024)
    return notify('Choisis une image PNG, JPG, GIF ou WebP de 3 Mo maximum.');
  const reader = new FileReader(),
    token = ++selectingImage;
  reader.onload = () => {
    if (token !== selectingImage) return;
    attachment = { name: file.name, url: reader.result };
    drawComposer();
    draft.focus();
    toEnd();
  };
  reader.onerror = () => notify('Lecture du fichier impossible.');
  reader.readAsDataURL(file);
}
let lastSignal = 0;
function setTyping(active) {
  if (active && data?.settings?.typing === false) return;
  const now = Date.now();
  if (active && now - lastSignal < 1500) return;
  if (!active && !lastSignal) return;
  lastSignal = active ? now : 0;
  KumoStore.signal({ type: 'typing', who, cid, active });
}
function drawTyping() {
  KumoMessages.typing();
}
function enter(next) {
  if (next.needsEmail) {
    emailFlow.complete();
    return;
  }
  if (KumoRelease.blocked()) return;
  const themeUser = next.people.find((p) => p.id === next.who);
  KumoThemes.user(next.who, themeUser?.createdAt || themeUser?.trackedAt);
  data = next;
  who = data.who;
  enteredAt = Date.now();
  const known = Object.keys(seen).length > 0;
  settleSeen(true);
  sid = '';
  cid = 'friends';
  friendTab = incoming().length ? 'pending' : 'all';
  $('.attach').innerHTML = icon('CirclePlus', 24);
  $('.emojis').innerHTML = icon('Smile', 23);
  $('.send').innerHTML = icon('Send', 20);
  Voice.setup(() => {
    KumoGroups.checkVoice();
    drawSidebar();
  }, notify);
  $('#gate').hidden = true;
  app.hidden = false;
  render(true);
  KumoRelease.entered(known);
}
function hideDrawers() {
  app.classList.remove('left-open', 'right-open');
  if (data) drawHeader();
}
let anchor;
function closePop() {
  if (pop.hidden) return;
  pop.hidden = true;
  pop.innerHTML = '';
  anchor = null;
  if (panel === 'pinned') {
    panel = '';
    drawHeader();
  }
}
function popup(target, html, cls = '', end = false) {
  anchor = target;
  pop.className = 'scroll ' + cls;
  pop.innerHTML = html;
  pop.hidden = false;
  const r = target.getBoundingClientRect();
  const x = end ? r.right - pop.offsetWidth : r.left;
  const above = innerHeight - r.bottom < pop.offsetHeight + 10 && r.top > innerHeight - r.bottom;
  const y = above ? r.top - pop.offsetHeight - 7 : r.bottom + 7;
  pop.style.left = Math.max(9, Math.min(x, innerWidth - pop.offsetWidth - 9)) + 'px';
  pop.style.top = Math.max(9, Math.min(y, innerHeight - pop.offsetHeight - 9)) + 'px';
}
function option(act, glyph, label, id = '', cls = '') {
  return `<button class="option ${cls}" data-act="${act}" data-id="${id}">${icon(glyph, 18)}${esc(T(label))}</button>`;
}
const emojiSections = [
  [
    'Visages',
    '😀😄😂🤣🥹😊😍🥰😎🤩🥳🫠😅😭😱🥲😴🤔🫡😈🥵🤗😬🙃😌😏🤤😇😮🥺😪😡😜🤓😶😔🤯😳🥶🥴😒🙄🤨😵🤕🤭😆😋🥱🥸😑😕😓😢😤😷',
  ],
  ['Gestes', '👍👎👏🙌🙏🤝🤌💪🫶🙋🤷🤦🤞👌🤏🤟🤘👋🖖👉👈👇👆✋👊✊👐🤲🫵🤙🤛🤜🫰👀👂👣🤳🧠💅'],
  ['Cœurs', '💜🧡💙💚💕💫💛🖤🤍🤎💗💓💞💖💘💝💔💌💟💋💍🌹🫂💐💎💒😍🥰😘😻🎁💏😍🎀'],
  [
    'Nature',
    '🌈🌙🌸🌱🐸🐱🐶🐭🐹🐰🦊🐻🐼🐵🐨🐯🦁🐮🐷🐧🐤🐾🐢🐳🐋🦋🐬🐙🦈🦄🐟🐉🦖🦉🐝🪴🌻🌷🍀🌿🍁🌲🌵🌊🌍🌞🌨🌟🌠🌧🌪🌌🌳🍄',
  ],
  [
    'Cuisine',
    '🍜🍕☕🍪🍎🍑🍐🍊🍋🍇🍓🍒🫐🍉🍈🍍🥑🥞🍟🍔🌭🥨🥗🥪🍱🍣🍙🍤🍩🍫🍰🎂🍯🍿🍵🧋🥤🍺🥂🥛🍬🍭🍦🍡🍧🍮🍚🍗🍝',
  ],
  [
    'Loisirs',
    '🎨🎮🎧🚀🎤🎬🎼🎹🎻🎸💿🥁📸🏹⚽🏀🏉🎾🎱🏓🏒🏐⚾🛹🏆🏅🎲🧩🎯🎳🎰🏄🏊🏂🚲🚗✈🚂🎡🏰🗻🌆🌅🛶🏡🛸💻🎭👾🕹🎣',
  ],
  [
    'Symboles',
    '🔥✨🌟💯🎉💥🔔💤💬💭🎵🎶🔑🔒🔓🔍📌📣📱🔋🚨⚡❗❓❌✅❎➕➖🟰💲🚫🔴🟠🟡🟢🔵🟣⚫⚪🟤🛑🌀🆗🆕🔜🔝🔁⏩🆘💢💡🎈',
  ],
].map(([name, list]) => [name, [...new Set(Array.from(list))]]);
const recentEmojis = [];
function results(items, empty) {
  return items.length
    ? items
        .slice(0, 100)
        .map((m) => {
          const room = channels().find((c) => c.id === m.channel),
            p = person(m.author);
          return `<button class="result" data-act="result" data-id="${m.id}"><span class="byline">
      ${face(p, 23)}${username(p)}<small class="cut">${room ? esc(nameOf(room)) : ''}</small><time>${esc(KumoMessages.stamp(m.time))}</time></span>
      <span class="snippet">${esc(KumoMessages.plain(m.text) || m.image?.name || KumoMedias.label(m))}</span></button>`;
        })
        .join('')
    : '<p class="hint">' + esc(empty) + '</p>';
}
function searchResults() {
  KumoPratique.results();
}
function modal(title, body, cls = '') {
  closePop();
  dialog.className = cls;
  dialog.innerHTML = `<div class="modal-head"><h2>${esc(title)}</h2>${button('close', 'X', 'Fermer')}</div>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (!cls.includes('pf-modal')) dialog.querySelector('input:not([type=hidden],[type=radio]),select')?.focus();
}
function form(title, kind, fields, label, extra = '') {
  modal(
    title,
    `<form id="form" data-kind="${kind}" data-id="${extra}" autocomplete="off">
    ${fields}<p id="form-error" role="alert"></p>
    <div class="form-actions"><button type="button" class="secondary" data-act="close">Annuler</button>
    <button class="primary" type="submit">${esc(label)}</button></div></form>`,
  );
}
const field = (label, key, placeholder, value = '', length = 32, required = true) =>
  `<label class="field">${label}<input type="text" name="${key}" maxlength="${length}" ${required ? 'required' : ''} placeholder="${esc(placeholder)}" value="${esc(value)}"></label>`;
function showProfile(p) {
  if (p) KumoSettings.card(p);
}
function editProfile() {
  if (dialog.open) dialog.close();
  KumoSettings.open();
}
function channelForm(group = '1') {
  form(
    'Créer un salon',
    'channel',
    `
    ${field('Nom du salon', 'name', 'Ex. bons-plans')}
    <label class="field">Catégorie<select name="group">${groups.map((label, i) => `<option value="${i}" ${i === Number(group) ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <div id="topic-field" ${Number(group) === 2 ? 'hidden' : ''}>${field('Description (facultative)', 'topic', 'De quoi parle-t-on ici ?', '', 80, false)}</div>
  `,
    'Créer le salon',
  );
}
function browse() {
  modal(
    'Explorer les serveurs',
    `<p class="hint">Les serveurs que tu as créés ou rejoints.</p>
    <div class="choices">${data.servers
      .filter((s) => !KumoGroups.isGroup(s))
      .map(
        (s) => `<button class="option" data-act="join-server" data-id="${s.id}">
      <span class="kg-symbol">${KumoGroups.symbol(s)}</span><span class="cut">${esc(s.name)}</span>
      <small>${esc(T(s.members.includes(who) ? 'Ouvrir' : 'Rejoindre'))}</small></button>`,
      )
      .join('')}</div>
      <button class="secondary wide" data-act="invite-code">${icon('Compass', 18)}Rejoindre par code</button>
      <button class="primary wide" data-act="add-server">${icon('Plus', 18)}Créer un serveur</button>`,
  );
}
function jumpTo(mid) {
  if (!document.getElementById('msg-' + mid)) {
    const all = msgs(),
      i = all.findIndex((m) => m.id === mid);
    if (i >= 0) {
      loaded = Math.max(loaded, all.length - i + 18);
      drawMessages(false);
    }
  }
  const el = document.getElementById('msg-' + mid);
  if (!el) return notify('Message introuvable.');
  el.scrollIntoView({ block: 'center' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
function startReply(id, editing = false) {
  const message = findMsg(id);
  if (!message) return;
  if (editId) clearContext();
  if (editing) {
    drafts[profileKey(cid)] = draft.value;
    replyId = null;
    editId = id;
    attachment = null;
    KumoMedias.clear();
    draft.value = message.text;
  } else replyId = id;
  drawComposer();
  draft.focus();
  draft.setSelectionRange(draft.value.length, draft.value.length);
}
dialog.addEventListener('change', (e) => {
  if (e.target.name === 'group') $('#topic-field').hidden = e.target.value === '2';
});
dialog.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id !== 'form') return;
  const formEl = e.target,
    kind = formEl.dataset.kind;
  const values = Object.fromEntries(new FormData(formEl));
  const id = KumoStore.uuid();
  let name = values.name?.trim();
  if (kind !== 'delete' && !name) return showError('Indique un nom.');
  const submit = formEl.querySelector('[type=submit]');
  submit.disabled = true;
  try {
    if (kind === 'request') {
      if (!(await commit({ type: kind, name }))) return;
      friendTab = 'sent';
      go('', 'friends');
      notify('Demande envoyée.');
    } else if (kind === 'channel') {
      const group = Number(values.group);
      if (group !== 2) name = name.toLowerCase().replace(/^#+/, '').trim().replace(/\s+/g, '-');
      if (!name) return showError('Indique un nom de salon.');
      if (!(await commit({ type: kind, name, id, group, topic: values.topic, server: sid }))) return;
      folded.delete(sid + group);
      if (group !== 2) go(sid, id);
      else {
        drawSidebar();
        notify('Salon vocal créé.');
      }
    } else if (kind === 'delete') {
      await updateMessage({ type: 'delete', id: formEl.dataset.id });
    }
    dialog.close();
  } finally {
    submit.disabled = false;
  }
});

document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-act]');
  const row = e.target.closest('.msg');
  const same = target && anchor === target;
  const previous = document.querySelector('.msg.touch');
  if (previous) previous.classList.remove('touch');
  if (!pop.hidden && (!pop.contains(e.target) || target)) closePop();
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  }
  if (!target) {
    if (row && row !== previous && matchMedia('(hover:none)').matches) row.classList.add('touch');
    return;
  }
  if (!data || same) return;
  const { act, id = '', emoji } = target.dataset;
  if (act.startsWith('kf-')) return KumoFriends.action(target);
  if (act.startsWith('kg-')) return KumoGroups.action(target);
  const other = person(Number(id));
  const m = findMsg(id);
  if (act.startsWith('th-') || (m?.thread && ['reply', 'edit', 'result'].includes(act)))
    return KumoThreads.act(target);
  switch (act) {
    case 'hide-drawers':
      hideDrawers();
      break;
    case 'left':
      app.classList.add('left-open');
      break;
    case 'close':
      dialog.close();
      break;
    case 'members':
      if (narrow.matches) app.classList.toggle('right-open');
      else {
        showMembers = !showMembers;
        temp.set('members', showMembers);
      }
      drawHeader();
      break;
    case 'custom-profile':
      KumoSettings.open('personnaliser');
      break;
    case 'server-console':
      if (data.serverConsole?.[sid]) KumoSpaces.settings('console');
      break;
    case 'admin':
      KumoFounder.open();
      break;
    case 'activity':
      KumoActivity.open();
      break;
    case 'inbox':
      friendTab = incoming().length ? 'pending' : 'all';
      go('', 'friends');
      break;
    case 'server':
      visitServer(id);
      break;
    case 'channel':
      go(sid, id);
      break;
    case 'dm':
      dialog.close();
      go('', dm(who, other.id));
      break;
    case 'collapse':
      if (folded.has(sid + id)) folded.delete(sid + id);
      else folded.add(sid + id);
      drawSidebar();
      break;
    case 'server-menu':
      popup(
        target,
        option('kg-settings', 'Settings', 'Paramètres du serveur') +
          `<button type="button" class="option" data-dk-do="sounds" data-id="${esc(sid)}">${icon('Music', 18)}${esc(T('Soundboard'))}</button>` +
          (server().owner === who ? `<button type="button" class="option" data-dk-do="style" data-id="${esc(sid)}">${icon('Palette', 18)}${esc(T('Personnaliser l’apparence'))}</button>` : '') +
          (KumoDecor.of(server()).hello || KumoDecor.of(server()).rules ? `<button type="button" class="option" data-dk-do="welcome" data-id="${esc(sid)}">${icon('BookOpen', 18)}${esc(T('Accueil et règles'))}</button>` : '') +
          '<hr>' +
          (KumoSpacesModel.can(server(), who, 'admin')
          ? option('add-channel', 'Plus', 'Créer un salon', '1') +
            option('add-category', 'Plus', 'Créer une catégorie')
          : '') +
          (KumoSpacesModel.can(server(), who, 'invite')
            ? option('add-member', 'UserRoundPlus', 'Ajouter un membre')
            : '') +
          (KumoMedias.mayManage(server()) ? option('server-emojis', 'Smile', KumoI18n.t('Émojis et stickers')) : '') +
          '<hr>' +
          option('mark', 'CheckCheck', 'Tout marquer comme lu'),
      );
      break;
    case 'server-emojis':
      KumoMedias.manage(sid);
      break;
    case 'mark':
      for (const c of channels()) markRead(c.id);
      drawSidebar();
      break;
    case 'add-server':
      KumoSpaces.create();
      break;
    case 'invite-code':
      KumoSpaces.join();
      break;
    case 'add-category':
      KumoSpaceSettings.category();
      break;
    case 'add-channel':
      KumoSpaceSettings.room(null, id);
      break;
    case 'add-member':
      if (KumoGroups.isGroup()) KumoGroups.invite();
      else KumoSpaces.invite();
      break;
    case 'themes':
      KumoThemes.open();
      break;
    case 'vault':
      privateSettings();
      break;
    case 'dm-info':
      privateSettings(cid);
      break;
    case 'email-settings':
      await emailSettings();
      break;
    case 'logout':
      await logout();
      break;
    case 'network':
      await sharing();
      break;
    case 'update':
      await checkUpdate();
      break;
    case 'friend-tab':
      friendTab = id;
      drawFriends();
      break;
    case 'add-friend':
      addFriend();
      break;
    case 'request-profile':
      addFriend(other.name);
      break;
    case 'unfriend':
      modal(
        'Retirer cet ami ?',
        `<p class="hint">${esc(TR('La conversation avec {nom} restera masquée jusqu’à ce que vous soyez à nouveau amis.', { nom: other.name }))}</p><div class="form-actions"><button data-act="close" class="secondary">Annuler</button><button class="primary" data-act="remove-friend" data-id="${id}">Retirer</button></div>`,
      );
      break;
    case 'accept':
    case 'decline':
    case 'cancel-request':
    case 'remove-friend':
      if (await commit({ type: act === 'remove-friend' ? 'unfriend' : act, member: other.id })) {
        dialog.close();
        friendTab = act === 'cancel-request' ? 'sent' : act === 'decline' ? 'pending' : 'all';
        go('', 'friends');
        notify(
          {
            accept: 'Demande acceptée.',
            decline: 'Demande refusée.',
            'cancel-request': 'Demande annulée.',
            'remove-friend': 'Ami retiré.',
          }[act],
        );
      }
      break;
    case 'invite':
      if (await commit({ type: 'member', server: sid, member: other.id })) {
        dialog.close();
        render(atEnd());
        notify(TR('{nom} a rejoint le serveur.', { nom: other.name }));
      }
      break;
    case 'browse':
      browse();
      break;
    case 'join-server':
      if (
        !data.servers.find((s) => s.id === id)?.members.includes(who) &&
        !(await commit({ type: 'member', server: id, member: who }))
      )
        return;
      dialog.close();
      visitServer(id);
      break;
    case 'profile':
      editProfile();
      break;
    case 'member':
      showProfile(other);
      break;
    case 'mic':
      if (Voice.locked('mic')) break;
      if (Voice.deaf) {
        Voice.deaf = false;
        Voice.muted = false;
      } else Voice.muted = !Voice.muted;
      Voice.update();
      KumoSounds.call(Voice.muted ? 'mute' : 'unmute');
      notify(
        Voice.muted ? 'Micro coupé' : Voice.room ? 'Micro actif' : 'Micro activé pour le prochain appel',
      );
      break;
    case 'sound':
      if (Voice.locked('sound')) break;
      Voice.deaf = !Voice.deaf;
      Voice.update();
      KumoSounds.call(Voice.deaf ? 'deafen' : 'undeafen');
      notify(Voice.deaf ? 'Son et micro coupés' : 'Son activé');
      break;
    case 'dm-call':
      await KumoCalls.call(dm(who,Number(id)));
      break;
    case 'voice':
    case 'connect':
      // Un clic suffit : l'autorisation du micro est demandée une seule fois, par le système.
      if (!window.isSecureContext) return notify('Le vocal nécessite l’application ou une connexion HTTPS.');
      if (Voice.joining) return;
      if (Voice.room === id) return KumoRoom.open(id);
      dialog.close();
      if (await KumoSpaceSettings.seat(id)) await Voice.join(id, who);
      if (Voice.room === id && !dialog.open) KumoRoom.open(id);
      break;
    case 'leave':
      Voice.stop();
      break;
    case 'quiet':
      KumoPratique.menu(target);
      break;
    case 'pinned': {
      const pins = msgs()
        .filter((p) => p.pinned)
        .reverse();
      panel = 'pinned';
      target.classList.add('on');
      popup(target, '<h3>Messages épinglés</h3>' + results(pins, 'Aucun message épinglé.'), 'pins', true);
      break;
    }
    case 'search':
      KumoPratique.search();
      break;
    case 'result':
      dialog.close();
      if (!m) return notify('Message introuvable.');
      go(sid, m.channel);
      jumpTo(id);
      break;
    case 'goto':
      jumpTo(id);
      break;
    case 'history': {
      const first = document.getElementById('msg-' + firstVisible);
      const before = first?.getBoundingClientRect().top ?? 0;
      loaded += batch;
      drawMessages(false);
      if (first) timeline.scrollTop += document.getElementById(first.id).getBoundingClientRect().top - before;
      break;
    }
    case 'bottom':
      toEnd();
      break;
    case 'image':
      KumoMedias.view(id, Number(target.dataset.index) || 0);
      break;
    case 'emoji':
    case 'reactions':
      KumoPanel.open(target, id);
      break;
    case 'react':
      await updateMessage({ type: 'react', id, emoji });
      break;
    case 'more':
      popup(
        target,
        KumoConfort.row(id) +
          (KumoSpaces.allowed('write') ? option('reply', 'Reply', 'Répondre', id) : '') +
          KumoThreads.option(m) +
          (KumoSpaces.allowed('pin') && !m.thread
            ? option('pin', m.pinned ? 'PinOff' : 'Pin', m.pinned ? 'Désépingler' : 'Épingler', id)
            : '') +
          (m.text && !m.locked ? option('copy', 'Copy', 'Copier le texte', id) : '') +
          KumoPratique.option(m) +
          KumoConfort.options(m) +
          (m.author !== who && sid && (me().admin ||
            KumoSpacesModel.can(server(), who, 'moderate') ||
            (me().moderator && !KumoGroups.isGroup() && !person(m.author)?.admin && !person(m.author)?.moderator))
            ? option('delete', 'Trash2', 'Modérer ce message', id, 'danger')
            : '') +
          (m.author === who
            ? (m.poll || m.locked || !KumoSpaces.allowed('write')
                ? ''
                : option('edit', 'Pencil', 'Modifier', id)) +
              option('delete', 'Trash2', 'Supprimer', id, 'danger')
            : ''),
        '',
        true,
      );
      break;
    case 'pin': {
      const before = m.pinned;
      await updateMessage({ type: 'pin', id });
      if (before !== findMsg(id)?.pinned) notify(before ? 'Message désépinglé.' : 'Message épinglé.');
      break;
    }
    case 'copy':
      try {
        await navigator.clipboard.writeText(m.text);
        notify('Texte copié.');
      } catch {
        modal('Copier le texte', '<textarea class="copy" readonly>' + esc(m.text) + '</textarea>');
        $('.copy').select();
      }
      break;
    case 'reply':
      if (!sid && !cryptoDM.status(cid).ready) return privateSettings(cid);
      startReply(id);
      break;
    case 'edit':
      if (!sid && !cryptoDM.status(cid).ready) return privateSettings(cid);
      startReply(id, true);
      break;
    case 'delete':
      form(
        'Supprimer ce message ?',
        'delete',
        '<p class="hint">Cette action est définitive.</p>',
        'Supprimer',
        id,
      );
      break;
    case 'resend':
      // Reprendre depuis ce message avec ceux qui le suivent dans la discussion.
      for (const item of outbox) if (item.channel === cid && item.error) {
          delete item.error;
          KumoMedias.resume(item);
        }
      drawMessages(atEnd());
      deliver();
      break;
    case 'discard': {
      const i = outbox.findIndex((item) => item.id === id);
      if (i >= 0) KumoMedias.abandon(outbox.splice(i, 1)[0]);
      drawMessages(atEnd());
      break;
    }
    case 'cancel':
      if (editId) clearContext();
      else {
        replyId = null;
        drawComposer();
      }
      draft.focus();
      break;
    case 'file':
      $('#file').click();
      break;
    case 'unfile':
      attachment = null;
      drawComposer();
      break;
  }
});
$('#file').addEventListener('change', (e) => {
  if (!KumoMedias.attach(e.target.files)) attach(e.target.files[0]);
  e.target.value = '';
});
draft.addEventListener('paste', (e) => {
  if (e.clipboardData.files.length) {
    e.preventDefault();
    if (!KumoMedias.attach(e.clipboardData.files)) attach(e.clipboardData.files[0]);
  }
});
$('#chat').addEventListener('dragover', (e) => e.preventDefault());
$('#chat').addEventListener('drop', (e) => {
  e.preventDefault();
  if (!KumoMedias.attach(e.dataTransfer.files)) attach(e.dataTransfer.files[0]);
});
$('#composer').addEventListener('submit', send);
draft.addEventListener('input', () => {
  autoSize();
  setTyping(!!draft.value.trim());
});
draft.addEventListener('keydown', (e) => {
  if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    !e.isComposing &&
    (data.settings.enterSend || e.ctrlKey || e.metaKey)
  ) {
    e.preventDefault();
    $('#composer').requestSubmit();
  }
  if (e.key === 'ArrowUp' && !draft.value && !attachment && !KumoMedias.count() && !replyId && !editId) {
    const previous = msgs().findLast((m) => m.author === who && !m.poll && !m.locked);
    if (previous) {
      e.preventDefault();
      startReply(previous.id, true);
    }
  }
});
document.addEventListener('keydown', (e) => {
  if (!data || document.querySelector('dialog[open]')) return;
  if (!home() && KumoShortcuts.is('search', e)) {
    e.preventDefault();
    $('.search').click();
  }
  if (e.key === 'Escape') {
    if (!pop.hidden) closePop();
    else if (app.matches('.left-open,.right-open')) hideDrawers();
    else if (editId || replyId) $('#context button')?.click();
    else if (attachment || KumoMedias.count()) $('#file-preview button')?.click();
  }
});
timeline.addEventListener('scroll', () => {
  if (pop.hidden === false) closePop();
  drawJump();
});
window.addEventListener('resize', () => {
  closePop();
  if (data) {
    drawHeader();
    autoSize();
  }
});
for (const mq of [narrow, mobile])
  mq.addEventListener('change', () => {
    if (data) hideDrawers();
  });
// Remplace l'instantané affiché, après un envoi ou une notification du serveur.
function adopt(next, presence = false, scroll = atEnd()) {
  if (next.revision < data.revision) return;
  if (next.revision === data.revision) {
    if (presence) {
      data = next;
      KumoActivity.sync();
      drawSidebar();
      drawHeader();
    }
    return;
  }
  const previousIncoming = incoming().length;
  const newest = data.messages.at(-1)?.time || 0;
  const last = next.messages.findLast(
    (m) => m.author !== who && !m.thread && m.time >= newest && m.time > enteredAt - 20000 && !findMsg(m.id),
  );
  const arrived = KumoAlerts.arrived(next);
  const fresh = !!last;
  const celebrate = next.messages
    .slice(-12)
    .filter(
      (m) =>
        m.channel === cid &&
        m.text === '/sana' &&
        !m.edited &&
        m.author !== who &&
        !next.settings.blocked.includes(m.author) &&
        !findMsg(m.id) &&
        m.time >= Date.now() - 12000,
    ).length;
  data = next;
  settleSeen();
  KumoAlerts.show(arrived);
  if (KumoGroups.reconcile()) return;
  if (!home() && !sid && !allDms().some((p) => dm(who, p.id) === cid)) {
    dialog.close();
    go('', 'friends');
    return;
  }
  if (data.settings.friendAlerts && incoming().length > previousIncoming)
    KumoNotif.friend(person(incoming().at(-1).from));
  if (
    data.settings.notifications &&
    !data.settings.blocked.includes(last?.author) &&
    fresh &&
    last.channel !== cid &&
    !muted[profileKey(last.channel)] &&
    me().status !== 'busy'
  ) {
    const c = data.servers
      .filter((s) => s.members.includes(who))
      .flatMap((s) => s.channels)
      .find((c) => c.id === last.channel);
    if (data.settings.sounds) KumoSettings.tone();
    if (c || last.channel === dm(who, last.author))
      KumoNotif.message(
        last,
        c ? nameOf(c) : T('Message privé'),
        !data.settings.previews || last.encrypted
          ? T('Nouveau message')
          : (KumoMessages.plain(last.text) || KumoMedias.label(last) || T('Image')).slice(0, 120),
      );
  }
  markRead(cid);
  if ((editId || replyId) && !findMsg(editId || replyId)) clearContext();
  render(scroll);
  if (celebrate) KumoCelebrate.play(celebrate);
  if (dialog.open && $('#query')) searchResults();
}
// Les notifications rapprochées sont regroupées : une seule lecture à la fois.
let refreshing = false,
  stale = null;
async function refresh(presence) {
  stale = { presence: presence || stale?.presence };
  if (refreshing) return;
  refreshing = true;
  try {
    while (stale) {
      // La réponse d'un envoi contient déjà les nouveautés. L'attendre évite un doublon.
      if (delivering && !outbox.some((m) => !m.error && m.image)) await delivering;
      const wanted = stale;
      stale = null;
      adopt(await KumoStore.state(), wanted?.presence);
    }
  } catch {
    stale = null;
    notify('Synchronisation interrompue.');
  } finally {
    refreshing = false;
  }
}
KumoStore.on((msg) => {
  if (msg.type === 'update-ready') return KumoRelease.offer(msg.release);
  if (msg.type === 'upgrade') return KumoRelease.requireUpdate(msg.release);
  if (!data) return;
  if (msg.type === 'signed-out') {
    KumoActivity.end();
    Voice.stop();
    sessionStorage.removeItem('kumo.token');
    location.reload();
    return;
  }
  if (msg.type === 'disconnected') {
    Voice.stop();
    notify('Connexion interrompue. Nouvelle tentative en cours…');
    return;
  }
  if (msg.type === 'reconnected') return notify('Connexion rétablie.');
  if (msg.type === 'refresh') return refresh(msg.presence);
  if (msg.type === 'typing') {
    clearTimeout(typists.get(msg.from)?.timeout);
    if (!msg.active) typists.delete(msg.from);
    else
      typists.set(msg.from, {
        ...msg,
        timeout: setTimeout(() => {
          typists.delete(msg.from);
          drawTyping();
        }, 3500),
      });
    drawTyping();
  }
});
