'use strict';
// Règles des salons, des relations et des conversations privées.
const KumoModel = (() => {
  const boxes = typeof module === 'undefined' ? KumoDM : require('./e2ee.js');
  const community = typeof module === 'undefined' ? KumoCommunity : require('./community.js');
  const extras = typeof module === 'undefined' ? KumoProfileModel : require('./profile-model.js');
  const spaces = typeof module === 'undefined' ? KumoSpacesModel : require('./spaces-model.js');
  const sounds = typeof module === 'undefined' ? KumoSoundModel : require('./soundboard-model.js');
  const messaging = typeof module === 'undefined' ? KumoMessagesModel : require('./messages-model.js');
  const medias = typeof module === 'undefined' ? KumoMediaModel : require('./medias-model.js');
  const admin = typeof module === 'undefined' ? KumoAdminModel : require('./admin-model.js');
  const groups = spaces.categoryNames;
  const status = { online: 'Visible', offline: 'Hors ligne', busy: 'Ne pas déranger', away: 'Absent(e)', work: 'Travail' };
  const dm = (a, b) => 'dm-' + [a, b].sort().join('-');
  const palette = ['#85b9ff', '#ba9dfd', '#69dece', '#ffa9c8', '#f8c677', '#a9dc87', '#a0aaff', '#ff9c91'];
  const normalize = (value) =>
    String(value ?? '')
      .normalize('NFKC')
      .trim();
  const key = (value) => normalize(value).toLowerCase();
  function validName(name) {
    if (!/^[\p{L}\p{N}_.-]{2,24}$/u.test(name))
      throw Error('Choisis un pseudo de 2 à 24 caractères, sans espaces.');
  }
  function initialState() {
    return { people: [], messages: [], relationships: [], revision: 0, servers: [] };
  }
  function areFriends(state, a, b) {
    if (community.blocked(state, a, b)) return false;
    return state.relationships.some(
      (r) => r.accepted && ((r.from === a && r.to === b) || (r.from === b && r.to === a)),
    );
  }
  function channelColor(op) {
    return op.color === undefined ? {} : { color: op.color === null ? null : spaces.color(op.color) };
  }
  function personal(id, owner, name) {
    return {
      id,
      name,
      owner,
      members: [owner],
      channels: [
        { id: id + '-main', name: 'général', topic: '', group: 1, icon: 'Hash' },
        {
          id: id + '-share',
          name: 'partages',
          topic: 'Images, liens et découvertes',
          group: 1,
          icon: 'Hash',
        },
        { id: id + '-music', name: 'musique', topic: '', group: 1, icon: 'Hash' },
        { id: id + '-lounge', name: 'Lounge', topic: '', group: 2, icon: 'Volume2' },
      ],
    };
  }
  function addUser(state, name, langue = 'fr') {
    name = normalize(name);
    validName(name);
    if (state.people.some((p) => key(p.name) === key(name))) throw Error('Ce pseudo est déjà utilisé.');
    const id = state.people.length;
    const avatar = id % palette.length;
    state.people.push({
      id,
      name,
      avatar,
      langue: community.language(langue),
      createdAt: Date.now(),
      langueAt: Date.now(),
      admin: false,
      color: palette[avatar],
      status: 'online',
      activity: '',
    });
    state.servers.push(personal('home-' + id, id, 'Chez ' + name));
    state.revision++;
    return id;
  }
  function mayRead(state, who, id, voice = false) {
    if (!community.active(state, who)) return false;
    return (
      state.servers.some(
        (s) =>
          s.members.includes(who) &&
          s.channels.some(
            (c) =>
              c.id === id &&
              (c.group === 2) === voice &&
              (s.kind === 'group' || spaces.can(s, who, 'read', c)),
          ),
      ) ||
      // Un MP sert aussi aux appels vocaux entre deux amis.
      state.people.some((p) => p.id !== who && dm(who, p.id) === id && areFriends(state, who, p.id))
    );
  }
  // Seules des métadonnées validées sont journalisées. Aucun contenu de message ou code d’invitation.
  const events = {
    server: 'Serveur créé',
    'space-create': 'Serveur créé',
    'space-settings': 'Identité modifiée',
    'space-join': 'Arrivée par invitation',
    'space-invite': 'Invitation créée',
    'space-revoke': 'Invitation révoquée',
    'space-role': 'Rôle enregistré',
    'space-delete-role': 'Rôle supprimé',
    'space-rank': 'Hiérarchie modifiée',
    'space-assign': 'Rôles attribués',
    'space-everyone': 'Permissions communes modifiées',
    'space-move': 'Salon déplacé',
    'space-category': 'Catégorie enregistrée',
    'space-delete-category': 'Catégorie supprimée',
    'space-rank-category': 'Catégorie déplacée',
    'space-voice': 'Restrictions vocales',
    member: 'Membres ajoutés',
    'leave-space': 'Départ',
    'remove-member': 'Membre exclu',
    channel: 'Salon créé',
    'edit-channel': 'Salon modifié',
    'remove-channel': 'Salon supprimé',
    delete: 'Message supprimé',
    pin: 'Épinglage modifié',
    'close-poll': 'Sondage clos',
    'thread-delete': 'Fil supprimé',
    'space-lock': 'Écriture suspendue',
    'space-restore': 'Exclusion levée',
    'emoji-add': 'Émoji ou sticker ajouté',
    'emoji-rename': 'Émoji ou sticker renommé',
    'emoji-delete': 'Émoji ou sticker supprimé',
    'space-transfer': 'Propriété transférée',
  };
  function audit(state, who, op, server, roomServer, previous) {
    if (!Object.hasOwn(events, op.type)) return;
    let s = server;
    if (['delete', 'pin', 'close-poll', 'thread-delete'].includes(op.type)) s = roomServer;
    if (['server', 'space-create'].includes(op.type)) s = state.servers.find((x) => x.id === op.id);
    if (op.type === 'space-join') s = state.servers.find((x) => x.id === state.spaceLastJoin?.[who]);
    if (!s || s.kind === 'group') return;
    if (!state.servers.includes(s)) {
      if (state.spaceHistory) delete state.spaceHistory[s.id];
      return;
    }
    const label = (id) => (state.people[id]?.name || 'Membre') + ' · K-' + String(id).padStart(6, '0');
    let detail = '';
    if (['space-assign', 'remove-member', 'space-restore', 'space-voice', 'space-transfer'].includes(op.type))
      detail = label(op.member);
    if (op.type === 'space-assign')
      detail +=
        ' · ' +
        (spaces
          .rolesOf(s, op.member)
          .map((r) => r.name)
          .join(', ') || 'Aucun rôle');
    if (op.type === 'space-voice')
      detail += ' · ' +
        (op.limit === 'mute'
          ? op.enabled ? 'Micro bloqué' : 'Micro autorisé'
          : op.enabled ? 'Écoute bloqué' : 'Écoute autorisé');
    if (op.type === 'member') detail = (op.members ?? [op.member]).map(label).slice(0, 6).join(', ');
    if (
      [
        'channel',
        'emoji-add',
        'emoji-rename',
        'edit-channel',
        'space-role',
        'space-category',
        'space-settings',
        'server',
        'space-create',
      ].includes(op.type)
    )
      detail = typeof op.name === 'string' ? op.name.trim().slice(0, 64) : '';
    if (
      [
        'remove-channel',
        'space-move',
        'space-delete-role',
        'space-rank',
        'space-delete-category',
        'space-rank-category',
      ].includes(op.type)
    )
      detail = previous;
    const history = (state.spaceHistory ||= {});
    const action = op.type === 'space-lock' && !op.value ? 'Écriture rétablie' : events[op.type];
    history[s.id] = [
      { by: label(who), actor: who, at: Date.now(), action, detail: detail.slice(0, 180) },
      ...(history[s.id] || []),
    ].slice(0, 100);
  }
  function snapshot(state, who, online) {
    if (!community.active(state, who)) throw Error('Connexion requise.');
    const relationships = state.relationships.filter((r) => r.to === who || r.from === who);
    const servers = state.servers
      .filter((s) => s.members.includes(who))
      .map((s) => {
        if (s.kind === 'group') return s;
        const channels = s.channels.filter((c) => spaces.can(s, who, 'read', c));
        const visible = { ...s, channels };
        if (s.categories && !spaces.can(s, who, 'admin')) {
          const included = new Set(channels.map(spaces.categoryOf));
          visible.categories = s.categories.filter((c) => included.has(c.id));
        }
        return visible;
      });
    const visible = new Set([
      who,
      ...community.settings(state, who).blocked,
      ...relationships.flatMap((r) => [r.from, r.to]),
      ...servers.flatMap((s) => s.members),
    ]);
    const readable = new Set([
      ...servers.flatMap((s) => s.channels.filter((c) => c.group !== 2).map((c) => c.id)),
      ...relationships.filter((r) => r.accepted).map((r) => dm(r.from, r.to)),
    ]);
    const messages = state.messages.filter((m) => readable.has(m.channel));
    // L'historique reste lisible après un départ, sans dévoiler d'activité hors du groupe.
    const past = new Set();
    for (const message of messages) {
      past.add(message.author);
      for (const ids of Object.values(message.reactions)) for (const id of ids) past.add(id);
      if (message.poll) for (const ids of message.poll.votes) for (const id of ids) past.add(id);
    }
    return {
      who,
      revision: state.revision,
      ...boxes.directory(state, who),
      ...spaces.directory(state, who),
      serverConsole: Object.fromEntries(
        servers
          .filter((s) => spaces.can(s, who, 'admin'))
          .map((s) => [
            s.id,
            {
              history: state.spaceHistory?.[s.id] || [],
              exclusions: (state.spaceExclusions?.[s.id] || [])
                .filter((id) => !s.members.includes(id))
                .map((id) => ({ id, name: state.people[id]?.name || 'Ancien membre' })),
            },
          ]),
      ),
      sounds: sounds.directory(state, who, servers, typeof module === 'undefined'),
      ...admin.directory(state, who, community.directory(state, who)),
      ...medias.directory(state, who),
      relationships,
      servers,
      people: state.people
        .filter((p) => visible.has(p.id) || past.has(p.id))
        .map((p) => community.visible(state, who, p, online, !visible.has(p.id))),
      threads: messaging.directory(state, readable),
      messages,
    };
  }
  // Une opération est validée puis appliquée à la dernière version de l'historique.
  function apply(state, who, op) {
    const user = state.people[who];
    const requireThat = (condition, text = 'Action impossible.') => {
      if (!condition) throw Error(text);
    };
    requireThat(user && user.id === who && community.active(state, who));
    community.guard(state, who, op);
    extras.guard(state, who, op, community);
    extras.sweep(state);
    const clean = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
    const mid = op.id;
    const stored = state.messages.length;
    const message = state.messages.find((m) => m.id === mid);
    const server = state.servers.find((s) => s.id === op.server);
    const name = op.type === 'profile' ? normalize(op.name) : clean(op.name, 32);
    const accessible = (id) => mayRead(state, who, id);
    const direct = (channel) =>
      state.relationships.find(
        (r) => r.accepted && (r.from === who || r.to === who) && dm(r.from, r.to) === channel,
      );
    // Tout accord en clair est lié à une demande unique. Un ancien brouillon,
    // une autre amitié ou une réponse tardive ne peuvent pas le réactiver.
    const clearAllowed = (channel) => {
      const rel = direct(channel);
      return rel?.privacy === 'plain' && !!rel.plainId && rel.plainId === op.plainId;
    };
    const owns = server && server.owner === who && server.members.includes(who);
    const roomId = ['post', 'poll'].includes(op.type) ? op.channel : message?.channel;
    const roomServer = state.servers.find((s) => s.channels.some((c) => c.id === roomId));
    const permitted = (permission) => {
      if (roomServer && roomServer.kind !== 'group')
        requireThat(
          spaces.can(
            roomServer,
            who,
            permission,
            roomServer.channels.find((c) => c.id === roomId),
          ),
          'Tes rôles ne permettent pas cette action dans ce salon.',
        );
    };
    function invitees(ids) {
      requireThat(
        Array.isArray(ids) &&
          ids.length <= state.people.length &&
          ids.every((id) => Number.isInteger(id) && areFriends(state, who, id)),
        'Sélectionne uniquement des amis.',
      );
      return [...new Set(ids)];
    }
    if (['edit', 'delete', 'react', 'pin', 'thread-create', 'thread-edit', 'thread-delete'].includes(op.type)) {
      requireThat(message && accessible(message.channel), 'Ce message est indisponible.');
    }
    const previous =
      (server &&
        (
          server.channels.find((c) => c.id === op.id) ||
          server.roles?.find((r) => r.id === op.id) ||
          server.categories?.find((c) => c.id === op.id)
        )?.name) ||
      '';
    if (
      roomServer?.localLock &&
      !spaces.can(roomServer, who, 'admin') &&
      !community.admin(state, who) &&
      ['post', 'edit', 'react', 'vote', 'pin', 'poll', 'close-poll', 'thread-create', 'thread-edit'].includes(op.type)
    )
      throw Error('Écriture suspendue par les administrateurs de ce serveur.');
    switch (op.type) {
      case 'space-lock':
        requireThat(spaces.can(server, who, 'admin') && typeof op.value === 'boolean');
        server.localLock = op.value;
        break;
      case 'space-restore': {
        requireThat(spaces.can(server, who, 'admin') && !server.members.includes(op.member));
        const list = state.spaceExclusions?.[server.id];
        requireThat(list?.includes(op.member), 'Cette exclusion n’est plus active.');
        state.spaceExclusions[server.id] = list.filter((id) => id !== op.member);
        break;
      }

      case 'block':
      case 'favorite':
      case 'note':
      case 'preferences':
        community.apply(state, who, op, spaces);
        break;
      case 'bubble':
      case 'games':
      case 'frame':
        extras.apply(state, who, op);
        break;
      case 'moderate': {
        const trace = admin.apply(state, who, op, { normalize, validName, key });
        if (trace) audit(state, who, trace.op, trace.server, trace.server, trace.previous || '');
        break;
      }
      case 'space-delete':
      case 'space-transfer':
        admin.own(state, who, op);
        break;
      case 'sound-add':
      case 'sound-delete':
        sounds.apply(state, who, op, spaces);
        break;
      case 'space-category':
      case 'space-delete-category':
      case 'space-rank-category':
      case 'space-voice':
      case 'space-everyone':
      case 'space-assign':
      case 'space-role':
      case 'space-delete-role':
      case 'space-rank':
      case 'space-move':
        spaces.manage(server, who, op);
        break;
      case 'space-create':
      case 'space-invite':
      case 'space-revoke':
      case 'space-join':
        spaces.apply(state, who, op);
        break;
      case 'emoji-add':
      case 'emoji-rename':
      case 'emoji-delete':
      case 'media-favorite':
        medias.apply(state, who, op, spaces);
        break;
      case 'publish-keys':
        boxes.publish(state, who, op.vault);
        break;
      case 'request': {
        const to = state.people.find((p) => key(p.name) === key(name.replace(/^@/, '')))?.id;
        requireThat(to !== undefined, 'Aucun compte ne porte ce pseudo sur ce serveur.');
        requireThat(to !== who, 'Tu ne peux pas t’ajouter toi-même.');
        requireThat(community.allow(state, who, to), 'Cette personne ne reçoit pas de demandes d’amis.');
        const rel = state.relationships.find(
          (r) => (r.from === who && r.to === to) || (r.from === to && r.to === who),
        );
        requireThat(
          !rel,
          rel?.accepted
            ? 'Vous êtes déjà amis.'
            : rel?.to === who
              ? 'Tu as déjà reçu une demande de cette personne.'
              : 'Demande déjà envoyée.',
        );
        state.relationships.push({ from: who, to, accepted: false });
        break;
      }
      case 'accept':
      case 'decline':
      case 'cancel-request':
      case 'unfriend': {
        const rel = state.relationships.find(
          (r) => (r.from === who && r.to === op.member) || (r.from === op.member && r.to === who),
        );
        requireThat(rel, 'Cette demande n’existe plus.');
        if (op.type === 'unfriend') requireThat(rel.accepted);
        else requireThat(!rel.accepted && (op.type === 'cancel-request' ? rel.from === who : rel.to === who));
        if (op.type === 'accept') {
          rel.accepted = true;
          rel.since = Date.now();
          rel.privacy = 'encrypted';
        } else community.separate(state, who, op.member);
        break;
      }
      case 'dm-choice': {
        const rel = direct(op.channel);
        requireThat(rel && accessible(op.channel), 'Conversation introuvable.');
        requireThat(
          (rel.requestId || null) === (op.requestId || null),
          'Le choix a changé. Rouvre la conversation.',
        );
        if (op.choice === 'encrypted') {
          rel.privacy = 'encrypted';
          delete rel.plainId;
        } else if (op.choice === 'request') {
          requireThat(!rel.requestId && rel.privacy !== 'plain');
          rel.requestId = crypto.randomUUID();
          rel.requestedBy = who;
          break;
        } else if (op.choice === 'agree') {
          requireThat(rel.requestId && rel.requestedBy !== who, 'Ton ami doit aussi donner son accord.');
          rel.privacy = 'plain';
          rel.plainId = rel.requestId;
        } else requireThat(op.choice === 'cancel' && rel.requestId);
        delete rel.requestId;
        delete rel.requestedBy;
        break;
      }
      case 'post': {
        requireThat(accessible(op.channel), 'Salon introuvable.');
        if (op.channel.startsWith('dm-') && !clearAllowed(op.channel)) {
          requireThat(
            direct(op.channel)?.privacy !== 'plain',
            'Le mode a changé. Vérifie le chiffrement avant d’envoyer.',
          );
          const box = boxes.checkBox(state, who, op.channel, op.box);
          requireThat(!op.text && !op.image && !op.poll, 'Contenu non chiffré refusé.');
          requireThat(
            !op.reply || state.messages.some((m) => m.id === op.reply && m.channel === op.channel),
            'Réponse introuvable.',
          );
          const rel = direct(op.channel);
          rel.privacy = 'encrypted';
          const joined = {};
          medias.sealed(op, joined);
          state.messages.push({
            ...joined,
            id: box.id,
            time: Date.now(),
            author: who,
            channel: op.channel,
            text: '',
            image: null,
            box,
            reply: op.reply || null,
            reactions: {},
          });
          break;
        }
        requireThat(!op.box && !op.poll);
        permitted(op.image || op.files?.length || op.gif ? 'attach' : 'write');
        const thread = messaging.checkPost(state, op);
        const text = clean(op.text, 2000);
        requireThat(text || op.image || medias.extras(op), 'Ton message est vide.');
        const msg = {
          id: crypto.randomUUID(),
          time: Date.now(),
          author: who,
          text,
          channel: op.channel,
          reactions: {},
        };
        if (op.image) {
          requireThat(
            typeof op.image.url === 'string' &&
              op.image.url.length <= 4200000 &&
              /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(op.image.url),
            'Image invalide ou trop lourde.',
          );
          msg.image = { url: op.image.url, name: clean(op.image.name, 120) };
        }
        medias.post(state, who, op, msg);
        if (thread) msg.thread = thread;
        if (
          state.messages.some(
            (m) => m.id === op.reply && m.channel === op.channel && (m.thread === thread || m.id === thread),
          )
        )
          msg.reply = op.reply;
        messaging.mark(state, who, msg, roomServer, spaces);
        state.messages.push(msg);
        break;
      }
      case 'edit':
        permitted('write');
        requireThat(!message.poll, 'Un sondage publié ne peut plus être modifié.');
        if (message.channel.startsWith('dm-') && (message.box || !clearAllowed(message.channel))) {
          requireThat(message.author === who && !op.text && !op.image && !op.poll);
          const box = boxes.checkBox(state, who, message.channel, op.box, message.box, message.id);
          Object.assign(message, { text: '', image: null, box, edited: true });
          break;
        }
        requireThat(
          !op.box &&
            !op.poll &&
            message.author === who &&
            (message.image || medias.extras(message) || clean(op.text, 2000)),
        );
        medias.edit(state, who, op, message);
        message.text = clean(op.text, 2000);
        message.edited = true;
        messaging.mark(state, who, message, roomServer, spaces);
        break;
      case 'thread-create':
      case 'thread-edit':
      case 'thread-delete':
        if (op.type === 'thread-create') permitted('write');
        messaging.apply(state, who, op, {
          message,
          server: roomServer,
          spaces,
          admin: community.admin(state, who),
        });
        break;
      case 'delete':
        requireThat(
          message.author === who ||
            (!message.channel.startsWith('dm-') &&
              (community.admin(state, who) ||
                (community.staff(state, who) === 'cofounder' && !community.admin(state, message.author)) ||
                spaces.can(roomServer, who, 'moderate') ||
                (community.moderator(state, who) &&
                  roomServer?.kind !== 'group' &&
                  !community.admin(state, message.author) &&
                  !community.moderator(state, message.author)))),
        );
        state.messages.splice(state.messages.indexOf(message), 1);
        break;
      case 'pin':
        permitted('pin');
        message.pinned = !message.pinned;
        break;
      case 'react': {
        permitted('react');
        requireThat(
          medias.reaction(state, who, message, op.emoji) ||
            (typeof op.emoji === 'string' &&
              op.emoji.length <= 12 &&
              /\p{Extended_Pictographic}/u.test(op.emoji)),
        );
        const ids = (message.reactions[op.emoji] ||= []);
        if (ids.includes(who)) ids.splice(ids.indexOf(who), 1);
        else ids.push(who);
        if (!ids.length) delete message.reactions[op.emoji];
        break;
      }
      case 'profile':
        validName(name);
        requireThat(
          name && Object.hasOwn(status, op.status) && Number.isInteger(op.avatar) && palette[op.avatar],
          'Vérifie ton pseudo et ton statut.',
        );
        requireThat(
          !state.people.some((p) => p.id !== who && p.name.toLowerCase() === name.toLowerCase()),
          'Ce pseudo est déjà utilisé.',
        );
        requireThat(typeof op.status === 'string' && (op.status !== 'work' || community.admin(state, who)), 'Le statut Travail est réservé à l’administration.');
        const details = community.profile(op, user);
        const home = state.servers.find((s) => s.id === 'home-' + who);
        if (home && !home.customName) home.name = 'Chez ' + name;
        Object.assign(user, {
          ...details,
          name,
          avatar: op.avatar,
          color: palette[op.avatar],
          status: op.status,
          activity: clean(op.activity, 60),
        });
        break;
      case 'server':
      case 'group': {
        const group = op.type === 'group';
        requireThat(
          name &&
            typeof op.id === 'string' &&
            /^[a-f0-9-]{36}$/.test(op.id) &&
            !state.servers.some((s) => s.id === op.id),
        );
        requireThat(!op.emblem, 'Choisis une image ou garde les initiales.');
        state.servers.push({
          id: op.id,
          name,
          photo: spaces.photo(op.photo ?? ''),
          ...(group ? { kind: 'group' } : {}),
          owner: who,
          members: [who, ...invitees(op.members ?? [])],
          channels: [
            {
              id: op.id + '-main',
              name: group ? name : 'général',
              topic: '',
              icon: group ? 'UsersRound' : 'Hash',
              group: 1,
            },
          ],
        });
        break;
      }
      case 'member': {
        requireThat(owns || spaces.can(server, who, 'invite'), 'Droit d’invitation requis.');
        const ids = invitees(op.members ?? [op.member]);
        requireThat(ids.length, 'Sélectionne au moins un ami.');
        requireThat(
          owns || !ids.some((id) => state.spaceExclusions?.[server.id]?.includes(id)),
          'Seul le propriétaire peut réadmettre une personne exclue.',
        );
        server.members = [...new Set([...server.members, ...ids])];
        if (owns && state.spaceExclusions?.[server.id])
          state.spaceExclusions[server.id] = state.spaceExclusions[server.id].filter(
            (id) => !ids.includes(id),
          );
        break;
      }
      case 'space-settings': {
        requireThat(owns || spaces.can(server, who, 'admin'), 'Administration requise.');
        requireThat(name && !op.emblem, 'Indique un nom et conserve les initiales ou une image.');
        const changes = { name };
        if (Object.hasOwn(op, 'photo')) {
          requireThat(owns, 'Seul le propriétaire peut modifier l’image.');
          changes.photo = spaces.photo(op.photo);
        }
        if (server.kind !== 'group') {
          if (op.color !== undefined) changes.color = spaces.color(op.color);
          if (op.design !== undefined) {
            requireThat(['halo', 'ribbon', 'quiet'].includes(op.design), 'Décor indisponible.');
            changes.design = op.design;
          }
          if (op.description !== undefined) changes.description = clean(op.description, 120);
        }
        if (server.name !== name) changes.customName = true;
        Object.assign(server, changes);
        delete server.emblem;
        delete server.logo;
        if (server.kind === 'group') Object.assign(server.channels[0], { name, icon: 'UsersRound' });
        break;
      }
      case 'remove-member':
      case 'leave-space': {
        const member = op.type === 'leave-space' ? who : op.member;
        requireThat(server?.members.includes(who) && server.members.includes(member));
        if (op.type === 'remove-member')
          requireThat((owns && member !== who) || spaces.canRemove(server, who, member));
        requireThat(server.id !== 'home-' + member, 'Tu ne peux pas quitter ton serveur personnel.');
        if (op.type === 'leave-space' && Object.hasOwn(op, 'nextOwner')) {
          const next =
            server.owner === who ? (server.members.find((id) => id !== who) ?? null) : server.owner;
          requireThat(next === op.nextOwner, 'La liste des membres a changé. Annule puis réessaie.');
        }
        spaces.depart(state, server, member, op.type === 'remove-member');
        server.members = server.members.filter((id) => id !== member);
        if (!server.members.length) {
          const removed = new Set(server.channels.map((c) => c.id));
          state.messages = state.messages.filter((m) => !removed.has(m.channel));
          if (state.sounds) state.sounds = state.sounds.filter((clip) => clip.server !== server.id);
          state.servers.splice(state.servers.indexOf(server), 1);
        } else if (server.owner === member) {
          server.owner = server.members[0];
        }
        break;
      }
      case 'edit-channel':
      case 'remove-channel': {
        requireThat(spaces.can(server, who, 'admin'), 'Administration du serveur requise.');
        const channel = server.channels.find((c) => c.id === op.id);
        requireThat(channel, 'Ce salon a été supprimé.');
        if (op.type === 'remove-channel') {
          requireThat(
            channel.group !== 1 ||
              server.channels.some((c) => c !== channel && c.group === 1 && c.access == null),
            'Conserve au moins un salon textuel ouvert à tous.',
          );
          server.channels.splice(server.channels.indexOf(channel), 1);
          state.messages = state.messages.filter((m) => m.channel !== channel.id);
        } else {
          requireThat(name, 'Indique un nom de salon.');
          const destination = spaces.placement(
            server,
            op.category ?? spaces.categoryOf(channel),
            channel.group,
          );
          requireThat(
            destination.group === 1 ||
              channel.group !== 1 ||
              server.channels.some((c) => c !== channel && c.group === 1 && c.access == null),
            'Conserve un salon textuel ouvert à tous.',
          );
          requireThat(
            !server.channels.some(
              (c) =>
                c !== channel && spaces.categoryOf(c) === destination.category && key(c.name) === key(name),
            ),
            'Ce salon existe déjà.',
          );
          Object.assign(channel, {
            ...destination,
            ...spaces.access(server, channel, op),
            ...channelColor(op),
            ...admin.limit(op, channel.group),
            name,
            topic: channel.group === 2 ? '' : clean(op.topic, 80),
          });
        }
        break;
      }
      case 'channel': {
        requireThat(
          spaces.can(server, who, 'admin') &&
            name &&
            [0, 1, 2].includes(op.group) &&
            typeof op.id === 'string' &&
            /^[a-f0-9-]{36}$/.test(op.id) &&
            !state.servers.some((s) => s.channels.some((c) => c.id === op.id)),
        );
        const destination = spaces.placement(server, op.category, op.group);
        requireThat(
          !server.channels.some(
            (c) => spaces.categoryOf(c) === destination.category && key(c.name) === key(name),
          ),
          'Ce salon existe déjà.',
        );
        server.channels.push({
          ...spaces.access(server, destination, op),
          ...destination,
          ...channelColor(op),
          ...admin.limit(op, op.group),
          id: op.id,
          name,
          topic: clean(op.topic, 80),
          icon: op.group === 2 ? 'Volume2' : 'Hash',
        });
        break;
      }
      case 'poll': {
        requireThat(
          typeof op.channel === 'string' && !op.channel.startsWith('dm-') && accessible(op.channel),
          'Les sondages sont réservés aux groupes et aux salons textuels.',
        );
        permitted('poll');
        const text = clean(op.text, 180);
        requireThat(
          text && Array.isArray(op.options) && op.options.length >= 2 && op.options.length <= 8,
          'Saisis une question et 2 à 8 réponses.',
        );
        const options = op.options.map((v) => clean(v, 80));
        requireThat(
          options.every(Boolean) && new Set(options.map(key)).size === options.length,
          'Choisis des réponses distinctes.',
        );
        state.messages.push({
          id: crypto.randomUUID(),
          time: Date.now(),
          author: who,
          text,
          channel: op.channel,
          reactions: {},
          poll: { options, votes: options.map(() => []), multiple: op.multiple === true, closed: false },
        });
        break;
      }
      case 'vote':
      case 'close-poll': {
        const poll = message?.poll;
        requireThat(
          poll && !message.channel.startsWith('dm-') && accessible(message.channel),
          'Sondage inaccessible.',
        );
        requireThat(!poll.closed, 'Ce sondage est terminé.');
        if (op.type === 'close-poll') {
          requireThat(
            message.author === who || roomServer?.owner === who || spaces.can(roomServer, who, 'moderate'),
            'Seuls l’auteur ou le propriétaire peuvent clore ce sondage.',
          );
          poll.closed = true;
          break;
        }
        const i = op.choice;
        requireThat(Number.isInteger(i) && i >= 0 && i < poll.options.length);
        const selected = poll.votes[i].includes(who);
        poll.votes = poll.votes.map((ids, j) =>
          poll.multiple && i !== j ? ids : ids.filter((id) => id !== who),
        );
        if (!selected) poll.votes[i].push(who);
        break;
      }
      default:
        throw Error('Action inconnue.');
    }
    if (state.messages.length < stored) messaging.prune(state);
    audit(state, who, op, server, roomServer, previous);
    community.recordPost(state, who, op);
    state.revision++;
    return state;
  }
  return {
    admin,
    community,
    messaging,
    medias,
    extras,
    sounds,
    spaces,
    groups,
    status,
    palette,
    normalize,
    key,
    validName,
    dm,
    initialState,
    apply,
    addUser,
    mayRead,
    snapshot,
    areFriends,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoModel;
