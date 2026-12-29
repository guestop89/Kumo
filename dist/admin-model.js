'use strict';
// Droits du fondateur et des modérateurs globaux. Exécuté sur l'hôte, qui a seul autorité.
// Le contenu des messages privés et des groupes n'est jamais accessible d'ici.
const KumoAdminModel = (() => {
  const browser = typeof module === 'undefined';
  const community = browser ? KumoCommunity : require('./community.js');
  const spaces = browser ? KumoSpacesModel : require('./spaces-model.js');
  const catalog = browser ? KumoBadges : require('./badges.js');
  const ensure = (ok, reason = 'Action indisponible.') => {
    if (!ok) throw Error(reason);
  };
  // Tout ce qui n'est pas dans cette liste est réservé au fondateur.
  const staffActions = Object.freeze([
    'ban',
    'unban',
    'timeout',
    'remove',
    'delete-message',
    'role-assign',
    'role-save',
    'role-delete',
    'warn',
  ]);
  // Un admin fait tout ce que fait un modérateur, et ceci en plus. Le reste demande un fondateur.
  const adminActions = Object.freeze([
    ...staffActions,
    'kick',
    'purge',
    'rename',
    'clear-field',
    'clear-profile',
    'grant',
    'broadcast',
    'space-slow',
    'read-only',
    'revoke-invites',
    'staff',
  ]);
  const order = ['', 'moderator', 'admin', 'cofounder', 'founder'];
  const rankOf = (state, id) => order.indexOf(community.admin(state, id) ? 'founder' : community.staff(state, id));
  // Le catalogue des badges peut déclarer sa propre liste de badges attribuables.
  const grantable = () => [
    { id: 'beta', name: 'Bêta-testeur' },
    { id: 'og', name: 'OG' },
    ...Object.entries(catalog.grantable || {}).map(([id, { name }]) => ({ id, name })),
  ];
  const maxLimit = 99;
  const logSize = 400;
  const shownLog = 100;

  function power(state, who) {
    return community.admin(state, who) ? 'founder' : community.staff(state, who);
  }
  const top = (level) => level === 'founder' || level === 'cofounder';
  const may = (level, action) =>
    top(level) || (level === 'admin' && adminActions.includes(action)) || (level === 'moderator' && staffActions.includes(action));
  // On n'agit que sur plus petit que soi. Le fondateur d'origine reste hors d'atteinte.
  const above = (state, who, id) => rankOf(state, who) > rankOf(state, id);
  const spaceOf = (state, id) => {
    const space = state.servers.find((s) => s.id === id);
    ensure(space, 'Cet espace n’existe plus.');
    return space;
  };
  const target = (state, id) => {
    ensure(Number.isSafeInteger(id) && state.people[id]?.name, 'Ce compte n’existe plus.');
    return state.people[id];
  };

  function link(value) {
    if (value === '') return '';
    let url;
    try {
      ensure(typeof value === 'string' && value.length <= 300);
      url = new URL(value.trim());
    } catch {
      throw Error('Indique un lien complet qui commence par https://');
    }
    ensure(
      url.protocol === 'https:' && !url.username && !url.password && /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(url.hostname),
      'Indique un lien complet qui commence par https://',
    );
    ensure(url.href.length <= 300, 'Ce lien est trop long.');
    return url.href;
  }
  function limit(op, group) {
    if (group !== 2 || op.limit === undefined) return {};
    ensure(
      Number.isInteger(op.limit) && op.limit >= 0 && op.limit <= maxLimit,
      'Choisis une limite de 0 à 99 participants.',
    );
    return { limit: op.limit };
  }
  function removeSpace(state, space) {
    const rooms = new Set(space.channels.map((c) => c.id));
    state.messages = state.messages.filter((m) => !rooms.has(m.channel));
    state.servers = state.servers.filter((s) => s !== space);
    if (state.sounds) state.sounds = state.sounds.filter((clip) => clip.server !== space.id);
    if (state.spaceInvites) state.spaceInvites = state.spaceInvites.filter((i) => i.server !== space.id);
    for (const key of ['spaceExclusions', 'spacePosts', 'spaceHistory'])
      if (state[key]) delete state[key][space.id];
    for (const [id, last] of Object.entries(state.spaceLastJoin || {}))
      if (last === space.id) delete state.spaceLastJoin[id];
  }
  // Opérations du créateur d'un serveur, depuis la zone de danger.
  function own(state, who, op) {
    const space = spaceOf(state, op.server);
    ensure(
      space.kind !== 'group' && space.owner === who && space.members.includes(who),
      'Seul le propriétaire peut faire cela.',
    );
    ensure(!space.id.startsWith('home-'), 'Un serveur personnel reste lié à son propriétaire.');
    if (op.type === 'space-delete') {
      ensure(op.name === space.name, 'Recopie exactement le nom du serveur.');
      return removeSpace(state, space);
    }
    ensure(
      op.member !== who && community.active(state, op.member) && space.members.includes(op.member),
      'Sélectionne un autre membre actif du serveur.',
    );
    if (space.voiceLimits) delete space.voiceLimits[op.member];
    if (state.spaceInvites) state.spaceInvites = state.spaceInvites.filter((i) => i.server !== space.id);
    space.owner = op.member;
  }

  const roleTypes = { 'role-assign': 'space-assign', 'role-save': 'space-role', 'role-delete': 'space-delete-role' };
  function manageRole(state, who, op, rank) {
    const level = top(rank) ? 'founder' : 'moderator';
    const space = spaceOf(state, op.server);
    ensure(space.kind !== 'group', 'Cette action est réservée aux serveurs.');
    const role = space.roles?.find((r) => r.id === op.id);
    if (level === 'moderator') {
      if (op.action === 'role-assign')
        ensure(op.member !== who && above(state, who, op.member), 'Ce compte est protégé.');
      // Modifier un rôle change les droits de tous ceux qui le portent.
      else
        ensure(
          !role?.members.some((id) => id === who || !above(state, who, id)),
          'Ce rôle est porté par un compte protégé.',
        );
    }
    const change = {
      type: roleTypes[op.action],
      server: space.id,
      id: op.id,
      member: op.member,
      roles: op.roles,
      name: op.name,
      color: op.color,
      permissions: op.permissions,
    };
    spaces.manage(space, who, change, level);
    const detail = op.action === 'role-assign' ? '' : ' · ' + (role?.name || String(op.name).trim());
    return {
      description:
        (op.action === 'role-assign' ? 'Rôles attribués' : op.action === 'role-save' ? 'Rôle enregistré' : 'Rôle supprimé') +
        ' · ' +
        space.name +
        detail,
      target: op.action === 'role-assign' ? op.member : null,
      trace: { op: change, server: space, previous: role?.name || '' },
    };
  }
  const actions = {
    'role-assign': manageRole,
    'role-save': manageRole,
    'role-delete': manageRole,
    'delete-message'(state, who, op, level) {
      const message = state.messages.find((m) => m.id === op.id);
      const space = message && state.servers.find((s) => s.channels.some((c) => c.id === message.channel));
      const room = space?.channels.find((c) => c.id === message.channel);
      ensure(space && space.kind !== 'group', 'Ce message est indisponible.');
      ensure(message.author === who || above(state, who, message.author), 'Ce compte est protégé.');
      ensure(top(level) || room.access == null, 'Ce salon est réservé à certains membres.');
      state.messages = state.messages.filter((m) => m !== message);
      return {
        description: 'Message supprimé · ' + space.name + ' · ' + room.name,
        target: message.author,
        trace: { op: { type: 'delete' }, server: space },
      };
    },
    moderator(state, who, op) {
      const user = target(state, op.member);
      ensure(typeof op.value === 'boolean');
      ensure(community.active(state, op.member) && !community.admin(state, op.member), 'Ce compte est protégé.');
      ensure(above(state, who, op.member), 'Ce compte est protégé.');
      if (op.value) user.moderator = true;
      else delete user.moderator;
      delete user.staff;
      return { description: op.value ? 'Nommé modérateur' : 'Retrait du rôle modérateur', target: op.member };
    },
    // Donner un rang : toujours sous le sien, et seul le fondateur d'origine nomme des cofondateurs.
    staff(state, who, op, level) {
      const user = target(state, op.member);
      ensure(['', 'moderator', 'admin', 'cofounder'].includes(op.value), 'Ce rang n’existe pas.');
      ensure(op.member !== who && community.active(state, op.member) && above(state, who, op.member), 'Ce compte est protégé.');
      ensure(order.indexOf(op.value) < order.indexOf(level), 'Tu ne peux donner qu’un rang plus petit que le tien.');
      delete user.staff;
      delete user.moderator;
      if (op.value === 'moderator') user.moderator = true;
      else if (op.value) user.staff = op.value;
      const name = { '': 'Membre', moderator: 'Modérateur', admin: 'Admin', cofounder: 'Cofondateur' }[op.value];
      return { description: 'Rang modifié · ' + name, target: op.member };
    },
    // Avertissement lu par la personne à sa prochaine ouverture. Les cinq derniers sont gardés.
    warn(state, who, op) {
      const user = target(state, op.member);
      ensure(op.member !== who && above(state, who, op.member), 'Ce compte est protégé.');
      const text = typeof op.text === 'string' ? op.text.replace(/[\x00-\x1f\x7f]+/g, ' ').trim() : '';
      ensure(text && text.length <= 300, 'Écris un message de 300 caractères au plus.');
      user.warnings = [{ text, time: Date.now(), by: who }, ...(user.warnings || [])].slice(0, 5);
      return { description: 'Avertissement · ' + text.slice(0, 80), target: op.member };
    },
    // Efface les messages d'une personne dans les serveurs. Les discussions privées ne sont jamais touchées.
    purge(state, who, op, level) {
      target(state, op.member);
      ensure(op.member === who || above(state, who, op.member), 'Ce compte est protégé.');
      ensure([1, 24, 168, 0].includes(op.hours) && (op.hours || top(level)), 'Durée non prise en charge.');
      const since = op.hours ? Date.now() - op.hours * 3600000 : 0;
      const rooms = new Set(state.servers.filter((s) => s.kind !== 'group').flatMap((s) => s.channels.filter((c) => top(level) || c.access == null).map((c) => c.id)));
      const before = state.messages.length;
      state.messages = state.messages.filter((m) => m.author !== op.member || m.time < since || !rooms.has(m.channel));
      return { description: 'Messages effacés · ' + (before - state.messages.length), target: op.member };
    },
    // Une annonce à la fois, affichée en haut de Kumo pour tout le monde.
    broadcast(state, who, op) {
      const text = typeof op.text === 'string' ? op.text.replace(/[\x00-\x1f\x7f]+/g, ' ').trim() : '';
      if (!text) {
        delete state.broadcast;
        return { description: 'Annonce retirée' };
      }
      ensure(text.length <= 240, 'L’annonce est limitée à 240 caractères.');
      ensure(['info', 'fete', 'alerte'].includes(op.tone) && [1, 24, 72, 168].includes(op.hours), 'Annonce invalide.');
      const time = Date.now();
      state.broadcast = { id: String(time), text, tone: op.tone, until: time + op.hours * 3600000, by: who };
      return { description: 'Annonce · ' + text.slice(0, 80) };
    },
    // Un fondateur peut entrer dans n'importe quel serveur, jamais dans un groupe privé.
    'space-join'(state, who, op) {
      const space = spaceOf(state, op.server);
      ensure(space.kind !== 'group', 'Cette action est réservée aux serveurs.');
      ensure(!space.members.includes(who), 'Tu es déjà dans ce serveur.');
      space.members.push(who);
      return { description: 'Entrée dans ' + space.name };
    },
    grant(state, who, op) {
      const user = target(state, op.member);
      ensure(op.member === who || above(state, who, op.member), 'Ce compte est protégé.');
      const badge = grantable().find((b) => b.id === op.badge);
      ensure(badge && typeof op.value === 'boolean', 'Ce badge ne peut pas être attribué.');
      const grants = new Set(user.grants);
      const dates = { ...user.grantedAt };
      if (op.value) {
        if (!grants.has(badge.id)) dates[badge.id] = Date.now();
        grants.add(badge.id);
      } else {
        grants.delete(badge.id);
        delete dates[badge.id];
        // Un badge de lancement déjà obtenu peut aussi être repris.
        if (badge.id === 'og') delete user.ogAt;
        if (badge.id === 'beta') user.betaTester = false;
      }
      user.grants = [...grants];
      user.grantedAt = dates;
      return { description: (op.value ? 'Badge donné · ' : 'Badge retiré · ') + badge.name, target: op.member };
    },
    hearts(state, who, op, level) {
      const user = target(state, op.member);
      ensure(level === 'founder' || op.member === who || above(state, who, op.member), 'Ce compte est protégé.');
      ensure([0, 1, 2, 3].includes(op.hearts), 'Choisis de 0 à 3 cœurs.');
      user.hearts = op.hearts;
      return { description: 'Cœurs de soutien · ' + op.hearts, target: op.member };
    },
    rename(state, who, op, level, tools) {
      const user = target(state, op.member);
      ensure(op.member === who || above(state, who, op.member), 'Ce compte est protégé.');
      const name = tools.normalize(op.name);
      tools.validName(name);
      ensure(
        !state.people.some((p) => p !== user && tools.key(p.name) === tools.key(name)),
        'Ce pseudo est déjà utilisé.',
      );
      const description = 'Pseudo modifié · ' + user.name + ' → ' + name;
      user.name = name;
      const home = state.servers.find((s) => s.id === 'home-' + user.id);
      if (home && !home.customName) home.name = 'Chez ' + name;
      return { description, target: op.member };
    },
    donations(state, who, op) {
      const text = typeof op.text === 'string' ? op.text.trim() : '';
      ensure(text.length <= 400, 'Le texte est limité à 400 caractères.');
      const url = link(op.url ?? '');
      state.donations = { url, text };
      return { description: url ? 'Lien de dons · ' + new URL(url).hostname : 'Lien de dons retiré' };
    },
    'space-delete'(state, who, op) {
      const space = spaceOf(state, op.server);
      ensure(op.name === space.name, 'Recopie exactement le nom du serveur.');
      ensure(space.owner === op.owner, 'Le propriétaire a changé. Actualise les données.');
      removeSpace(state, space);
      return { description: 'Suppression · ' + space.name, target: space.owner };
    },
  };

  function apply(state, who, op, tools) {
    const level = power(state, who);
    ensure(level, 'Accès réservé à l’administration.');
    ensure(typeof op.action === 'string' && may(level, op.action), 'Cette action est réservée aux fondateurs.');
    const { action, member } = op;
    if (level !== 'founder' && typeof op.server === 'string') {
      const place = state.servers.find((s) => s.id === op.server);
      // Un cofondateur ne supprime, ne transfère et ne renomme pas les serveurs du fondateur.
      if (place && ['space-delete', 'space-transfer', 'space-identity'].includes(action))
        ensure(place.owner === who || above(state, who, place.owner), 'Ce serveur est protégé.');
      if (place?.kind === 'group' && !top(level)) throw Error('Cette action est réservée aux serveurs.');
    }
    if (Object.hasOwn(actions, action)) {
      const done = actions[action](state, who, op, level, tools);
      state.moderationLog = [
        { by: who, target: done.target ?? null, description: done.description, time: Date.now(), action },
        ...(state.moderationLog || []),
      ].slice(0, logSize);
      return done.trace;
    }
    const sanction = { ban: 'ban', unban: 'ban', timeout: 'timeout' }[action];
    let space;
    const onMember = ['ban', 'unban', 'timeout', 'remove', 'kick', 'permission', 'clear-field', 'clear-profile', 'language'].includes(action);
    if (onMember && member !== who && level !== 'founder') ensure(above(state, who, member), 'Ce compte est protégé.');
    if (!top(level) && onMember) {
      target(state, member);
      ensure(member !== who, 'Ce compte est protégé.');
      // Une sanction plus haute ne peut être ni levée ni raccourcie par plus petit que son auteur.
      const active = action === 'unban' || (action === 'timeout' && state.timeouts?.[member] > Date.now());
      if (active)
        ensure(
          order.indexOf(state.sanctions?.[member]?.[sanction] || 'founder') <= order.indexOf(level),
          'Cette sanction vient du fondateur. Lui seul peut la modifier.',
        );
      if (action === 'remove')
        ensure(spaceOf(state, op.server).kind !== 'group', 'Cette action est réservée aux serveurs.');
    }
    if (action === 'remove') space = state.servers.find((s) => s.id === op.server);
    community.apply(state, who, op, spaces, true);
    state.moderationLog[0].action = action;
    if (sanction) {
      const current = { ...state.sanctions?.[member] };
      if (action === 'ban' || op.minutes) current[sanction] = level;
      else delete current[sanction];
      if (action === 'ban') delete current.timeout;
      state.sanctions = { ...state.sanctions, [member]: current };
      if (!Object.keys(current).length) delete state.sanctions[member];
    }
    if (action === 'ban') {
      delete state.people[member].moderator;
      delete state.people[member].staff;
    }
    if (space && space.kind !== 'group') return { op: { type: 'remove-member', member }, server: space };
  }

  const roomsOf = (space, all) =>
    space.kind === 'group'
      ? []
      : space.channels
          .filter((c) => all || c.access == null)
          .map((c) => ({ id: c.id, name: c.name, voice: c.group === 2, limited: c.access != null }));
  const rolesOf = (space) =>
    (space.roles || []).map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      permissions: r.permissions.slice(),
      members: r.members.slice(),
      admin: r.permissions.includes('admin'),
    }));
  function directory(state, who, meta) {
    const donation = { url: state.donations?.url || '', text: state.donations?.text || '' };
    const level = power(state, who);
    const cast = state.broadcast?.until > Date.now() ? state.broadcast : null;
    const mine = state.people[who]?.warnings || [];
    meta = { ...meta, ...(cast ? { broadcast: { ...cast } } : {}), ...(mine.length ? { warnings: mine.map(({ text, time }) => ({ text, time })) } : {}) };
    const powers = { level, can: level && !top(level) ? (level === 'admin' ? adminActions : staffActions).slice() : null };
    const warned = (id) => (state.people[id].warnings || []).map((w) => ({ ...w }));
    if (top(level)) {
      const { moderation } = meta;
      return {
        ...meta,
        donation,
        moderation: {
          ...moderation,
          powers,
          broadcast: cast,
          history: moderation.history.slice(0, shownLog),
          badges: grantable().map(({ id, name }) => ({ id, name })),
          members: moderation.members.map((m) => {
            const p = state.people[m.id];
            return {
              ...m,
              moderator: community.moderator(state, m.id),
              staff: community.staff(state, m.id),
              below: above(state, who, m.id),
              warnings: warned(m.id),
              hearts: p.hearts || 0,
              grants: grantable()
                .filter(
                  (b) =>
                    p.grants?.includes(b.id) ||
                    (b.id === 'beta' && p.betaTester) ||
                    (b.id === 'og' && p.ogAt),
                )
                .map((b) => b.id),
            };
          }),
          spaces: moderation.spaces.map((m) => {
            const space = state.servers.find((s) => s.id === m.id);
            return { ...m, roles: rolesOf(space), rooms: roomsOf(space, true) };
          }),
        },
      };
    }
    if (!level) return { ...meta, donation };
    const now = Date.now();
    return {
      ...meta,
      donation,
      staff: {
        powers,
        broadcast: cast,
        ...(level === 'admin' ? { badges: grantable().map(({ id, name }) => ({ id, name })) } : {}),
        members: state.people
          .filter((p) => p.name)
          .map((p) => ({
            id: p.id,
            name: p.name,
            admin: community.admin(state, p.id),
            moderator: community.moderator(state, p.id),
            staff: community.staff(state, p.id),
            below: above(state, who, p.id),
            warnings: warned(p.id),
            grants: p.grants?.slice() || [],
            banned: !!state.banned?.[p.id],
            until: state.timeouts?.[p.id] > now ? state.timeouts[p.id] : null,
            // Seules les sanctions posées par la modération peuvent être levées par elle.
            locked: ['ban', 'timeout'].some(
              (kind) =>
                (kind === 'ban' ? !!state.banned?.[p.id] : state.timeouts?.[p.id] > now) &&
                order.indexOf(state.sanctions?.[p.id]?.[kind] || 'founder') > order.indexOf(level),
            ),
            createdAt: p.createdAt || null,
          })),
        spaces: state.servers
          .filter((s) => s.kind !== 'group')
          .map((s) => ({
            id: s.id,
            name: s.name,
            owner: s.owner,
            color: s.color || '#85b9ff',
            members: s.members.slice(),
            channels: s.channels.length,
            readOnly: !!s.readOnly,
            slow: s.slow || 0,
            roles: rolesOf(s),
            rooms: roomsOf(s, false),
          })),
        history: (state.moderationLog || []).filter((e) => may(level, e.action)).slice(0, shownLog),
      },
    };
  }

  // Lectures à la demande, hors de l'instantané : messages d'un salon de serveur et journal complet.
  function read(state, who, input) {
    const level = power(state, who);
    ensure(level, 'Accès réservé à l’administration.');
    if (input?.kind === 'log') {
      const log = state.moderationLog || [];
      return { history: log.filter((e) => top(level) || may(level, e.action)) };
    }
    ensure(input?.kind === 'messages' && typeof input.channel === 'string');
    const space = state.servers.find((s) => s.kind !== 'group' && s.channels.some((c) => c.id === input.channel));
    const room = space?.channels.find((c) => c.id === input.channel);
    ensure(room, 'Les messages privés et les groupes ne sont pas consultables.');
    ensure(top(level) || room.access == null, 'Ce salon est réservé à certains membres.');
    const list = state.messages.filter((m) => m.channel === room.id);
    if (input.image !== undefined) {
      const image = list.find((m) => m.id === input.image)?.image;
      ensure(image, 'Ce message est indisponible.');
      return { image };
    }
    const query = typeof input.query === 'string' ? input.query.trim().toLowerCase().slice(0, 80) : '';
    const end = list.findIndex((m) => m.id === input.before);
    const found = (end < 0 ? list : list.slice(0, end)).filter(
      (m) =>
        !query ||
        m.text.toLowerCase().includes(query) ||
        state.people[m.author]?.name.toLowerCase().includes(query),
    );
    return {
      messages: found
        .slice(-40)
        .reverse()
        .map((m) => ({
          id: m.id,
          time: m.time,
          author: m.author,
          text: m.text.slice(0, 600),
          image: !!m.image,
          poll: !!m.poll,
        })),
      more: found.length > 40,
    };
  }
  return { power, may, staffActions, adminActions, grantable, limit, maxLimit, own, apply, directory, read };
})();
if (typeof module !== 'undefined') module.exports = KumoAdminModel;
