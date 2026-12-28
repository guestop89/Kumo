'use strict';

const KumoFriends = (() => {
  const clean = (value) =>
    String(value || '')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .trim()
      .toLowerCase();
  const names = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
  const sortByName = (a, b) => names.compare(a.name, b.name);
  const online = (p) => p.status !== 'offline';
  const subtitle = (p) => (online(p) && KumoActivity.label(p)) || T(statuses[p.status] || 'Hors ligne');
  const blocked = (id) => data.settings?.blocked?.includes(id) || false;
  const starred = (id) => data.settings?.favorites?.includes(id) || false;
  const count = (n) => (n ? `<span class="count">${n > 99 ? '99+' : n}</span>` : '');
  const menuButton = (act, glyph, label, id, extra = '') =>
    button(act, glyph, label, id, 'kf-btn ' + extra, 18);
  const fold = new Set();
  const previous = new WeakMap();
  let current,
    spoken,
    previousTab,
    favoritesOnly = false,
    unreadOnly = false;

  function reset() {
    // Le cadre fixe de la page est reconstruit aussi au changement de langue.
    if (current === who && spoken === KumoI18n.code) return;
    current = who;
    spoken = KumoI18n.code;
    previousTab = null;
    favoritesOnly = unreadOnly = false;
    fold.clear();
    $('#friends').replaceChildren();
    $('#server').replaceChildren();
  }

  // Les mises à jour de présence ne doivent ni fermer le clavier ni déplacer la sélection.
  function content(el, markup) {
    const memo = previous.get(el);
    if (memo?.markup === markup && el.firstElementChild === memo.first) return;
    const active = el.contains(document.activeElement) ? document.activeElement.dataset : null;
    el.innerHTML = markup;
    previous.set(el, { markup, first: el.firstElementChild });
    if (active) {
      const match = [...el.querySelectorAll('button')].find(
        (b) => b.dataset.act === active.act && b.dataset.id === active.id,
      );
      match?.focus({ preventScroll: true });
    }
  }

  function search(id, label, placeholder) {
    return `<div class="kf-search">
      ${icon('Search', 17)}
      <input id="${id}" type="search" aria-label="${label}" placeholder="${placeholder}" autocomplete="off" spellcheck="false" maxlength="64">
    </div>`;
  }

  function header() {
    return `${button('left', 'Menu', 'Afficher les conversations', '', 'open-nav', 23)}
      <div class="topic kf-title">${icon('UsersRound', 22)}<h1>Amis</h1></div>
      <button class="secondary compact kf-group-create" data-act="kg-new" aria-label="Créer un groupe" title="Créer un groupe">${icon('MessagesSquare', 18)}<span>Créer un groupe</span></button>
      <button class="primary compact kf-add" data-act="add-friend">${icon('UserRoundPlus', 17)}Ajouter un ami</button>`;
  }

  function sidebar() {
    reset();
    if (!$('#kf-side-search')) {
      $('#server').innerHTML = `
        <div class="dm-title kf-brand"><img src="assets/kumo.svg" width="30" height="30" alt="">Kumo
          ${button('profile', 'Settings', 'Paramètres', '', 'kf-settings', 18)}
        </div>
        <div class="kf-shortcuts">
          <div class="kf-filter">
            ${search('kf-side-search', 'Chercher un ami ou un groupe', 'Chercher…')}
            ${button('kf-unread', 'ListFilter', 'Conversations non lues', '', 'kf-unread', 19)}
          </div>
          <button class="channel" id="kf-inbox" data-act="inbox">${icon('UsersRound', 19)}<span class="cut">Amis</span><span id="kf-requests"></span></button>
        </div>`;
      $('#channels').scrollTop = 0;
    }
    const inbox = $('#kf-inbox');
    inbox.classList.toggle('active', home() && !KumoActivity.active);
    inbox.setAttribute('aria-pressed', String(home() && !KumoActivity.active));
    $('#kf-requests').innerHTML = count(incoming().length);
    sideList();
  }

  function lastActivity() {
    // Une seule lecture de l'historique pour trier les fils et compter les messages non lus.
    // Les extraits de messages privés ne sont jamais affichés dans la navigation.
    const activity = new Map();
    for (const m of data.messages) {
      let item = activity.get(m.channel);
      if (!item) {
        const key = profileKey(m.channel);
        item = { time: 0, unread: 0, muted: !!muted[key], seen: seenAt(m.channel) };
        activity.set(m.channel, item);
      }
      item.time = Math.max(item.time, m.time);
      if (!item.muted && m.channel !== cid && m.author !== who && m.time > item.seen) item.unread++;
    }
    return activity;
  }

  function sideList() {
    const query = clean($('#kf-side-search').value);
    const filter = $('.kf-unread');
    filter.setAttribute('aria-pressed', String(unreadOnly));
    filter.title = T(unreadOnly ? 'Voir toutes les conversations' : 'Conversations non lues');
    const hot = lastActivity();
    const rows = { stars: [], groups: [], direct: [] };
    function add(kind, id, name, channel, avatar, description) {
      const info = hot.get(channel) || { time: 0, unread: 0, muted: !!muted[profileKey(channel)] };
      if ((unreadOnly && !info.unread) || (query && !clean(name).includes(query))) return;
      rows[kind].push({ id, name, channel, avatar, description, ...info });
    }
    for (const p of allDms()) {
      add(starred(p.id) ? 'stars' : 'direct', p.id, p.name, dm(who, p.id), face(p, 34, true), subtitle(p));
    }
    for (const s of data.servers.filter(KumoGroups.isGroup)) {
      add(
        'groups',
        s.id,
        s.name,
        s.channels[0].id,
        `<span class="kg-symbol">${KumoGroups.symbol(s)}</span>`,
        TR(s.members.length > 1 ? '{n} membres' : '{n} membre', { n: s.members.length }),
      );
    }
    const filtering = query || unreadOnly;
    const section = (kind, title, action = '') => {
      const list = rows[kind];
      if (!list.length && (kind === 'stars' || filtering)) return '';
      const closed = !filtering && fold.has(kind);
      const n = list.reduce((total, row) => total + row.unread, 0);
      const label = `${kind === 'stars' ? icon('Star', 13) : ''}${title}${closed && n ? count(n) : ''}`;
      const toggle =
        filtering || !list.length
          ? `<span>${label}</span>`
          : `<button data-act="kf-fold" data-id="${kind}" aria-expanded="${!closed}">${icon(closed ? 'ChevronRight' : 'ChevronDown', 14)}${label}</button>`;
      const heading = `<div class="category kf-section-title">${toggle}${list.length && !filtering ? action : ''}</div>`;
      if (closed) return heading;
      if (!list.length) {
        if (kind === 'groups')
          return (
            heading +
            `<button class="channel kg-new kf-empty-action" data-act="kg-new">${icon('Plus', 17)}Créer un groupe</button>`
          );
        if (rows.stars.length) return '';
        return (
          heading +
          `<button class="channel kf-empty-action" data-act="add-friend">${icon('UserRoundPlus', 17)}Ajouter un ami</button>`
        );
      }
      list.sort((a, b) => Number(!!b.unread) - Number(!!a.unread) || b.time - a.time || sortByName(a, b));
      return (
        heading +
        list
          .map((item) => {
            const active = item.channel === cid;
            const trailing = item.unread
              ? count(item.unread)
              : item.muted
                ? icon('BellOff', 14)
                : item.time
                  ? `<time title="${dateLabel(item.time)} · ${clock(item.time)}">${dayTime(item.time)}</time>`
                  : '';
            const badge = kind === 'groups' ? KumoMessages.badge(item.channel) : '';
            return `<button class="user-row kf-thread ${active ? 'active' : ''} ${kind === 'groups' ? 'kg-group' : ''}"
            aria-pressed="${active}" data-act="${kind === 'groups' ? 'kg-open' : 'dm'}" data-id="${esc(item.id)}" title="${esc(item.name)} · ${esc(item.description)}">
          ${item.avatar}<span class="user-text"><strong class="cut">${esc(item.name)}${kind === 'groups' ? '' : KumoNotif.slot(item.id)}</strong><small class="cut" ${kind === 'groups' ? '' : KumoActivity.attrs(person(item.id))}>${esc(item.description)}</small></span>${badge}${trailing}
        </button>`;
          })
          .join('')
      );
    };
    const html =
      section('stars', 'Favoris') +
      section('groups', 'Groupes', button('kg-new', 'Plus', 'Créer un groupe', '', '', 17)) +
      section('direct', 'Messages privés', button('add-friend', 'Plus', 'Ajouter un ami', '', '', 17));
    content(
      $('#channels'),
      `<div class="kf-threads">${
        html ||
        `<div class="kf-side-empty">
      ${unreadOnly && !query ? 'Tout est lu.' : 'Aucune conversation trouvée.'}
      <button class="link" data-act="kf-clear-side">Tout afficher</button></div>`
      }</div>`,
    );
  }

  function dayTime(t) {
    const d = new Date(t);
    return d.toDateString() === new Date().toDateString()
      ? clock(t)
      : d.toLocaleDateString(KumoBadges.locale(), { day: '2-digit', month: '2-digit' });
  }

  function favoriteButton(p) {
    const active = starred(p.id);
    return `<button type="button" class="icon kf-btn kf-star" data-act="kf-favorite" data-id="${p.id}" aria-pressed="${active}"
       aria-label="${active ? 'Retirer des favoris' : 'Ajouter aux favoris'}" title="${active ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${icon('Star', 18)}</button>`;
  }

  function buttons(p, inList = false) {
    if (!p || p.id === who) return '';
    const r = relation(p.id);
    const block = menuButton('kf-block', 'Shield', 'Bloquer', p.id);
    let actions;
    if (blocked(p.id))
      actions = `<button class="secondary compact kf-unblock" data-act="kf-unblock" data-id="${p.id}">Débloquer</button>`;
    else if (r?.accepted) {
      actions =
        menuButton('dm', 'MessageCircle', 'Envoyer un message', p.id, 'kf-dm') +
        favoriteButton(p) +
        (inList
          ? menuButton('kf-more', 'MoreHorizontal', 'Autres actions', p.id)
          : menuButton('unfriend', 'UserRoundMinus', 'Retirer des amis', p.id) + block);
    } else {
      if (!r)
        actions = `<button class="primary compact" data-act="request-profile" data-id="${p.id}">${icon('UserRoundPlus', 17)}Ajouter en ami</button>`;
      else if (r.to === who)
        actions =
          `<button class="primary compact kf-accept" title="Accepter" aria-label="Accepter" data-act="accept" data-id="${p.id}">${icon('Check', 17)}<span>Accepter</span></button>` +
          menuButton('decline', 'X', 'Refuser', p.id);
      else
        actions = `<button class="secondary compact" data-act="cancel-request" data-id="${p.id}">Annuler</button>`;
      if (!inList) actions += block;
    }
    return '<div class="kf-row-actions">' + actions + '</div>';
  }

  function draw() {
    if (KumoActivity.active && home()) return KumoActivity.draw();
    reset();
    if (!$('#kf-main-search')) {
      $('#friends').innerHTML = `<div class="friends-in kf-home">
        <div class="kf-filters">
          <nav class="kf-tabs" aria-label="Filtres des amis"></nav>
          <div class="kf-requests-kind" role="group" aria-label="Type de demande" hidden></div>
          <div class="kf-toolbar">
            ${search('kf-main-search', 'Chercher dans la liste', 'Rechercher par pseudo…')}
            <button class="secondary compact kf-stars-only" data-act="kf-stars" aria-label="Filtrer les favoris" title="Filtrer les favoris">${icon('Star', 17)}<span>Favoris</span></button>
          </div>
        </div>
        ${
          KumoStore.online
            ? `<button type="button" class="kumo-online" data-copy-friend>${icon('Copy', 17)} Copier mon lien d’ami</button>`
            : desktop
              ? '<button type="button" class="kumo-online" data-switch-mode>Se connecter en ligne</button>'
              : ''
        }
        <div id="kf-results"></div>
        ${desktop && !KumoStore.online && !!data.moderation ? `<button class="sharing" data-act="network">${icon('RadioTower', 17)}Partage sur le réseau local</button>` : ''}
      </div>`;
    }
    if (previousTab !== friendTab) {
      $('#kf-main-search').value = '';
      $('#friends').scrollTop = 0;
      previousTab = friendTab;
      favoritesOnly = false;
    }
    mainList();
  }

  function mainList() {
    const people = allDms();
    const received = incoming()
      .map((r) => person(r.from))
      .filter(Boolean);
    const sent = data.relationships
      .filter((r) => !r.accepted && r.from === who)
      .map((r) => person(r.to))
      .filter(Boolean);
    const lists = {
      all: people,
      online: people.filter(online),
      pending: received,
      sent,
      blocked: (data.settings?.blocked || []).map(person).filter(Boolean),
    };
    const request = friendTab === 'pending' || friendTab === 'sent';
    const friends = friendTab === 'all' || friendTab === 'online';
    const tab = (
      id,
      name,
      total,
      active = friendTab === id,
    ) => `<button type="button" data-act="friend-tab" data-id="${id}" aria-pressed="${active}">
       ${name}${total ? `<span class="kf-total">${total}</span>` : ''}</button>`;
    content(
      $('.kf-tabs'),
      tab('all', 'Tous', people.length) +
        tab('online', 'En ligne', lists.online.length) +
        tab(
          received.length || !sent.length ? 'pending' : 'sent',
          'Demandes',
          received.length + sent.length,
          request,
        ) +
        tab('blocked', 'Bloqués', lists.blocked.length),
    );
    const sub = $('.kf-requests-kind');
    sub.hidden = !request;
    if (request)
      content(sub, tab('pending', 'Reçues', received.length) + tab('sent', 'Envoyées', sent.length));
    const query = clean($('#kf-main-search').value);
    const list = lists[friendTab] || people;
    const star = $('.kf-stars-only');
    star.hidden = !friends;
    star.setAttribute('aria-pressed', String(favoritesOnly));
    $('.kf-toolbar').hidden = !list.length && !query && !favoritesOnly;
    const result = list.filter(
      (p) => (!favoritesOnly || starred(p.id)) && (!query || clean(p.name).includes(query)),
    );
    result.sort(
      (a, b) =>
        Number(starred(b.id)) - Number(starred(a.id)) ||
        Number(online(b)) - Number(online(a)) ||
        sortByName(a, b),
    );
    const row = (p) => {
      const label = request
        ? friendTab === 'sent'
          ? T('Demande envoyée')
          : T('Demande reçue')
        : friends
          ? subtitle(p)
          : T('Compte bloqué');
      return `<div class="friend-row kf-row" role="group" aria-label="${esc(p.name)}">
        <button class="friend-bio" data-act="member" data-id="${p.id}" title="${esc(TR('Voir le profil de {nom}', { nom: p.name }))}">
          ${face(p, 42, friends)}<span class="user-text">
            <span class="user-line">${username(p)}${friends ? KumoProfile.pill(p) : ''}</span><small class="cut" ${friends ? KumoActivity.attrs(p) : ''}>${esc(label)}</small>
          </span>
        </button>
        ${buttons(p, true)}
      </div>`;
    };
    const section = (title, rows) =>
      rows.length
        ? `<section class="kf-section"><h2>${title} <span>${rows.length}</span></h2>${rows.map(row).join('')}</section>`
        : '';
    let html;
    if (!result.length) html = empty(query, people.length);
    else if (friends) {
      const normal = result.filter((p) => !starred(p.id));
      html =
        section(
          'Favoris',
          result.filter((p) => starred(p.id)),
        ) +
        section('En ligne', normal.filter(online)) +
        section(
          'Hors ligne',
          normal.filter((p) => !online(p)),
        );
    } else html = result.map(row).join('');
    content($('#kf-results'), html);
  }

  function empty(query, total) {
    if (friendTab === 'all' && !total && !query && !favoritesOnly) {
      return `<section class="first kf-welcome">
        <div class="kf-hero"><div class="night-view">${me().banner ? '<img class="welcome-cover" src="' + esc(me().banner) + '" alt="">' : ''}
            <button type="button" class="kf-custom" data-act="custom-profile">${icon('Pencil', 15)} Personnaliser</button>
          </div>
          <button class="kf-portrait" data-act="member" data-id="${who}" title="Voir mon profil" aria-label="Voir mon profil">${face(me(), 66)}</button>
        </div>
        <h2>${esc(TR('Bienvenue, {nom} !', { nom: me().name }))}</h2>
        <p>Envoie une demande d’ami pour démarrer une conversation.</p>
        <form id="kf-quick">
          ${icon('AtSign', 18)}
          <input required maxlength="25" aria-label="Pseudo exact de ton ami" placeholder="Pseudo de ton ami" autocomplete="off" autocapitalize="off" spellcheck="false">
          <button type="submit" class="primary" aria-label="Envoyer une demande d’ami" title="Envoyer une demande d’ami">${icon('SendHorizontal', 18)}<span>Envoyer</span></button>
        </form>
        <div class="home-actions">
          <button class="secondary" data-act="server" data-id="home-${who}">${icon('Orbit', 18)}Mon espace</button>
        </div>
      </section>`;
    }
    const [glyph, title, detail] = query
      ? ['Search', 'Aucun résultat', 'Essaie un autre pseudo.']
      : favoritesOnly
        ? ['Star', 'Aucun favori ici', 'Utilise l’étoile à côté d’un ami pour le retrouver plus vite.']
        : {
            online: ['UsersRound', 'Aucun ami en ligne', 'Tu peux aussi écrire à un ami hors ligne.'],
            pending: ['Inbox', 'Aucune demande reçue', 'Les invitations de tes amis apparaîtront ici.'],
            sent: ['Mail', 'Aucune demande envoyée', 'Tes demandes en attente apparaîtront ici.'],
            blocked: ['Shield', 'Aucun compte bloqué', 'Les comptes que tu bloques apparaîtront ici.'],
          }[friendTab] || ['UsersRound', 'Aucun ami', 'Ajoute un ami avec son pseudo.'];
    const action =
      query || favoritesOnly
        ? '<button class="link" data-act="kf-clear">Effacer les filtres</button>'
        : friendTab === 'online'
          ? '<button class="link" data-act="friend-tab" data-id="all">Voir tous mes amis</button>'
          : '';
    return `<section class="kf-blank">${icon(glyph, 34)}<h2>${title}</h2><p>${detail}</p>${action}</section>`;
  }

  async function action(target) {
    const { act, id } = target.dataset;
    const p = person(Number(id));
    switch (act) {
      case 'kf-fold':
        if (fold.has(id)) fold.delete(id);
        else fold.add(id);
        sideList();
        break;
      case 'kf-clear-side':
        $('#kf-side-search').value = '';
        unreadOnly = false;
        sideList();
        break;
      case 'kf-unread':
        unreadOnly = !unreadOnly;
        sideList();
        break;
      case 'kf-stars':
        favoritesOnly = !favoritesOnly;
        $('#friends').scrollTop = 0;
        mainList();
        break;
      case 'kf-clear':
        $('#kf-main-search').value = '';
        favoritesOnly = false;
        mainList();
        break;
      case 'kf-more':
        if (p)
          popup(
            target,
            option('member', 'UserRound', 'Voir le profil', p.id) +
              option('unfriend', 'UserRoundMinus', 'Retirer des amis', p.id) +
              option('kf-block', 'Shield', 'Bloquer', p.id, 'danger'),
            'kf-more',
            true,
          );
        break;
      case 'kf-favorite': {
        if (!p || !relation(p.id)?.accepted) return;
        const favorite = !starred(p.id);
        target.disabled = true;
        const ok = await commit({ type: 'favorite', member: p.id, favorite });
        target.disabled = false;
        if (!ok) return;
        if (favorite) fold.delete('stars');
        else fold.delete('direct');
        drawSidebar();
        if (home()) draw();
        if (dialog.open && dialog.contains(target)) target.outerHTML = favoriteButton(p);
        break;
      }
      case 'kf-block':
        if (!p || blocked(p.id)) return;
        modal(
          TR('Bloquer {nom} ?', { nom: p.name }),
          `<p class="hint">${esc(relation(p.id)?.accepted ? TR('Cette action retire {nom} de tes amis et masque votre conversation privée.', { nom: p.name }) : T('Ce compte ne pourra plus t’envoyer de demande d’ami.'))} ${esc(T('Tu pourras le débloquer dans l’onglet Bloqués.'))}</p>
          <p id="form-error" role="alert"></p>
          <div class="form-actions"><button class="secondary" data-act="close">Annuler</button>
          <button class="primary" data-act="kf-confirm-block" data-id="${p.id}">Bloquer</button></div>`,
        );
        break;
      case 'kf-confirm-block':
      case 'kf-unblock': {
        if (!p || p.id === who) return;
        const block = act === 'kf-confirm-block';
        target.disabled = true;
        const ok = await commit({ type: 'block', member: p.id, blocked: block });
        target.disabled = false;
        if (!ok) return;
        if (dialog.contains(target)) dialog.close();
        if (!sid && cid === dm(who, p.id)) {
          friendTab = 'all';
          go('', 'friends');
        } else render();
        notify(block ? 'Compte bloqué.' : 'Compte débloqué.');
        break;
      }
    }
  }

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'kf-quick') return;
    e.preventDefault();
    const form = e.target;
    const input = form.querySelector('input'),
      submit = form.querySelector('button');
    const name = input.value.trim().replace(/^@/, '');
    if (submit.disabled) return;
    if (!name) {
      input.focus();
      return notify('Indique le pseudo de ton ami.');
    }
    submit.disabled = true;
    const ok = await commit({ type: 'request', name });
    submit.disabled = false;
    if (!ok) return;
    if (home() && form.isConnected) friendTab = 'sent';
    render();
    notify('Demande envoyée.');
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'kf-main-search') {
      $('#friends').scrollTop = 0;
      mainList();
    }
    if (e.target.id === 'kf-side-search') {
      $('#channels').scrollTop = 0;
      sideList();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('app').hidden || document.querySelector('dialog[open]') || e.isComposing)
      return;
    const side = e.target.id === 'kf-side-search';
    const main = e.target.id === 'kf-main-search';
    if (!KumoActivity.active && home() && KumoShortcuts.is('search', e)) {
      const input =
        app.classList.contains('left-open') || ($('.kf-toolbar')?.hidden && !mobile.matches)
          ? $('#kf-side-search')
          : $('#kf-main-search');
      if (input?.getClientRects().length) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    }
    if (!side && !main) return;
    if (e.key === 'Escape' && e.target.value) {
      e.preventDefault();
      e.stopImmediatePropagation();
      e.target.value = '';
      if (side) sideList();
      else mainList();
    }
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      const first = side ? $('.kf-thread') : $('#kf-results .kf-dm') || $('#kf-results .friend-bio');
      if (!first) return;
      e.preventDefault();
      if (e.key === 'Enter') first.click();
      else first.focus();
    }
  });

  document.getElementById('friends').addEventListener('scroll', (e) => {
    const list = e.currentTarget;
    list.classList.toggle('kf-scrolled', list.scrollTop > 0);
    if (anchor?.closest('.kf-row')) closePop();
  });

  return { header, sidebar, draw, buttons, action };
})();
