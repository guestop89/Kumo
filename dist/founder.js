'use strict';
// Panneau du fondateur, et sa version limitée pour les modérateurs. Le serveur revalide tout.
const KumoFounder = (() => {
  const { btn, iconBtn, set, row, open: link, toggle, select, empty, search, portrait, code, when, day } = KumoPage;
  const full = () => !!data?.moderation;
  const info = () => data?.moderation || data?.staff;
  const member = (id) => info().members.find((p) => p.id === Number(id));
  const space = (id) => info().spaces.find((s) => s.id === id);
  const nameOf = (id) => member(id)?.name || T('Ancien membre');
  const suspended = (p) => p.until > Date.now();
  const op = (action, fields = {}) => ({ type: 'moderate', action, ...fields });
  const shownRows = 80;
  const durations = [
    ['10', '10 min'],
    ['60', '1 h'],
    ['1440', '24 h'],
    ['10080', '7 j'],
    ['43200', '30 j'],
  ];
  const slow = (n) => (!n ? T('Désactivé') : n < 60 ? n + ' s' : n / 60 + ' min');
  const slowOptions = () => KumoCommunity.slowValues.map((n) => [n, slow(n)]);
  // Les modérateurs ne peuvent agir ni sur le fondateur, ni entre eux.
  const reachable = (p) => p.id !== who && !p.admin && (p.below ?? (full() || !p.moderator));
  // Rangs, annonces, avertissements : seulement si le serveur les connaît.
  const powers = () => info()?.powers;
  const can = (action) => !!powers() && (!powers().can || powers().can.includes(action));
  const ranks = [
    ['', 'Membre', 'UsersRound', ''],
    ['moderator', 'Modérateur', 'ShieldCheck', 'Peut bannir, suspendre, exclure, avertir, supprimer un message et gérer les rôles.'],
    ['admin', 'Admin', 'ShieldCheck', 'Comme un modérateur, et aussi déconnecter, renommer, vider un profil, donner des badges, faire une annonce, ralentir un serveur et nommer des modérateurs.'],
    ['cofounder', 'Cofondateur', 'Crown', 'Tous les droits du fondateur, sauf sur le fondateur lui-même et sur les autres cofondateurs.'],
  ];
  const height = (id) => ranks.findIndex((r) => r[0] === id);
  const givable = () => ranks.filter(([id]) => (powers().level === 'founder' ? true : height(id) < height(powers().level)));

  const sections = () => {
    if (!info()) return [];
    const all = [
      ['overview', 'House', T('Vue d’ensemble')],
      ['members', 'UsersRound', T('Membres')],
      ['team', 'Crown', T('Équipe')],
      ['spaces', 'Compass', T('Serveurs')],
      ['announce', 'Bell', T('Annonces')],
      ['content', 'MessagesSquare', T('Contenus et salons')],
      ['badges', 'Star', T('Badges')],
      ['policy', 'ShieldCheck', T('Politiques')],
      ['donations', 'Cloud', T('Dons')],
      ['log', 'BookOpen', T('Journal')],
    ];
    return all
      .filter(([id]) => full() || !['policy', 'donations'].includes(id))
      .filter(([id]) => id !== 'badges' || !!info().badges)
      .filter(([id]) => (id === 'team' ? !!powers() : id === 'announce' ? can('broadcast') : true))
      .map(([id, glyph, name]) => ({ id, icon: glyph, name }));
  };
  function rank(p) {
    if (p.admin) return T('Fondateur');
    if (p.banned) return T('Banni');
    if (suspended(p)) return T('Suspendu');
    return T({ cofounder: 'Cofondateur', admin: 'Admin' }[p.staff] || (p.moderator ? 'Modérateur' : 'Membre'));
  }
  const tone = (p) => (p.admin ? 'gold' : p.banned ? 'bad' : suspended(p) ? 'warn' : p.staff === 'cofounder' ? 'gold' : p.moderator ? 'good' : '');
  const chip = (label, color = '') => `<span class="kp-chip ${color}">${esc(label)}</span>`;
  const memberRow = (p) =>
    link('member', p.name, code(p.id), { id: p.id }, portrait(p), tone(p) ? chip(rank(p), tone(p)) : '');
  const spaceNote = (s) =>
    [
      s.group ? T('Groupe') : T('Serveur'),
      TR('{n} membre(s)', { n: s.members.length }),
      nameOf(s.owner),
    ].join(' · ');
  const spaceRow = (s) =>
    link(
      'space',
      s.name,
      spaceNote(s),
      { id: s.id },
      `<i class="kp-dot" style="--dot:${esc(s.color || 'var(--accent)')}"></i>`,
      s.readOnly ? chip(T('Lecture seule'), 'warn') : '',
    );
  const match = (term, ...values) => values.join(' ').toLowerCase().includes(term.trim().toLowerCase());
  function capped(list, draw, none) {
    if (!list.length) return empty(none);
    return (
      `<div class="kp-rows">${list.slice(0, shownRows).map(draw).join('')}</div>` +
      (list.length > shownRows
        ? `<p class="kp-note">${esc(TR('{n} autres résultats. Précise ta recherche.', { n: list.length - shownRows }))}</p>`
        : '')
    );
  }

  // Le serveur écrit le journal en français : seuls ses libellés fixes sont traduits.
  const coded = ['policy', 'permission', 'clear-field', 'grant'];
  function describe(event) {
    const parts = event.description.split(' · ');
    // Journal d'un serveur : nom du serveur, action, détail.
    if (event.local)
      return parts.map((p, i) => (i === 1 || (i === parts.length - 1 && KumoSpaces.auditLabels.includes(p)) ? T(p) : p)).join(' · ');
    for (const start of ['Exclusion de ', 'Transfert de '])
      if (parts[0].startsWith(start)) return [T(start.trim()) + ' ' + parts[0].slice(start.length), ...parts.slice(1).map((p) => p.replace(/^ancien propriétaire (?=.)/, () => T('ancien propriétaire') + ' '))].join(' · ');
    return parts.map((p, i) => (!i || coded.includes(event.action) ? T(p) : p)).join(' · ');
  }
  const eventRow = (event) =>
    row(
      describe(event) + (event.target != null ? ' · ' + nameOf(event.target) : ''),
      nameOf(event.by) + ' · ' + when(event.time),
    );

  function overview(page) {
    const { members, spaces, history } = info();
    const tile = (n, label, glyph, go, filter = '') =>
      `<button type="button" class="kp-tile" data-do="tile" data-id="${go}" data-filter="${filter}">${icon(glyph, 20)}<strong>${n}</strong><span>${esc(label)}</span></button>`;
    return (
      `<div class="kp-tiles">
      ${tile(members.length, T('Comptes'), 'UsersRound', 'members')}
      ${tile(spaces.length, T('Serveurs'), 'Compass', 'spaces')}
      ${tile(members.filter((p) => p.moderator || p.admin).length, T('Équipe'), 'ShieldCheck', powers() ? 'team' : 'members', 'moderator')}
      ${tile(members.filter(suspended).length, T('Suspendus'), 'BellOff', 'members', 'until')}
      ${tile(members.filter((p) => p.banned).length, T('Bannis'), 'UserRoundMinus', 'members', 'banned')}</div>` +
      (full()
        ? set(
            T('Accès'),
            toggle('policy', T('Inscriptions'), T('Autoriser la création de nouveaux comptes.'), info().policy.registrations, {
              id: 'registrations',
            }),
          )
        : powers() ? `<p class="kp-note">${esc(T(ranks.find((r) => r[0] === powers().level)[3]))}</p>` : `<p class="kp-note">${esc(T('Tu peux bannir, suspendre, exclure d’un serveur, supprimer un message et gérer les rôles. Le fondateur et les autres modérateurs sont protégés.'))}</p>`) +
      set(
        T('Dernières actions'),
        history.slice(0, 6).map(eventRow).join('') || row(T('Aucune action enregistrée.'), ''),
      )
    );
  }

  function members(page) {
    if (page.detail != null && member(page.detail)) return memberView(page, member(page.detail));
    const { q = '', filter = '' } = page.state;
    const filters = [
      ['', T('Tous')],
      ['moderator', T('Modérateurs')],
      ['until', T('Suspendus')],
      ['banned', T('Bannis')],
    ];
    const list = info().members.filter(
      (p) => match(q, p.name, code(p.id)) && (!filter || (filter === 'until' ? suspended(p) : p[filter])),
    );
    return (
      search(T('Pseudo ou identifiant'), q) +
      `<div class="kp-filters" role="group" aria-label="${esc(T('Filtrer les comptes'))}">${filters
        .map(
          ([id, name]) =>
            `<button type="button" data-do="filter" data-id="${id}" aria-pressed="${filter === id}">${esc(name)}</button>`,
        )
        .join('')}</div>` +
      capped(list, memberRow, T('Aucun compte trouvé.'))
    );
  }
  const cleaner = (p) =>
    row(
                  T('Réinitialiser le profil'),
                  T('Choisis un élément, ou tout.'),
                  select(
                    'clear',
                    T('Élément à retirer'),
                    [
                      ['', T('Choisir'), true],
                      ['photo', T('Photo')],
                      ['banner', T('Bannière')],
                      ['bio', T('Bio')],
                      ['pronouns', T('Pronoms')],
                      ['activity', T('Activité')],
                      ['bubble', T('Bulle du jour')],
                      ['games', T('Jeux favoris')],
                      ['all', T('Tout le profil')],
                    ],
                    '',
                    { id: p.id },
                  ),
                );
  function memberView(page, p) {
    page.back = () => page.go('members');
    page.title = p.name;
    const own = p.id === who,
      act = reachable(p),
      sanctionable = act && (full() || !p.locked);
    const card = `<div class="kp-card">${portrait(p, 58)}<div><strong>${esc(p.name)}</strong>
      <small>${code(p.id)}${p.createdAt ? ' · ' + esc(TR('Inscrit le {date}', { date: day(p.createdAt) })) : ''}</small>
      ${chip(rank(p), tone(p))}${p.hearts ? `<span class="kp-hearts" aria-label="${esc(TR('{n} cœur(s) de soutien', { n: p.hearts }))}">${'♥'.repeat(p.hearts)}</span>` : ''}</div></div>`;
    const notes =
      own || act
        ? !full() && p.locked && act
          ? `<p class="kp-note">${esc(T('Cette sanction vient du fondateur. Lui seul peut la modifier.'))}</p>`
          : ''
        : `<p class="kp-note">${esc(T('Ce compte est protégé.'))}</p>`;
    const quick = sanctionable
      ? set(
          T('Actions rapides'),
          (p.banned
            ? row(T('Compte banni'), T('Lever le bannissement ne rétablit pas les amitiés.'), btn('unban', T('Débannir'), 'UserRoundCheck', { id: p.id }))
            : row(
                T('Suspendre l’écriture'),
                suspended(p) ? TR('Jusqu’au {date}', { date: when(p.until) }) : T('Messages, votes et réactions.'),
                select(
                  'timeout',
                  T('Durée de suspension'),
                  [['', suspended(p) ? T('Modifier') : T('Choisir'), true], ...(suspended(p) ? [['0', T('Lever')]] : []), ...durations],
                  '',
                  { id: p.id },
                ),
              ) +
              (full() || can('kick')
                ? row(T('Fermer les sessions'), T('Déconnecte tous ses appareils.'), btn('kick', T('Déconnecter'), 'LogOut', { id: p.id }))
                : '') +
              (can('warn') ? row(T('Avertir'), T('Un message que la personne lit à sa prochaine ouverture.'), btn('warn', T('Avertir'), 'Bell', { id: p.id })) : '') +
              (can('purge')
                ? row(
                    T('Effacer ses messages'),
                    T('Dans les serveurs seulement, jamais en privé.'),
                    select('purge', T('Période'), [['', T('Choisir'), true], ['1', T('Dernière heure')], ['24', T('24 dernières heures')], ['168', T('7 derniers jours')], ...(full() ? [['0', T('Tous')]] : [])], '', { id: p.id }),
                  )
                : '') +
              row(T('Bannir'), T('Bloque le compte et retire ses amitiés.'), btn('ban', T('Bannir'), 'UserRoundMinus', { id: p.id }, 'secondary kp-bad'))),
        )
      : '';
    const past = p.warnings?.length
      ? set(T('Avertissements'), p.warnings.map((w) => row(w.text, nameOf(w.by) + ' · ' + when(w.time))).join(''))
      : '';
    const grade = powers() && can('staff') && act && !p.banned
      ? set(T('Rang dans Kumo'), row(rank(p), T(ranks[Math.max(0, height(p.staff || (p.moderator ? 'moderator' : '')))][3] || 'Aucun droit particulier.'), select('staff', T('Rang dans Kumo'), givable().map(([id, name]) => [id, T(name)]), p.staff || (p.moderator ? 'moderator' : ''), { id: p.id })))
      : '';
    // Un admin agit sur le profil avec les mêmes contrôles qu'un fondateur, moins la langue et les cœurs.
    const helper = !full() && powers()?.level === 'admin' && act
      ? set(
          T('Profil'),
          `<form class="kp-row kp-inline" id="kp-rename"><label class="kp-text"><strong>${esc(T('Pseudo'))}</strong>
          <input type="text" name="name" required minlength="2" maxlength="24" autocapitalize="off" spellcheck="false" value="${esc(p.name)}"></label></form>` + cleaner(p),
        ) + (info().badges ? set(T('Badges'), info().badges.map((b) => toggle('grant', T(b.name), '', p.grants.includes(b.id), { id: p.id, badge: b.id })).join('')) : '')
      : '';
    const founder = !full()
      ? ''
      : (act && !p.banned && !powers()
          ? set(
              T('Rôle global'),
              toggle('moderator', T('Modérateur'), T('Peut bannir, suspendre, exclure, supprimer un message et gérer les rôles.'), p.moderator, { id: p.id }),
            )
          : '') +
        set(
          T('Profil'),
          `<form class="kp-row kp-inline" id="kp-rename"><label class="kp-text"><strong>${esc(T('Pseudo'))}</strong>
          <input type="text" name="name" required minlength="2" maxlength="24" autocapitalize="off" spellcheck="false" value="${esc(p.name)}"></label></form>` +
            row(T('Badge de langue'), '', select('language', T('Badge de langue'), Object.entries(KumoCommunity.languages).map(([id, name]) => [id, T(name)]), p.langue, { id: p.id })) +
            (own
              ? ''
              : cleaner(p)),
        ) +
        set(
          T('Badges et soutien'),
          info()
            .badges.map((b) => toggle('grant', T(b.name), '', p.grants.includes(b.id), { id: p.id, badge: b.id }))
            .join('') + row(T('Cœurs de donateur'), T('Affichés près du pseudo.'), heartPicker(p)),
        );
    const rights =
      full() && act && !p.banned
        ? `<details class="kp-details"><summary>${esc(T('Droits individuels'))}${p.denied.length ? chip(TR('{n} restriction(s)', { n: p.denied.length }), 'warn') : ''}</summary>
        <div class="kp-rows">${Object.entries(KumoCommunity.rules)
          .filter(([key]) => key !== 'registrations')
          .map(([key, name]) =>
            toggle('permission', T(name), info().policy[key] ? '' : T('Désactivé pour tout le monde'), !p.denied.includes(key), { id: p.id, key }),
          )
          .join('')}</div></details>`
        : '';
    const rooms = info().spaces.filter((s) => s.members.includes(p.id));
    const belongs = set(
      T('Serveurs et groupes'),
      rooms
        .map((s) =>
          row(
            s.name,
            [
              s.owner === p.id ? T('Propriétaire') : s.group ? T('Groupe') : T('Membre'),
              ...s.roles.filter((r) => r.members.includes(p.id)).map((r) => r.name),
            ].join(' · '),
            (s.owner !== p.id && act ? btn('remove', T('Exclure'), 'UserRoundMinus', { id: p.id, server: s.id }) : '') +
              iconBtn('space', TR('Ouvrir {name}', { name: s.name }), 'ChevronRight', { id: s.id }),
          ),
        )
        .join('') || row(T('Aucun serveur.'), ''),
    );
    page.after = (body) => {
      const form = body.querySelector('#kp-rename');
      if (form) page.form(form, (v) => op('rename', { member: p.id, name: v.get('name') }));
      const details = body.querySelector('details');
      if (details) {
        details.open = page.state.rights === p.id;
        details.ontoggle = () => (page.state.rights = details.open ? p.id : null);
      }
    };
    return card + notes + grade + quick + past + founder + helper + rights + belongs;
  }
  const heartPicker = (p) =>
    `<span class="kp-pick" role="group" aria-label="${esc(TR('Cœurs de {name}', { name: p.name }))}">${[0, 1, 2, 3]
      .map(
        (n) =>
          `<button type="button" data-do="hearts" data-id="${p.id}-${n}" data-member="${p.id}" data-hearts="${n}" aria-pressed="${p.hearts === n}" aria-label="${n}">${n ? '♥'.repeat(n) : '0'}</button>`,
      )
      .join('')}</span>`;

  function spacesView(page) {
    if (page.detail != null && space(page.detail)) return spaceView(page, space(page.detail));
    const { q = '' } = page.state;
    return (
      search(T('Serveur ou propriétaire'), q) +
      capped(
        info().spaces.filter((s) => match(q, s.name, nameOf(s.owner))),
        spaceRow,
        T('Aucun serveur trouvé.'),
      )
    );
  }
  function spaceView(page, s) {
    page.back = () => page.go('spaces');
    page.title = s.name;
    const people = info().members.filter((p) => s.members.includes(p.id));
    const others = people.filter((p) => !p.banned && p.id !== s.owner && p.id !== who);
    const identity =
      full() && !s.group
        ? set(
            T('Identité'),
            `<form class="kp-row kp-inline" id="kp-identity"><label class="kp-text"><strong>${esc(T('Nom du serveur'))}</strong><input type="text" name="name" required maxlength="32" value="${esc(s.name)}"></label>
        <label class="kp-color">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(s.color)}"></label></form>`,
          )
        : '';
    const rules = full() || (can('space-slow') && !s.group)
      ? set(
          T('Modération'),
          toggle('read-only', T('Lecture seule'), T('Bloque les publications, votes et réactions.'), s.readOnly, { id: s.id }) +
            row(T('Mode lent'), T('Délai entre deux publications.'), select('space-slow', T('Mode lent'), slowOptions(), s.slow, { id: s.id })) +
            (s.invite ? row(T('Invitation active'), T('Le code cessera de fonctionner.'), btn('revoke', T('Révoquer'), 'KeyRound', { id: s.id })) : ''),
        )
      : '';
    const roles = s.group
      ? ''
      : set(
          T('Rôles'),
          s.roles
            .map((r) => {
              const locked = !full() && (r.admin || r.members.some((id) => !reachable(member(id) || { id })));
              return row(
                r.name,
                TR('{n} membre(s)', { n: r.members.length }) + (r.admin ? ' · ' + T('Administrateur') : ''),
                locked
                  ? icon('LockKeyhole', 16)
                  : iconBtn('role', TR('Modifier {name}', { name: r.name }), 'Pencil', { id: r.id, server: s.id }) +
                      iconBtn('role-delete', TR('Supprimer {name}', { name: r.name }), 'Trash2', { id: r.id, server: s.id }, 'danger'),
                `<i class="kp-dot" style="--dot:${esc(r.color)}"></i>`,
              );
            })
            .join('') + `<div class="kp-row">${btn('role', T('Créer un rôle'), 'Plus', { server: s.id })}</div>`,
        );
    const list = set(
      T('Membres'),
      people
        .slice(0, shownRows)
        .map((p) => {
          const mine = s.roles.filter((r) => r.members.includes(p.id));
          const editable = !s.group && s.roles.length && (full() || (reachable(p) && s.owner !== p.id && !mine.some((r) => r.admin)));
          return row(
            p.name,
            [p.id === s.owner ? T('Propriétaire') : rank(p), ...mine.map((r) => r.name)].join(' · '),
            (editable ? iconBtn('assign', TR('Rôles de {name}', { name: p.name }), 'UserRoundCog', { id: p.id, server: s.id }) : '') +
              (reachable(p) && p.id !== s.owner
                ? iconBtn('remove', TR('Exclure {name}', { name: p.name }), 'UserRoundMinus', { id: p.id, server: s.id }, 'danger')
                : '') +
              iconBtn('member', TR('Ouvrir {name}', { name: p.name }), 'ChevronRight', { id: p.id }),
            portrait(p, 30),
          );
        })
        .join('') +
        (people.length > shownRows ? row(TR('{n} autres membres. Passe par la recherche.', { n: people.length - shownRows }), '') : ''),
    );
    const danger = full()
      ? set(
          T('Zone de danger'),
          (!s.group && !s.id.startsWith('home-') && others.length
            ? row(
                T('Transférer la propriété'),
                T('À un autre membre actif du serveur.'),
                select('transfer', T('Nouveau propriétaire'), [['', T('Choisir'), true], ...others.map((p) => [p.id, p.name])], '', { id: s.id }),
              )
            : '') +
            row(s.group ? T('Supprimer le groupe') : T('Supprimer le serveur'), T('Salons et messages sont effacés pour tout le monde.'), btn('space-delete', T('Supprimer'), 'Trash2', { id: s.id }, 'secondary kp-bad')),
        )
      : '';
    const rooms = s.rooms.length
      ? set('', link('rooms', T('Voir les salons et les messages'), TR('{n} salon(s)', { n: s.channels }), { id: s.id }, icon('MessagesSquare', 19)))
      : '';
    page.after = (body) => {
      const form = body.querySelector('#kp-identity');
      if (form)
        page.form(form, (v) => op('space-identity', { server: s.id, owner: s.owner, name: v.get('name'), color: v.get('color') }));
    };
    const enter = powers() && full() && !s.group && !s.members.includes(who) ? set('', row(T('Entrer dans ce serveur'), T('Tu apparais dans la liste de ses membres.'), btn('space-join', T('Entrer'), 'Compass', { id: s.id }))) : '';
    return `<p class="kp-note">${esc(spaceNote(s))}</p>` + enter + identity + rooms + rules + roles + list + danger;
  }

  // Les messages sont lus à la demande, jamais inclus dans la vue synchronisée.
  let reading = 0;
  async function readRoom(page, more = false) {
    const run = ++reading;
    const { room, query = '', messages = [] } = page.state;
    if (!room) return;
    try {
      const result = await KumoStore.account('staff-read', {
        kind: 'messages',
        channel: room,
        query,
        ...(more ? { before: messages.at(-1)?.id } : {}),
      });
      if (run !== reading || !page.el.open) return;
      page.state.messages = more ? [...messages, ...result.messages] : result.messages;
      page.state.more = result.more;
      page.state.failed = '';
    } catch (error) {
      if (run !== reading || !page.el.open) return;
      page.state.messages = [];
      page.state.failed = error.message;
    }
    if (page.section === 'content') page.draw();
  }
  function content(page) {
    const servers = info().spaces.filter((s) => s.rooms.length);
    if (!servers.length) return empty(T('Aucun serveur trouvé.'));
    const s = servers.find((x) => x.id === page.detail) || servers[0];
    const rooms = s.rooms.filter((r) => !r.voice);
    page.detail = s.id;
    const room = rooms.find((r) => r.id === page.state.room) || rooms[0];
    if (room && page.state.room !== room.id) {
      Object.assign(page.state, { room: room.id, messages: null, more: false, failed: '' });
      readRoom(page);
    }
    const { messages, more, failed, query = '' } = page.state;
    return (
      `<p class="kp-note">${esc(T('Les messages privés et les groupes ne sont jamais consultables, même par le fondateur.'))}</p>
      <div class="kp-choose"><label>${esc(T('Serveur'))}${select('content-space', T('Serveur'), servers.map((x) => [x.id, x.name]), s.id)}</label>
      ${rooms.length ? `<label>${esc(T('Salon'))}${select('content-room', T('Salon'), rooms.map((r) => [r.id, '#' + r.name + (r.limited ? ' · ' + T('Accès limité') : '')]), room?.id)}</label>` : ''}</div>
      <form class="kp-choose" id="kp-query"><label class="kp-search">${icon('Search', 17)}<input type="search" name="query" maxlength="80" value="${esc(query)}" placeholder="${esc(T('Texte ou auteur'))}" aria-label="${esc(T('Texte ou auteur'))}"></label>
      <button type="submit" class="secondary">${esc(T('Rechercher'))}</button>${iconBtn('reload', T('Actualiser'), 'RefreshCw')}</form>` +
      (failed
        ? empty(KumoI18n.message(failed))
        : !messages
          ? `<p class="kp-note">${esc(T('Chargement…'))}</p>`
          : messages.length
            ? `<div class="kp-rows">${messages
                .map((m) => {
                  const author = member(m.author);
                  const allowed = full() || m.author === who || (author && reachable(author));
                  return `<article class="kp-row kp-message"><div class="kp-text"><small><b>${esc(nameOf(m.author))}</b> · ${esc(when(m.time))}</small>
                  <p>${esc(m.text)}</p>${m.image ? btn('image', T('Voir l’image'), 'Image', { id: m.id }) : ''}</div>
                  ${allowed ? iconBtn('delete-message', T('Supprimer ce message'), 'Trash2', { id: m.id }, 'danger') : ''}</article>`;
                })
                .join('')}</div>${more ? `<p class="kp-more">${btn('more', T('Messages plus anciens'), 'ArrowDown')}</p>` : ''}`
            : empty(T('Aucun message ici.')))
    );
  }

  const picker = (id, label, submit) =>
    `<form class="kp-choose" data-picker="${id}"><label class="kp-search">${icon('UserRoundPlus', 17)}<input name="pick" list="kp-people" maxlength="32" autocomplete="off" required placeholder="${esc(T('Pseudo ou identifiant'))}" aria-label="${esc(label)}"></label>
    <button type="submit" class="secondary">${esc(submit)}</button></form>`;
  const people = () =>
    `<datalist id="kp-people">${info()
      .members.slice(0, 500)
      .map((p) => `<option value="${esc(p.name)}">${code(p.id)}</option>`)
      .join('')}</datalist>`;
  function picked(value) {
    const term = value.trim().toLowerCase().replace(/^@/, '');
    const found = info().members.find((p) => p.name.toLowerCase() === term || code(p.id).toLowerCase() === term);
    if (!found) throw Error('Aucun compte ne porte ce pseudo sur ce serveur.');
    return found;
  }
  function bindPickers(page, handlers) {
    page.after = (body) => {
      for (const form of body.querySelectorAll('[data-picker]'))
        form.onsubmit = (e) => {
          e.preventDefault();
          page.run(() => KumoPage.send(handlers(form.dataset.picker, picked(form.elements.pick.value))));
        };
    };
  }
  function team() {
    const crew = [
      [T('Fondateur'), (p) => p.admin],
      [T('Cofondateurs'), (p) => p.staff === 'cofounder'],
      [T('Admins'), (p) => p.staff === 'admin'],
      [T('Modérateurs'), (p) => p.staff ? p.staff === 'moderator' : p.moderator],
    ];
    const lines = [
      ['Supprimer un message, suspendre, bannir', 1],
      ['Avertir et exclure d’un serveur', 1],
      ['Gérer les rôles des serveurs', 1],
      ['Déconnecter, renommer, vider un profil', 2],
      ['Donner des badges, faire une annonce', 2],
      ['Ralentir ou fermer un serveur à l’écriture', 2],
      ['Nommer des modérateurs', 2],
      ['Nommer des admins', 3],
      ['Politiques, dons, cœurs, droits individuels', 3],
      ['Renommer, transférer ou supprimer un serveur', 3],
      ['Entrer dans tous les serveurs et salons', 3],
      ['Nommer des cofondateurs', 4],
    ];
    const heads = ['Modérateur', 'Admin', 'Cofondateur', 'Fondateur'];
    return (
      crew.map(([title, ok]) => { const list = info().members.filter(ok); return set(title + ' · ' + list.length, list.map(memberRow).join('') || row(T('Personne pour le moment.'), '')); }).join('') +
      `<section class="kp-set"><h3>${esc(T('Qui peut faire quoi'))}</h3><div class="kp-rows kp-droits"><table><thead><tr><th></th>${heads.map((h) => `<th>${esc(T(h))}</th>`).join('')}</tr></thead>
      <tbody>${lines.map(([label, from]) => `<tr><th>${esc(T(label))}</th>${heads.map((h, i) => `<td>${i + 1 >= from ? `<span role="img" aria-label="${esc(T('Oui'))}">${icon('Check', 16)}</span>` : `<span aria-label="${esc(T('Non'))}" role="img">·</span>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <p class="kp-note">${esc(T('Personne, pas même le fondateur, ne peut lire les messages privés : ils sont chiffrés.'))}</p>`
    );
  }
  function announce(page) {
    const now = info().broadcast;
    page.after = (body) => {
      const form = body.querySelector('#kp-cast');
      page.form(form, (v) => op('broadcast', { text: v.get('text'), tone: v.get('tone'), hours: Number(v.get('hours')) }));
    };
    return (
      (now ? set(T('En ce moment'), row(now.text, nameOf(now.by) + ' · ' + TR('Jusqu’au {date}', { date: when(now.until) }), btn('cast-stop', T('Retirer'), 'X'))) : '') +
      `<section class="kp-set"><h3>${esc(T('Nouvelle annonce'))}</h3><form id="kp-cast" class="kp-fields"><label class="field">${esc(T('Message'))}<textarea name="text" required maxlength="240" rows="3"></textarea></label>
      <div class="kp-pair"><label class="field">${esc(T('Style'))}<select name="tone"><option value="info">${esc(T('Information'))}</option><option value="fete">${esc(T('Fête'))}</option><option value="alerte">${esc(T('Important'))}</option></select></label>
      <label class="field">${esc(T('Durée'))}<select name="hours"><option value="1">1 h</option><option value="24" selected>24 h</option><option value="72">3 ${esc(T('jours'))}</option><option value="168">7 ${esc(T('jours'))}</option></select></label></div></form></section>
      <p class="kp-note">${esc(T('Elle s’affiche en haut de Kumo pour tout le monde. Chacun peut la fermer.'))}</p>`
    );
  }
  function badges(page) {
    bindPickers(page, (badge, p) => op('grant', { member: p.id, badge, value: true }));
    return (
      people() +
      `<p class="kp-note">${esc(T('Les badges automatiques, comme l’ancienneté ou la langue, ne se donnent pas à la main.'))}</p>` +
      info()
        .badges.map((b) => {
          const holders = info().members.filter((p) => p.grants.includes(b.id));
          return set(
            T(b.name) + ' · ' + holders.length,
            holders
              .slice(0, shownRows)
              .map((p) =>
                row(p.name, code(p.id), iconBtn('ungrant', TR('Retirer à {name}', { name: p.name }), 'X', { id: p.id, badge: b.id }, 'danger'), portrait(p, 30)),
              )
              .join('') + picker(b.id, TR('Donner {name} à', { name: T(b.name) }), T('Donner')),
          );
        })
        .join('')
    );
  }
  function policy() {
    const cfg = info().policy;
    const option = (key, note = '') => toggle('policy', T(KumoCommunity.rules[key]), note, cfg[key], { id: key });
    return (
      `<p class="kp-note">${esc(T('Ces règles valent pour tous les membres. Le fondateur en est exempté.'))}</p>` +
      set(
        T('Accès'),
        option('registrations', T('Autoriser la création de nouveaux comptes.')) +
          option('requests') +
          option('invitations') +
          option('servers') +
          option('groups') +
          option('channels') +
          option('sounds') +
          option('profiles') +
          option('activity') +
          option('direct', T('Envoi seulement. Leur contenu reste privé.')),
      ) +
      set(
        T('Discussions'),
        option('posting', T('Sinon, tous les salons passent en lecture seule.')) +
          row(T('Mode lent'), T('Délai entre deux publications.'), select('policy', T('Mode lent'), slowOptions(), cfg.slow, { id: 'slow' })) +
          option('images') +
          option('polls') +
          option('reactions') +
          option('pins'),
      )
    );
  }
  function donations(page) {
    const { url, text } = data.donation;
    const holders = info().members.filter((p) => p.hearts > 0);
    page.after = (body) => {
      page.form(body.querySelector('#kp-donations'), (v) => op('donations', { url: v.get('url').trim(), text: v.get('text') }));
      body.querySelector('[data-picker]').onsubmit = (e) => {
        e.preventDefault();
        page.run(() => KumoPage.send(op('hearts', { member: picked(e.target.elements.pick.value).id, hearts: 1 })));
      };
    };
    return (
      people() +
      `<p class="kp-note">${esc(T('Kumo n’encaisse rien : le bouton « Soutenir Kumo » ouvre ta cagnotte dans le navigateur, après avoir affiché son domaine.'))}</p>
      <form id="kp-donations" class="kp-set"><div class="kp-fields">
        <label class="field">${esc(T('Lien de la cagnotte'))}<input type="url" name="url" maxlength="300" pattern="https://.*" placeholder="https://" value="${esc(url)}"></label>
        <label class="field">${esc(T('Texte affiché'))}<textarea name="text" rows="3" maxlength="400" placeholder="${esc(T('Un coup de pouce pour l’hébergement et le développement de Kumo.'))}">${esc(text)}</textarea></label>
        ${btn('give-preview', T('Voir le résultat'), 'Eye')}</div></form>` +
      set(
        T('Cœurs de donateur'),
        holders
          .slice(0, shownRows)
          .map((p) => row(p.name, code(p.id), heartPicker(p), portrait(p, 30)))
          .join('') + picker('hearts', T('Donner un cœur à'), T('Ajouter')),
        T('Attribués à la main, de 1 à 3. Kumo ne sait pas qui a donné.'),
      )
    );
  }
  function log(page) {
    if (!page.state.log) {
      page.state.log = info().history;
      KumoStore.account('staff-read', { kind: 'log' })
        .then(({ history }) => {
          if (!page.el.open) return;
          page.state.log = history;
          if (page.section === 'log') page.draw();
        })
        .catch(() => {});
    }
    // Les actions récentes de la vue complètent la lecture faite à l'ouverture.
    const newest = page.state.log[0]?.time || 0;
    page.state.log = [...info().history.filter((e) => e.time > newest), ...page.state.log];
    const { q = '' } = page.state;
    const list = [
      ...page.state.log,
      ...(info().serverEvents || []).map((e) => ({ ...e, local: true })),
    ]
      .sort((a, b) => b.time - a.time)
      .filter((e) => match(q, describe(e), e.description, nameOf(e.by), e.target != null ? nameOf(e.target) : ''));
    return search(T('Action ou membre'), q) + capped(list, eventRow, T('Aucune action enregistrée.'));
  }
  function results(page, term) {
    page.title = T('Résultats');
    if (term.startsWith('/')) return commands(term);
    const found = info().members.filter((p) => match(term, p.name, code(p.id))),
      rooms = info().spaces.filter((s) => match(term, s.name));
    if (!found.length && !rooms.length) return empty(T('Aucun résultat.'));
    return (
      set(T('Membres'), found.slice(0, 12).map(memberRow).join('')) +
      set(T('Serveurs'), rooms.slice(0, 12).map(spaceRow).join(''))
    );
  }
  const guide = [
    ['compte', '@pseudo', 'Ouvrir un compte'],
    ['suspendre', '@pseudo 10', 'Suspendre l’écriture, en minutes. 0 pour lever'],
    ['deconnecter', '@pseudo', 'Fermer les sessions'],
    ['effacer', '@pseudo', 'Réinitialiser le profil'],
    ['bannir', '@pseudo', 'Bannir'],
    ['debannir', '@pseudo', 'Débannir'],
    ['regle', 'posting off', 'Changer une politique, on ou off'],
    ['lent', '15', 'Mode lent global, en secondes'],
    ['interdire', '@pseudo images', 'Restreindre un droit'],
    ['autoriser', '@pseudo images', 'Lever une restriction'],
    ['langue', '@pseudo fr', 'Changer le badge de langue'],
  ];
  function commands(term) {
    if (!full()) return empty(T('Aucun résultat.'));
    const first = term.slice(1).split(/\s+/)[0].toLowerCase();
    const list = guide.filter(([name]) => name.startsWith(first));
    return set(
      T('Commandes'),
      (list.length ? list : guide)
        .map(
          ([name, args, note]) =>
            `<button type="button" class="kp-row kp-open" data-do="command" data-id="/${name} ${esc(T(args))}"><span class="kp-text"><strong><code>/${name} ${esc(T(args))}</code></strong><small>${esc(T(note))}</small></span></button>`,
        )
        .join(''),
      T('Valide avec Entrée. Chaque commande demande une confirmation.'),
    );
  }

  function roleDialog({ id, server }) {
    const s = space(server);
    const role = s.roles.find((r) => r.id === id);
    const rights = KumoSpacesModel.permissions.filter((p) => full() || p !== 'admin');
    page.confirm({
      title: role ? TR('Modifier {name}', { name: role.name }) : T('Créer un rôle'),
      label: T('Enregistrer'),
      body: `<div class="kp-pair"><label class="field">${esc(T('Nom du rôle'))}<input type="text" name="name" required maxlength="28" value="${esc(role?.name || '')}"></label>
        <label class="field">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(role?.color || '#85b9ff')}"></label></div>
        <div class="kp-checks">${rights
          .map(
            (p) =>
              `<label><input type="checkbox" name="rights" value="${p}" ${role?.permissions.includes(p) ? 'checked' : ''}>${esc(T(KumoSpaces.labels[p]))}</label>`,
          )
          .join('')}</div>`,
      op: (v) =>
        KumoPage.send(op('role-save', { server, id: role?.id, name: v.get('name'), color: v.get('color'), permissions: v.getAll('rights') })),
    });
  }
  function assignDialog({ id, server }) {
    const s = space(server),
      p = member(id);
    page.confirm({
      title: TR('Rôles de {name}', { name: p.name }),
      note: s.name,
      label: T('Enregistrer'),
      body: `<div class="kp-checks">${s.roles
        .filter((r) => full() || !r.admin)
        .map(
          (r) =>
            `<label><input type="checkbox" name="roles" value="${esc(r.id)}" ${r.members.includes(p.id) ? 'checked' : ''}><i class="kp-dot" style="--dot:${esc(r.color)}"></i>${esc(r.name)}</label>`,
        )
        .join('')}</div>`,
      op: (v) => KumoPage.send(op('role-assign', { server, member: p.id, roles: v.getAll('roles') })),
    });
  }
  const ask = (action, title, note, label, fields, danger = true) =>
    page.confirm({ title, note, label, danger, op: op(action, fields) });
  const name = (id) => ({ name: nameOf(id) });
  const actions = {
    tile: ({ id, filter }) => {
      page.go(id);
      page.state.filter = filter;
      page.draw();
    },
    filter: ({ id }) => {
      page.state.filter = id;
      page.draw();
    },
    member: ({ id }) => page.go('members', Number(id)),
    space: ({ id }) => page.go('spaces', id),
    rooms: ({ id }) => {
      page.state.room = '';
      page.go('content', id);
    },
    command: ({ id }) => {
      const input = page.el.querySelector('[name=kp-find]');
      input.value = page.state.find = id;
      page.draw();
      input.focus();
      const at = /@\S+/.exec(id);
      if (at) input.setSelectionRange(at.index + 1, at.index + at[0].length);
    },
    ban: ({ id }) =>
      ask('ban', TR('Bannir {name} ?', name(id)), T('Le compte ne pourra plus se connecter et perdra ses amitiés.'), T('Bannir'), { member: Number(id) }),
    unban: ({ id }) => ask('unban', TR('Débannir {name} ?', name(id)), '', T('Débannir'), { member: Number(id) }, false),
    kick: ({ id }) =>
      ask('kick', TR('Déconnecter {name} ?', name(id)), T('Toutes ses sessions seront fermées. Il pourra se reconnecter.'), T('Déconnecter'), { member: Number(id) }, false),
    remove: ({ id, server }) =>
      ask(
        'remove',
        TR('Exclure {name} ?', name(id)),
        TR('Le compte perdra l’accès à {name}.', { name: space(server).name }),
        T('Exclure'),
        { member: Number(id), server },
      ),
    timeout: ({ id }, input, minutes) => {
      const label = input.selectedOptions[0].textContent;
      input.value = '';
      ask(
        'timeout',
        minutes === '0' ? TR('Rétablir l’écriture de {name} ?', name(id)) : TR('Suspendre {name} ?', name(id)),
        minutes === '0' ? '' : TR('Durée : {time}.', { time: label }),
        T('Confirmer'),
        { member: Number(id), minutes: Number(minutes) },
        minutes !== '0',
      );
    },
    staff: ({ id }, input, value) => {
      const p = member(id), label = input.selectedOptions[0].textContent;
      input.value = p.staff || (p.moderator ? 'moderator' : '');
      ask('staff', TR('{name} devient {rang} ?', { ...name(id), rang: label }), T(ranks[height(value)][3] || 'Il redeviendra un membre ordinaire.'), T('Confirmer'), { member: Number(id), value }, value === 'cofounder');
    },
    warn: ({ id }) =>
      page.confirm({
        title: TR('Avertir {name}', name(id)),
        label: T('Envoyer'),
        body: `<label class="field">${esc(T('Message'))}<textarea name="text" required maxlength="300" rows="4"></textarea></label>`,
        op: async (v) => KumoPage.send(op('warn', { member: Number(id), text: v.get('text') })),
      }),
    purge: ({ id }, input, hours) => {
      const label = input.selectedOptions[0].textContent;
      input.value = '';
      ask('purge', TR('Effacer les messages de {name} ?', name(id)), label + ' · ' + T('C’est définitif.'), T('Effacer'), { member: Number(id), hours: Number(hours) });
    },
    'space-join': ({ id }) => page.run(op('space-join', { server: id })),
    'cast-stop': () => page.run(op('broadcast', { text: '' })),
    moderator: ({ id }, input, value) => {
      input.checked = !value;
      ask(
        'moderator',
        value ? TR('Nommer {name} modérateur ?', name(id)) : TR('Retirer le rôle de {name} ?', name(id)),
        value
          ? T('Il pourra bannir, suspendre, exclure, supprimer des messages et gérer les rôles sur tout Kumo.')
          : T('Il redeviendra un membre ordinaire.'),
        T('Confirmer'),
        { member: Number(id), value },
        false,
      );
    },
    grant: ({ id, badge }, input, value) => page.run(op('grant', { member: Number(id), badge, value })),
    ungrant: ({ id, badge }) =>
      ask(
        'grant',
        TR('Retirer ce badge à {name} ?', name(id)),
        T(info().badges.find((b) => b.id === badge)?.name || ''),
        T('Retirer'),
        { member: Number(id), badge, value: false },
      ),
    hearts: ({ member: id, hearts }) => page.run(op('hearts', { member: Number(id), hearts: Number(hearts) })),
    language: ({ id }, input, langue) => page.run(op('language', { member: Number(id), langue })),
    clear: ({ id }, input, key) => {
      const label = input.selectedOptions[0].textContent;
      input.value = '';
      ask(
        key === 'all' ? 'clear-profile' : 'clear-field',
        TR('Réinitialiser le profil de {name} ?', name(id)),
        label,
        T('Réinitialiser'),
        { member: Number(id), ...(key === 'all' ? {} : { key }) },
      );
    },
    permission: ({ id, key }, input, value) => page.run(op('permission', { member: Number(id), key, value })),
    policy: ({ id }, input, raw) => {
      const value = id === 'slow' ? Number(raw) : raw;
      const heavy = {
        registrations: [T('Fermer les inscriptions ?'), T('Aucun nouveau compte ne pourra être créé.')],
        posting: [T('Passer tous les salons en lecture seule ?'), T('Les membres pourront encore lire et discuter en privé.')],
      }[id];
      if (heavy && !value) {
        input.checked = true;
        return ask('policy', heavy[0], heavy[1], T('Confirmer'), { key: id, value });
      }
      page.run(op('policy', { key: id, value }));
    },
    'read-only': ({ id }, input, value) => page.run(op('read-only', { server: id, value })),
    'space-slow': ({ id }, input, value) => page.run(op('space-slow', { server: id, value: Number(value) })),
    revoke: ({ id }) =>
      ask('revoke-invites', TR('Révoquer l’invitation de {name} ?', { name: space(id).name }), '', T('Révoquer'), { server: id }),
    transfer: ({ id }, input, value) => {
      input.value = '';
      const s = space(id);
      ask(
        'space-transfer',
        TR('Transférer {name} ?', { name: s.name }),
        TR('{name} aura tous les droits sur ce serveur. L’invitation en cours sera révoquée.', name(value)),
        T('Transférer'),
        { server: id, owner: s.owner, member: Number(value) },
      );
    },
    'space-delete': ({ id }) => {
      const s = space(id);
      page.confirm({
        title: TR('Supprimer {name} ?', { name: s.name }),
        note: T('Salons et messages sont effacés pour tout le monde. C’est définitif.'),
        label: T('Supprimer'),
        danger: true,
        typed: s.name,
        op: op('space-delete', { server: id, owner: s.owner, name: s.name }),
      });
    },
    role: roleDialog,
    assign: assignDialog,
    'role-delete': ({ id, server }) =>
      ask(
        'role-delete',
        TR('Supprimer {name} ?', { name: space(server).roles.find((r) => r.id === id).name }),
        T('Ses membres perdront les droits associés.'),
        T('Supprimer'),
        { server, id },
      ),
    'content-space': (_, input, value) => {
      page.detail = value;
      page.state.room = '';
      page.draw();
    },
    'content-room': (_, input, value) => {
      Object.assign(page.state, { room: value, messages: null });
      page.draw();
      readRoom(page);
    },
    reload: () => readRoom(page),
    more: () => readRoom(page, true),
    'delete-message': ({ id }) => {
      const m = page.state.messages.find((x) => x.id === id);
      page.confirm({
        title: T('Supprimer ce message ?'),
        note: nameOf(m.author) + (m.text ? ' · ' + m.text.slice(0, 140) : ''),
        label: T('Supprimer'),
        danger: true,
        op: async () => {
          await KumoPage.send(op('delete-message', { id }));
          page.state.messages = page.state.messages.filter((x) => x.id !== id);
        },
      });
    },
    image: async ({ id }) => {
      try {
        const { image } = await KumoStore.account('staff-read', { kind: 'messages', channel: page.state.room, image: id });
        const url = typeof image === 'string' ? image : image.url;
        modal(T('Image'), `<img class="kp-image" src="${esc(url)}" alt="${esc(T('Image jointe au message'))}">`, 'kp-dialog kp-wide');
      } catch (error) {
        page.status(KumoI18n.message(error.message), true);
      }
    },
    'give-preview': () => KumoDonate.open(),
  };
  // Les commandes saisies au clavier passent par la même confirmation et la même validation.
  function command(line) {
    if (!line.startsWith('/')) {
      const found = info().members.filter((p) => match(line, p.name, code(p.id)));
      return line && found.length === 1 ? page.go('members', found[0].id) : undefined;
    }
    if (!full() || line === '/' || line === '/aide') return;
    if (line === '/comptes') return page.go('members');
    try {
      const { summary, action, ...fields } = KumoCommunity.command(info(), line, who);
      if (action === 'members') return page.go('members', fields.member);
      const note = guide.find(([name]) => name === line.slice(1).split(/\s+/)[0].toLowerCase())?.[2];
      ask(action, T('Confirmer la commande ?'), T(note) + ' · ' + summary.split(' · ').map((x, i) => (!i && fields.member != null ? x : T(x))).join(' · '), T('Confirmer'), fields, ['ban', 'clear-profile'].includes(action));
    } catch (error) {
      page.status(KumoI18n.message(error.message), true);
    }
  }
  const views = { overview, members, team, announce, spaces: spacesView, content, badges, policy, donations, log };
  const page = KumoPage.create({
    id: 'founder-panel',
    title: () => T(!full() && powers()?.level === 'admin' ? 'Administration' : full() ? 'Panneau du fondateur' : 'Modération'),
    brand: () =>
      `<img src="assets/kumo.svg" width="34" height="34" alt=""><span><strong>${esc(T(full() ? 'Fondateur' : powers()?.level === 'admin' ? 'Administration' : 'Modération'))}</strong><small>Kumo</small></span>`,
    search: () => (full() ? T('Chercher ou /commande') : T('Rechercher')),
    sections,
    watch: () => (info() ? [data.moderation || data.staff, data.donation] : null),
    view: (id) => (page.state.find?.trim() ? results(page, page.state.find.trim()) : views[id](page)),
    actions,
    command,
  });
  page.el.addEventListener('submit', (e) => {
    if (e.target.id !== 'kp-query') return;
    e.preventDefault();
    Object.assign(page.state, { query: e.target.elements.query.value, messages: null });
    page.draw();
    readRoom(page);
  });
  const allowed = () => !!info();
  return {
    allowed,
    open: (section, detail) => allowed() && page.open(section, detail),
    member: (id) => allowed() && page.open('members', id),
  };
})();
