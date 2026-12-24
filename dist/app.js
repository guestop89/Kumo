'use strict';
const $ = (selector) => document.querySelector(selector);
const { dm, groups, status: statuses } = KumoModel;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icon = (name, size = 20) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  glyphs[name] +
  '</svg>';
function button(action, glyph, title, id = '', cls = '', size = 20) {
  return `<button type="button" class="icon ${cls}" title="${esc(title)}" aria-label="${esc(title)}" data-act="${action}" data-id="${id}">${icon(glyph, size)}</button>`;
}
const temp = {
  read(k, initial) {
    try {
      return JSON.parse(sessionStorage.getItem('kumo.' + k)) ?? initial;
    } catch {
      return initial;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem('kumo.' + k, JSON.stringify(v));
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
  drafts = {},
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
    direct = new Map();
  for (const p of data.people) {
    members.set(p.id, p);
    direct.set(dm(who, p.id), p);
  }
  for (const r of data.relationships) links.set(r.to === who ? r.from : r.to, r);
  for (const m of data.messages) {
    byId.set(m.id, m);
    if (!byChannel.has(m.channel)) byChannel.set(m.channel, []);
    byChannel.get(m.channel).push(m);
  }
  return (lookup = { data, list: data.messages, byChannel, byId, members, links, direct });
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
const clock = (t) =>
  new Date(t).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: data?.settings?.clock24 === false,
  });
const dateLabel = (t) => {
  const d = new Date(t),
    today = new Date(),
    yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Aujourd’hui';
  if (d.toDateString() === yesterday.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};
function notify(text, ms = 3500) {
  clearTimeout(toastTimer);
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}
function face(p, size = 38, presence = false) {
  return `<span class="avatar" style="--d:${size}px;--ink:${p.color}">${p.photo ? '<span class="pf-photo" style="background-image:var(--photo-' + p.id + ')"></span>' : '<b>' + esc([...p.name][0].toUpperCase()) + '</b>'}${presence ? `<span class="dot ${p.status}" title="${statuses[p.status]}"></span>` : ''}</span>`;
}
function username(p, crown = false) {
  return `<span class="username" style="--color:${p.color}">${esc(p.name)}${KumoSettings.hearts(p)}</span>${crown && server()?.owner === p.id ? '<span class="crown" title="Propriétaire">' + icon('Crown', 15) + '</span>' : ''}${crown ? KumoSpaces.badge(p.id) : ''}`;
}
function unread(id) {
  if (id === cid || muted[profileKey(id)]) return 0;
  const last = seen[profileKey(id)];
  return (indexView().byChannel.get(id) || []).filter((m) => m.author !== who && (!last || m.time > last))
    .length;
}
function markRead(id) {
  seen[profileKey(id)] = Date.now();
  temp.set('seen', seen);
}
function rail() {
  const unseen = KumoGroups.unseen() || incoming().length || allDms().some((p) => unread(dm(who, p.id)));
  const offset = KumoLayout.offset();
  $('#servers').innerHTML = `
    <button class="tile home ${(!sid || KumoGroups.isGroup()) && !KumoActivity.active ? 'selected' : ''} ${unseen ? 'unseen' : ''}" data-act="inbox" title="Kumo · Amis et messages privés" aria-label="Messages privés"><img alt="" src="assets/kumo.svg"></button>
    <button class="tile ka-tile ${KumoActivity.active ? 'selected' : ''}" data-act="activity" title="Activité" aria-label="Activité" aria-pressed="${KumoActivity.active}">${icon('AudioLines', 22)}</button>
    <div class="rule"></div>
    <div class="tile-list scroll">
    ${data.servers
      .filter((s) => !KumoGroups.isGroup(s) && s.members.includes(who))
      .map(
        (s) => `
      <button class="tile ${s.id === sid ? 'selected' : ''} ${s.channels.some((c) => unread(c.id)) ? 'unseen' : ''}" data-act="server" data-id="${s.id}" title="${esc(s.name)}" aria-label="${esc(s.name)}" aria-pressed="${s.id === sid}">
      ${KumoGroups.symbol(s)}</button>`,
      )
      .join('')}
      <button class="tile create" data-act="add-server" title="Créer un serveur" aria-label="Créer un serveur">${icon('Plus', 26)}</button>
    </div>
    <button class="tile browse" data-act="browse" title="Explorer les serveurs" aria-label="Explorer les serveurs">${icon('Compass', 24)}</button>
    <button class="tile updates" title="Mises à jour" aria-label="Mises à jour" data-act="update">${icon('RefreshCw', 20)}</button>`;
  KumoLayout.rail(offset);
}
function userRow(p, kind = 'member') {
  const direct = kind === 'dm',
    active = direct && p.id === dmUser()?.id;
  const n = direct ? unread(dm(who, p.id)) : 0;
  const activity = p.status !== 'offline' && KumoActivity.label(p);
  return `<button data-act="${kind}" data-id="${p.id}" class="user-row ${active ? 'active' : ''} ${p.status === 'offline' ? 'faded' : ''}" title="${esc(p.name)} · ${statuses[p.status]}">
    ${face(p, 36, true)}
    <span class="user-text"><span class="user-line">${username(p, !direct)}</span>
    <span class="activity"><span ${KumoActivity.attrs(p)}>${esc(activity || statuses[p.status])}</span></span></span>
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
      `<button class="banner sp-cover sp-${s.design || 'halo'}" ${s.design ? 'data-design' : ''} title="${esc(s.description || s.name)}" data-act="server-menu" aria-label="Menu de ${esc(s.name)}"><span>${esc(s.name)}${s.description ? '<small class="cut">' + esc(s.description) + '</small>' : ''}</span>${icon('ChevronDown', 20)}</button>`;
    KumoSpaces.sidebar(s);
  }
  const inCall = !!Voice.room;
  const vc = data.servers.flatMap((s) => s.channels).find((c) => c.id === Voice.room);
  $('#call').innerHTML = inCall
    ? `<div><strong>${icon('AudioLines', 17)} En vocal</strong><small>${esc(vc?.name)} · ${1 + Array.from(Voice.peers.values()).filter((v) => v.pc.connectionState === 'connected').length} en direct</small></div>
    ${Voice.tools()}${button('leave', 'PhoneOff', 'Quitter le vocal', '', 'danger')}`
    : Voice.joining
      ? '<small>Connexion au micro…</small>'
      : '';
  $('#account').innerHTML =
    `<button class="my-profile" data-act="member" data-id="${who}" title="Mon profil">${face(me(), 38, true)}
    <span class="user-text"><strong class="cut">${esc(me().name)}</strong><small class="cut" ${KumoActivity.attrs(me())}>${esc(KumoActivity.label(me()) || statuses[me().status])}</small></span></button>
    ${button('mic', Voice.muted || Voice.deaf ? 'MicOff' : 'Mic', Voice.muted ? 'Activer le micro' : 'Couper le micro', '', Voice.muted || Voice.deaf ? 'danger' : '', 19)}
    ${button('sound', Voice.deaf ? 'HeadphoneOff' : 'Headphones', Voice.deaf ? 'Activer le son' : 'Couper le son', '', Voice.deaf ? 'danger' : '', 19)}
    ${button('profile', 'Settings', 'Paramètres', '', '', 19)}`;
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
    document.title = 'Amis · Kumo';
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
    ${c ? (KumoGroups.isGroup() ? '<span class="kg-symbol">' + KumoGroups.symbol(server()) + '</span>' : icon(c.icon, 24)) : '<button type="button" class="peer-link" data-act="member" title="Voir le profil" data-id="' + other.id + '">' + face(other, 29, true) + '</button>'}
    <h1 class="cut">${esc(c?.name || other?.name)}</h1>
    ${c?.topic ? `<span class="subtitle cut">${esc(c.topic)}</span>` : ''}</div>
    <div class="tools">
      ${other ? privacyButton() : ''}
      ${sid && data.serverConsole?.[sid] ? button('server-console', 'Shield', 'Console du serveur') : ''}
      ${KumoGroups.isGroup() ? button('kg-settings', 'Settings', 'Paramètres du groupe') : ''}
      ${button('quiet', quiet ? 'BellOff' : 'Bell', quiet ? 'Réactiver les notifications' : 'Désactiver les notifications', '', 'bell ' + (quiet ? 'on' : ''))}
      ${button('pinned', 'Pin', 'Messages épinglés', '', 'pin ' + (panel === 'pinned' ? 'on' : ''))}
      ${c ? button('members', 'UsersRound', KumoGroups.isGroup() ? 'Membres du groupe' : 'Membres du serveur', '', 'people ' + (membersOn() ? 'on' : ''), 21) : ''}
      <button class="search" data-act="search" aria-label="Rechercher" title="Rechercher (Ctrl + K)"><span>Rechercher</span>${icon('Search', 17)}</button>
    </div>${KumoLayout.admin()}`;
  privacyBar(other);
  draft.placeholder = KumoGroups.isGroup()
    ? 'Écrire dans ' + c.name
    : c
      ? 'Envoyer un message dans #' + c.name
      : 'Envoyer un message à @' + other?.name;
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
function richText(text) {
  return text
    .split(/((?:#|@)[\p{L}\p{M}0-9_-]+|https?:\/\/[^\s]+)/gu)
    .map((part) => {
      if (part.startsWith('#')) {
        const match = channels().find((c) => c.name === part.slice(1) && c.group !== 2);
        if (match)
          return `<button class="mention" data-act="channel" data-id="${match.id}">${icon('Hash', 15)}${esc(match.name)}</button>`;
      } else if (part.startsWith('@')) {
        const match = data.people.find((p) => p.name === part.slice(1));
        if (match)
          return `<button class="mention" data-act="member" data-id="${match.id}">${esc(part)}</button>`;
      } else if (/^https?:\/\//.test(part))
        return `<a href="${esc(part)}" target="_blank" rel="noopener noreferrer">${esc(part)}</a>`;
      return esc(part);
    })
    .join('');
}
function drawMessage(m) {
  const author = person(m.author),
    ref = findMsg(m.reply),
    own = who === m.author;
  const reactions = data.settings.showReactions ? Object.entries(m.reactions) : [];
  return `<article id="msg-${m.id}" class="msg ${own ? 'own' : ''}" data-mid="${m.id}">
    ${m.reply ? `<button class="reference" data-act="goto" data-id="${m.reply}">${ref ? face(person(ref.author), 17) + username(person(ref.author)) + '<span class="cut">' + esc(ref.text || ref.image?.name) + '</span>' : 'Message supprimé'}</button>` : ''}
    <button class="profile-img" data-act="member" data-id="${author.id}" aria-label="Profil de ${esc(author.name)}">${face(author, 42)}</button>
    <div class="content">
      <div class="byline">
        <button data-act="member" data-id="${author.id}">${username(author, true)}</button>
        <time title="${dateLabel(m.time)} à ${clock(m.time)}" datetime="${new Date(m.time).toISOString()}">${clock(m.time)}</time>
        ${m.legacy ? '<small class="legacy">Non chiffré</small>' : ''}
        ${m.edited ? '<small>(modifié)</small>' : ''}
      </div>
      ${m.poll ? KumoGroups.poll(m) : m.text ? '<div class="body">' + richText(m.text) + '</div>' : ''}
      ${m.image && !data.settings.showPictures ? '<button class="secondary compact" data-act="image" data-id="' + m.id + '">' + icon('Image', 16) + esc(m.image.name || 'Afficher l’image') + '</button>' : m.image ? `<button class="picture ${m.image.url.startsWith('assets/') ? 'art' : ''}" data-act="image" data-id="${m.id}" aria-label="Agrandir l’image"><img alt="${esc(m.image.name)}" src="${m.image.url}"></button>` : ''}
      ${
        reactions.length
          ? `<div class="reactions">${reactions
              .map(
                ([emoji, people]) => `
        <button class="react ${people.includes(who) ? 'mine' : ''}" data-act="react" data-id="${m.id}" data-emoji="${esc(emoji)}" aria-pressed="${people.includes(who)}" title="${esc(people.map((id) => person(id).name).join(', '))}"><span>${esc(emoji)}</span>${people.length}</button>`,
              )
              .join('')}
        ${button('reactions', 'SmilePlus', 'Ajouter une réaction', m.id, 'react add', 17)}</div>`
          : ''
      }
    </div>
    <div class="msg-actions">
      ${button('reactions', 'SmilePlus', 'Réagir', m.id, '', 17)}
      ${button('reply', 'Reply', 'Répondre', m.id, '', 17)}
      ${button('more', 'MoreHorizontal', 'Options du message', m.id, '', 19)}
    </div>
  </article>`;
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
  let day = '',
    html =
      all.length > loaded
        ? '<button class="secondary compact history-back" data-act="history">Afficher les messages précédents</button>'
        : '';
  for (const m of messages) {
    const nextDay = dateLabel(m.time);
    if (nextDay !== day) {
      day = nextDay;
      html += `<div class="date"><span>${day}</span></div>`;
    }
    html += drawMessage(m);
  }
  if (!messages.length) {
    html = `<div class="empty"><div class="panorama">
        ${sid ? '<span class="kg-symbol">' + KumoGroups.symbol(server()) + '</span>' : icon('LockKeyhole', 40)}
        <strong class="cut">${sid ? esc(server().name) : 'Conversation privée'}</strong></div>
      ${sid ? icon(channel().icon, 34) : face(dmUser(), 68)}
      <h2>${sid ? 'Bienvenue dans ' + esc(nameOf(channel())) + ' !' : '@' + esc(dmUser().name)}</h2>
      <p>${esc(channel()?.topic) || (KumoGroups.isGroup() ? 'Seuls les membres du groupe peuvent lire et écrire ici.' : sid ? 'Envoie le premier message de ce salon.' : 'Envoie un message pour lancer la conversation.')}</p>
      ${sid && (KumoGroups.isGroup() ? server().owner === who : KumoSpacesModel.can(server(), who, 'invite')) ? '<button class="secondary" data-act="add-member">' + icon('UserRoundPlus', 17) + 'Inviter des amis</button>' : ''}
    </div>`;
  }
  const pos = timeline.scrollTop;
  $('#messages').innerHTML = html;
  if (scroll) {
    toEnd();
    for (const img of document.querySelectorAll('.picture:not(.art) img')) {
      if (!img.complete) img.addEventListener('load', toEnd, { once: true });
    }
  } else timeline.scrollTop = pos;
}
function drawComposer() {
  KumoGroups.composer();
  const target = findMsg(replyId || editId);
  $('#context').innerHTML = target
    ? `<span class="cut">${editId ? 'Modification du message' : 'Réponse à ' + esc(person(target.author).name)} · ${esc(target.text || target.image?.name)}</span>${button('cancel', 'X', 'Annuler', '', '', 16)}`
    : '';
  $('#file-preview').innerHTML = attachment
    ? `<img src="${attachment.url}" alt=""><span class="cut">${esc(attachment.name)}</span>${button('unfile', 'X', 'Retirer l’image', '', '', 16)}`
    : '';
  $('.attach').disabled = !!editId;
  draft.required = !attachment && !(editId && target?.image);
  autoSize();
  KumoSpaces.composer();
}
function autoSize() {
  draft.style.height = 'auto';
  draft.style.height = Math.min(136, draft.scrollHeight) + 'px';
}
function render(scroll = false) {
  KumoActivity.sync();
  KumoSettings.sync();
  drawSidebar();
  drawHeader();
  drawComposer();
  drawMessages(scroll);
  drawTyping();
}
function clearContext() {
  editId = replyId = attachment = null;
  selectingImage++;
  draft.value = drafts[profileKey(cid)] || '';
  drawComposer();
}
function go(s, c) {
  const entering = s && sid !== s;
  KumoCelebrate.dismiss();
  KumoActivity.close();
  if (!editId) drafts[profileKey(cid)] = draft.value;
  setTyping(false);
  sid = s;
  cid = c;
  if (sid) recent[sid] = cid;
  if (!sid) recent[profileKey('dm')] = cid;
  markRead(cid);
  for (const [k, v] of Object.entries({ server: sid, channel: cid, recent })) temp.set(k, v);
  clearContext();
  hideDrawers();
  closePop();
  render(true);
  if (entering && !KumoGroups.isGroup()) KumoThemes.enterServer();
  if (!sid && !home() && cryptoDM.status(cid).ask && !dialog.open) conversationChoice(cid);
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
  const text = draft.value.trim(),
    editing = findMsg(editId),
    active = cid;
  if (sending || (!text && !attachment && !editing?.image)) return;
  const op = editing
    ? { type: 'edit', id: editId, text }
    : { type: 'post', text, image: attachment, channel: cid, reply: replyId };
  if (!sid && !editing?.box) {
    const mode = cryptoDM.status(cid);
    if (!mode.ready) return privateSettings(cid);
    if (mode.plain) op.plainId = mode.plainId;
  }
  sending = true;
  const sent = await commit(op);
  sending = false;
  if (sent && active === cid) {
    if (!editing && text === '/sana') KumoCelebrate.play();
    if (!editing && text === draft.value.trim()) delete drafts[profileKey(cid)];
    else if (!editing) drafts[profileKey(cid)] = draft.value;
    markRead(cid);
    clearContext();
    setTyping(false);
    drawMessages(!editing || atEnd());
    drawSidebar();
    draft.focus();
  }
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
  const names = [...typists.values()]
    .filter((t) => t.cid === cid && t.who !== who && person(t.who))
    .map((t) => person(t.who).name);
  $('#typing').textContent = names.length
    ? names.join(', ') + (names.length === 1 ? ' écrit…' : ' écrivent…')
    : '';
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
  return `<button class="option ${cls}" data-act="${act}" data-id="${id}">${icon(glyph, 18)}${esc(label)}</button>`;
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
function emojiMenu(target, id) {
  const sections = recentEmojis.length ? [['Récents', recentEmojis], ...emojiSections] : emojiSections;
  const grid = (list) =>
    list
      .map(
        (emoji) =>
          `<button data-act="${id ? 'react' : 'insert'}" data-id="${id}" data-emoji="${emoji}">${emoji}</button>`,
      )
      .join('');
  popup(
    target,
    `<h3>${id ? 'Ajouter une réaction' : 'Émojis'}</h3>
      <div class="emoji-tabs">${sections.map(([name, list], i) => `<button aria-label="${name}" title="${name}" aria-pressed="${!i}">${list[0]}</button>`).join('')}</div>
      <div class="emoji-name">${sections[0][0]}</div>
      <div class="emoji-grid scroll">${grid(sections[0][1])}</div>
      ${id || editId || !KumoSpaces.allowed('attach') ? '' : '<button class="emoji-gif option" data-act="gif"><b>GIF</b>Importer un GIF <small>3 Mo</small></button>'}`,
    'emoji-menu',
    true,
  );
  const tabs = pop.querySelectorAll('.emoji-tabs button');
  tabs.forEach(
    (tab, i) =>
      (tab.onclick = () => {
        tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === tab)));
        pop.querySelector('.emoji-name').textContent = sections[i][0];
        const pane = pop.querySelector('.emoji-grid');
        pane.innerHTML = grid(sections[i][1]);
        pane.scrollTop = 0;
      }),
  );
}
function results(items, empty) {
  return items.length
    ? items
        .slice(0, 100)
        .map((m) => {
          const room = channels().find((c) => c.id === m.channel),
            p = person(m.author);
          return `<button class="result" data-act="result" data-id="${m.id}"><span class="byline">
      ${face(p, 23)}${username(p)}<small class="cut">${room ? esc(nameOf(room)) : ''}</small><time>${clock(m.time)}</time></span>
      <span class="snippet">${esc(m.text || m.image?.name)}</span></button>`;
        })
        .join('')
    : '<p class="hint">' + esc(empty) + '</p>';
}
function searchResults() {
  const clean = (s) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const lookup = clean(query).trim();
  const ids = sid ? channels().map((c) => c.id) : [cid];
  const items = data.messages
    .filter(
      (m) =>
        ids.includes(m.channel) &&
        clean([m.text, m.image?.name, person(m.author).name].join(' ')).includes(lookup),
    )
    .reverse();
  $('#results').innerHTML = results(items, 'Aucun message trouvé.');
}
function modal(title, body, cls = '') {
  closePop();
  dialog.className = cls;
  dialog.innerHTML = `<div class="modal-head"><h2>${esc(title)}</h2>${button('close', 'X', 'Fermer')}</div>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (cls !== 'pf-modal') dialog.querySelector('input:not([type=hidden],[type=radio]),select')?.focus();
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
      <small>${s.members.includes(who) ? 'Ouvrir' : 'Rejoindre'}</small></button>`,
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
function voicePrompt(c) {
  if (!window.isSecureContext) return notify('Le vocal nécessite l’application ou une connexion HTTPS.');
  if (Voice.room === c.id) return;
  modal(
    'Rejoindre « ' + c.name + ' »',
    `
    <p class="hint">Autorise le micro pour discuter avec les membres de ce salon.</p>
    <div class="form-actions"><button class="secondary" data-act="close">Annuler</button>
    <button class="primary" data-act="connect" data-id="${c.id}">${icon('Headphones', 17)}Rejoindre</button></div>`,
  );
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
  if (
    emoji &&
    (act === 'insert' || act === 'react') &&
    emojiSections.some(([, list]) => list.includes(emoji))
  ) {
    const index = recentEmojis.indexOf(emoji);
    if (index !== -1) recentEmojis.splice(index, 1);
    recentEmojis.unshift(emoji);
    if (recentEmojis.length > 28) recentEmojis.pop();
  }
  if (act.startsWith('kf-')) return KumoFriends.action(target);
  if (act.startsWith('kg-')) return KumoGroups.action(target);
  const other = person(Number(id));
  const m = findMsg(id);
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
      if (data.moderation) KumoSettings.terminal();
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
        (KumoSpacesModel.can(server(), who, 'admin')
          ? option('add-channel', 'Plus', 'Créer un salon', '1') +
            option('add-category', 'Plus', 'Créer une catégorie')
          : '') +
          (KumoSpacesModel.can(server(), who, 'invite')
            ? option('add-member', 'UserRoundPlus', 'Ajouter un membre')
            : '') +
          option('kg-settings', 'Settings', 'Paramètres du serveur') +
          option('mark', 'CheckCheck', 'Tout marquer comme lu') +
          option('browse', 'Compass', 'Explorer les serveurs'),
      );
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
      KumoSpaces.editCategory();
      break;
    case 'add-channel':
      KumoSpaces.editChannel(null, id);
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
        `<p class="hint">La conversation avec ${esc(other.name)} restera masquée jusqu’à ce que vous soyez à nouveau amis.</p><div class="form-actions"><button data-act="close" class="secondary">Annuler</button><button class="primary" data-act="remove-friend" data-id="${id}">Retirer</button></div>`,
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
        notify(other.name + ' a rejoint le serveur.');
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
      notify(
        Voice.muted ? 'Micro coupé' : Voice.room ? 'Micro actif' : 'Micro activé pour le prochain appel',
      );
      break;
    case 'sound':
      if (Voice.locked('sound')) break;
      Voice.deaf = !Voice.deaf;
      Voice.update();
      notify(Voice.deaf ? 'Son et micro coupés' : 'Son activé');
      break;
    case 'voice':
      voicePrompt(channels().find((c) => c.id === id));
      break;
    case 'connect':
      dialog.close();
      await Voice.join(id, who);
      break;
    case 'leave':
      Voice.stop();
      break;
    case 'quiet': {
      const key = profileKey(cid);
      muted[key] = !muted[key];
      temp.set('muted', muted);
      drawHeader();
      drawSidebar();
      notify(muted[key] ? 'Notifications désactivées pour cette discussion.' : 'Notifications réactivées.');
      break;
    }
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
      query = '';
      modal(
        sid ? 'Rechercher dans ' + server().name : 'Rechercher dans la conversation',
        '<div class="filter">' +
          icon('Search', 19) +
          '<input type="search" aria-label="Rechercher un message" id="query" placeholder="Message ou pseudo…" autocomplete="off"></div><div id="results"></div>',
        'search-modal',
      );
      $('#query').addEventListener('input', (ev) => {
        query = ev.target.value;
        searchResults();
      });
      searchResults();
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
      modal(
        m.image.name,
        `<img src="${m.image.url}" alt="${esc(m.image.name)}"><a class="download" href="${m.image.url}" download="${esc(m.image.url.startsWith('assets/') ? 'coucher-de-soleil.webp' : m.image.name)}">${icon('Download', 16)}Télécharger</a>`,
        'lightbox',
      );
      break;
    case 'emoji':
    case 'reactions':
      emojiMenu(target, id);
      break;
    case 'gif': {
      if (editId || !KumoSpaces.allowed('attach')) return;
      const picker = document.createElement('input');
      const room = cid;
      picker.type = 'file';
      picker.accept = 'image/gif';
      picker.onchange = () => {
        if (room !== cid || !picker.files.length) return;
        if (picker.files[0].type !== 'image/gif') return notify('Choisis un fichier GIF.');
        attach(picker.files[0]);
      };
      picker.click();
      break;
    }
    case 'insert':
      if (draft.value.length + emoji.length - (draft.selectionEnd - draft.selectionStart) > draft.maxLength)
        return notify('Ton message atteint la limite de caractères.');
      draft.focus();
      draft.setRangeText(emoji, draft.selectionStart, draft.selectionEnd, 'end');
      draft.dispatchEvent(new Event('input', { bubbles: true }));
      break;
    case 'react':
      await updateMessage({ type: 'react', id, emoji });
      break;
    case 'more':
      popup(
        target,
        (KumoSpaces.allowed('write') ? option('reply', 'Reply', 'Répondre', id) : '') +
          (KumoSpaces.allowed('pin')
            ? option('pin', m.pinned ? 'PinOff' : 'Pin', m.pinned ? 'Désépingler' : 'Épingler', id)
            : '') +
          (m.text && !m.locked ? option('copy', 'Copy', 'Copier le texte', id) : '') +
          (m.author !== who && sid && (me().admin || KumoSpacesModel.can(server(), who, 'moderate'))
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
  attach(e.target.files[0]);
  e.target.value = '';
});
draft.addEventListener('paste', (e) => {
  if (e.clipboardData.files.length) {
    e.preventDefault();
    attach(e.clipboardData.files[0]);
  }
});
$('#chat').addEventListener('dragover', (e) => e.preventDefault());
$('#chat').addEventListener('drop', (e) => {
  e.preventDefault();
  attach(e.dataTransfer.files[0]);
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
  if (e.key === 'ArrowUp' && !draft.value && !attachment && !replyId && !editId) {
    const previous = msgs().findLast((m) => m.author === who && !m.poll && !m.locked);
    if (previous) {
      e.preventDefault();
      startReply(previous.id, true);
    }
  }
});
document.addEventListener('keydown', (e) => {
  if (!data || document.querySelector('dialog[open]')) return;
  if (!home() && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('.search').click();
  }
  if (e.key === 'Escape') {
    if (!pop.hidden) closePop();
    else if (app.matches('.left-open,.right-open')) hideDrawers();
    else if (editId || replyId) $('#context button')?.click();
    else if (attachment) $('#file-preview button')?.click();
  }
});
timeline.addEventListener('scroll', () => {
  if (pop.hidden === false) closePop();
  $('#jump').innerHTML =
    timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop > 240
      ? '<button data-act="bottom">Derniers messages ' + icon('ArrowDown', 15) + '</button>'
      : '';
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
KumoStore.on(async (msg) => {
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
  if (msg.type === 'refresh') {
    try {
      const next = await KumoStore.state();
      if (next.revision < data.revision) return;
      if (next.revision === data.revision) {
        if (msg.presence) {
          data = next;
          KumoActivity.sync();
          drawSidebar();
          drawHeader();
        }
        return;
      }
      const previousIncoming = incoming().length;
      const scroll = atEnd(),
        last = next.messages.at(-1);
      const fresh = last && !findMsg(last.id);
      const celebrate = next.messages
        .slice(-12)
        .some(
          (m) =>
            m.channel === cid &&
            m.text === '/sana' &&
            !m.edited &&
            m.author !== who &&
            !next.settings.blocked.includes(m.author) &&
            !findMsg(m.id) &&
            m.time >= Date.now() - 12000,
        );
      data = next;
      if (KumoGroups.reconcile()) return;
      if (!home() && !sid && !allDms().some((p) => dm(who, p.id) === cid)) {
        dialog.close();
        go('', 'friends');
        return;
      }
      if (data.settings.friendAlerts && incoming().length > previousIncoming)
        notify('Nouvelle demande d’ami.');
      if (
        data.settings.notifications &&
        !data.settings.blocked.includes(last?.author) &&
        fresh &&
        last.channel !== cid &&
        last.author !== who &&
        !muted[profileKey(last.channel)] &&
        me().status !== 'busy'
      ) {
        const c = data.servers
          .filter((s) => s.members.includes(who))
          .flatMap((s) => s.channels)
          .find((c) => c.id === last.channel);
        if (data.settings.sounds) KumoSettings.tone();
        if (c || last.channel === dm(who, last.author))
          notify(
            person(last.author).name +
              (c ? ' dans ' + nameOf(c) : ' en privé') +
              ' · ' +
              (!data.settings.previews
                ? 'Nouveau message'
                : last.encrypted
                  ? 'Message chiffré'
                  : (last.text || 'Image').slice(0, 60)),
          );
      }
      markRead(cid);
      if ((editId || replyId) && !findMsg(editId || replyId)) clearContext();
      render(scroll);
      if (celebrate) KumoCelebrate.play();
      if (dialog.open && $('#query')) searchResults();
    } catch {
      notify('Synchronisation interrompue.');
    }
  }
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
