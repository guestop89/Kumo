'use strict';
// Modèles et règles exécutés à l’identique sur l’hôte et dans l’aperçu autonome.
const KumoSpacesModel = (() => {
  const templates = [
    { id: 'blank', label: 'Partir de zéro', icon: '', rooms: [], voice: ['Vocal'] },
    {
      id: 'gaming',
      label: 'Jeux vidéo',
      icon: 'Gamepad2',
      rooms: ['recherche-équipe', 'captures'],
      voice: ['Équipe 1', 'Équipe 2'],
    },
    {
      id: 'study',
      label: 'Études',
      icon: 'BookOpen',
      rooms: ['entraide', 'ressources', 'examens'],
      voice: ['Révisions'],
    },
    {
      id: 'circle',
      label: 'Entre amis',
      icon: 'UsersRound',
      rooms: ['sorties', 'bons-plans'],
      voice: ['Canapé'],
    },
    {
      id: 'club',
      label: 'Club',
      icon: 'Sparkles',
      rooms: ['agenda', 'projets', 'idées'],
      voice: ['Réunion'],
    },
    {
      id: 'arts',
      label: 'Création',
      icon: 'Palette',
      rooms: ['galerie', 'inspiration', 'avis'],
      voice: ['Atelier'],
    },
    {
      id: 'music',
      label: 'Musique',
      icon: 'Music',
      rooms: ['écoutes', 'concerts', 'compositions'],
      voice: ['Studio'],
    },
  ];
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const millisecondsPerHour = 3600000;
  const valid = (condition, error) => {
    if (!condition) throw Error(error);
  };

  function photo(value) {
    if (value === '' || value === null) return '';
    valid(
      typeof value === 'string' &&
        value.length < 160000 &&
        /^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[a-zA-Z0-9+/]+={0,2}$/.test(
          value,
        ),
      'L’image du serveur est invalide ou trop lourde.',
    );
    return value;
  }

  function channels(template, audience, id = '') {
    const base = templates.find((t) => t.id === template);
    valid(
      base && ['friends', 'community', 'later'].includes(audience),
      'Choisis un modèle et un public valides.',
    );
    const rooms = [];
    function add(suffix, group, name, topic = '') {
      rooms.push({ id: id + '-' + suffix, name, topic, group, icon: group === 2 ? 'Volume2' : 'Hash' });
    }
    if (audience === 'community') {
      add('welcome', 0, 'bienvenue', 'Présente ta communauté et ses règles.');
      add('news', 0, 'annonces', 'Les nouvelles du serveur');
    }
    add('main', 1, 'général');
    base.rooms.forEach((name, i) => add('text' + i, 1, name));
    if (audience === 'friends') add('photos', 1, 'souvenirs', 'Photos et moments partagés');
    base.voice.forEach((name, i) => add('voice' + i, 2, name));
    return rooms;
  }

  function create(state, who, op) {
    valid(
      typeof op.id === 'string' &&
        /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(op.id) &&
        !state.servers.some((s) => s.id === op.id),
      'Cet identifiant de serveur est indisponible.',
    );
    const name = typeof op.name === 'string' ? op.name.trim() : '';
    valid(
      name && name.length <= 32 && !/[\u0000-\u001f]/u.test(name),
      'Choisis un nom de 1 à 32 caractères.',
    );
    const template = op.template ?? 'blank';
    const audience = op.audience ?? 'later';
    const rooms = channels(template, audience, op.id);
    const emblem = op.emblem ?? templates.find((t) => t.id === template).icon;
    valid(
      [
        '',
        'UsersRound',
        'Gamepad2',
        'Music',
        'BookOpen',
        'Palette',
        'MoonStar',
        'Cloud',
        'Sparkles',
      ].includes(emblem),
      'Choisis une icône proposée par Kumo.',
    );
    state.servers.push({
      id: op.id,
      name,
      owner: who,
      members: [who],
      template,
      audience,
      emblem,
      photo: photo(op.photo ?? ''),
      channels: rooms,
    });
  }

  // Un code par serveur, généré sur l’hôte. L’état public des serveurs ne contient aucun code.
  const active = (invite) => invite.expiresAt > Date.now() && (!invite.limit || invite.uses < invite.limit);
  const managed = (s, who) => s && s.kind !== 'group' && s.owner === who && s.members.includes(who);
  function directory(state, who) {
    const invitations = state.spaceInvites || [];
    const owned = new Set(state.servers.filter((s) => managed(s, who)).map((s) => s.id));
    const last = state.spaceLastJoin?.[who];
    return {
      spaceInvites: invitations.filter((i) => owned.has(i.server) && active(i)).map((i) => ({ ...i })),
      joinedSpace: state.servers.some((s) => s.id === last && s.members.includes(who)) ? last : null,
    };
  }
  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes, (b) => alphabet[b & 31])
      .join('')
      .match(/.{8}/g)
      .join('-');
  }
  function normalizeCode(raw) {
    if (typeof raw !== 'string' || raw.length > 128) return '';
    const plain = raw.trim().toUpperCase().replace(/[-\s]/g, '');
    return plain.length === 24 ? plain.match(/.{8}/g)?.join('-') : '';
  }
  function issue(state, who, op) {
    const server = state.servers.find((s) => s.id === op.server);
    valid(managed(server, who), 'Seul le propriétaire du serveur peut gérer les invitations.');
    const invitations = (state.spaceInvites || []).filter(active);
    const current = invitations.find((i) => i.server === server.id);
    if (op.type === 'space-revoke') {
      valid(current && current.code === op.code, 'Cette invitation n’est plus active.');
      state.spaceInvites = invitations.filter((i) => i !== current);
      return;
    }
    valid(!current, 'Un code est déjà actif. Ferme puis rouvre les invitations pour le retrouver.');
    const hours = op.hours ?? 168;
    const limit = op.limit ?? 0;
    valid(
      [1, 24, 168].includes(hours) && [0, 1, 5, 10, 25].includes(limit),
      'Paramètres d’invitation invalides.',
    );
    let code;
    do code = generate();
    while (invitations.some((i) => i.code === code));
    invitations.push({
      server: server.id,
      code,
      expiresAt: Date.now() + hours * millisecondsPerHour,
      limit,
      uses: 0,
    });
    state.spaceInvites = invitations;
  }
  function join(state, who, op) {
    const code = normalizeCode(op.code);
    const invite = (state.spaceInvites || []).find((i) => i.code === code && active(i));
    const server = invite && state.servers.find((s) => s.id === invite.server && s.kind !== 'group');
    valid(
      server && !state.banned?.[server.owner],
      'Ce code est invalide, expiré ou révoqué. Vérifie que tu utilises le même service Kumo.',
    );
    valid(
      !state.spaceExclusions?.[server.id]?.includes(who),
      'Tu ne peux plus rejoindre ce serveur par code. Contacte son propriétaire.',
    );
    valid(!server.members.includes(who), 'Tu fais déjà partie de ce serveur.');
    server.members.push(who);
    invite.uses++;
    (state.spaceLastJoin ||= {})[who] = server.id;
    if (!active(invite)) state.spaceInvites = state.spaceInvites.filter((i) => i !== invite);
  }
  // Exclusion explicite, départ volontaire et transfert de propriété ont des effets différents.
  function depart(state, server, member, removed) {
    if (server.kind === 'group') return;
    if (state.spaceLastJoin?.[member] === server.id) delete state.spaceLastJoin[member];
    if (server.owner === member && state.spaceInvites) {
      state.spaceInvites = state.spaceInvites.filter((i) => i.server !== server.id);
    }
    if (server.members.length === 1) {
      if (state.spaceExclusions) delete state.spaceExclusions[server.id];
      return;
    }
    if (removed) {
      const excluded = ((state.spaceExclusions ||= {})[server.id] ||= []);
      if (!excluded.includes(member)) excluded.push(member);
    } else if (state.spaceExclusions?.[server.id]) {
      // Un membre précédemment exclu peut avoir été réadmis directement par le propriétaire.
      state.spaceExclusions[server.id] = state.spaceExclusions[server.id].filter((id) => id !== member);
    }
  }

  function apply(state, who, op) {
    valid(
      Number.isSafeInteger(who) && state.people[who]?.id === who && !state.banned?.[who],
      'Connexion requise.',
    );
    switch (op.type) {
      case 'space-create':
        return create(state, who, op);
      case 'space-invite':
      case 'space-revoke':
        return issue(state, who, op);
      case 'space-join':
        return join(state, who, op);
      default:
        throw Error('Action inconnue.');
    }
  }
  return { templates, channels, directory, apply, depart, photo };
})();
if (typeof module !== 'undefined') module.exports = KumoSpacesModel;
