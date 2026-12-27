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
    valid(!op.emblem, 'Choisis une image ou garde les initiales.');
    state.servers.push({
      id: op.id,
      name,
      owner: who,
      members: [who],
      template,
      audience,
      photo: photo(op.photo ?? ''),
      channels: rooms,
    });
  }

  // Les droits sont locaux au serveur. « admin » ne donne aucun droit sur l’hôte.
  const defaults = ['write', 'attach', 'react', 'poll', 'pin', 'voice'];
  // « mention » autorise @everyone. Absent des droits de départ, il se donne à tous ou par rôle.
  const shared = [...defaults, 'mention'];
  const permissions = [...shared, 'invite', 'emoji', 'moderate', 'remove', 'admin'];
  const rolesOf = (s, id) => (s?.roles || []).filter((r) => r.members.includes(id));
  function can(s, who, permission, c) {
    if (!s || s.kind === 'group' || !s.members.includes(who)) return false;
    const roles = rolesOf(s, who);
    if (s.owner === who || roles.some((r) => r.permissions.includes('admin'))) return true;
    const granted = (key) =>
      (s.everyone ?? defaults).includes(key) || roles.some((r) => r.permissions.includes(key));
    // null = tous les membres ; [] = uniquement les administrateurs.
    const included = (ids) => ids == null || roles.some((r) => ids.includes(r.id));
    if (c && !included(c.access)) return false;
    if (permission === 'read') return c?.group !== 2 || granted('voice');
    if (['write', 'attach', 'poll', 'mention'].includes(permission) && (!granted('write') || !included(c?.writers)))
      return false;
    return granted(permission);
  }
  function canRemove(s, who, target) {
    if (target === s.owner || target === who || !can(s, who, 'remove')) return false;
    if (s.owner === who) return true;
    if (can(s, target, 'admin')) return false;
    if (can(s, who, 'admin')) return true;
    const rank = (id) => {
      const index = s.roles.findIndex((r) => r.members.includes(id));
      return index < 0 ? s.roles.length : index;
    };
    return rank(who) < rank(target);
  }
  function ids(s, values) {
    valid(
      Array.isArray(values) && values.length <= 40 && values.every((id) => s.roles?.some((r) => r.id === id)),
      'Ce rôle n’existe plus.',
    );
    return [...new Set(values)];
  }
  const checked = (values, choices) => {
    valid(
      Array.isArray(values) && values.length <= choices.length && values.every((p) => choices.includes(p)),
      'Vérifie les permissions choisies.',
    );
    return [...new Set(values)];
  };
  // Les anciennes installations ne stockaient qu’un groupe numérique.
  // La catégorie est désormais indépendante du type vocal ou textuel du salon.
  const categoryNames = ['Informations', 'Salons textuels', 'Salons vocaux'];
  const categories = (s) => s.categories ?? categoryNames.map((name, i) => ({ id: String(i), name }));
  const categoryOf = (c) => c.category ?? String(c.group);
  function color(value) {
    valid(typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value), 'Couleur invalide.');
    return value;
  }
  function placement(s, category, group) {
    valid([0, 1, 2].includes(group), 'Type de salon inconnu.');
    const id = category === undefined ? String(group) : category;
    valid(
      categories(s).some((c) => c.id === id),
      'Cette catégorie n’existe plus.',
    );
    return { category: id, group: group === 2 ? 2 : id === '0' && group === 0 ? 0 : 1 };
  }
  function manageCategory(s, op) {
    const list = categories(s);
    const index = list.findIndex((c) => c.id === op.id);
    const current = list[index];
    if (op.id != null || op.type !== 'space-category') valid(current, 'Cette catégorie n’existe plus.');
    if (op.type === 'space-delete-category') {
      valid(
        !s.channels.some((c) => categoryOf(c) === op.id),
        'Déplace d’abord les salons de cette catégorie.',
      );
      list.splice(index, 1);
    } else if (op.type === 'space-rank-category') {
      const other = index + op.delta;
      valid([-1, 1].includes(op.delta) && list[other], 'Déplacement impossible.');
      [list[index], list[other]] = [list[other], current];
    } else {
      const name = typeof op.name === 'string' ? op.name.normalize('NFKC').trim() : '';
      valid(
        name &&
          name.length <= 32 &&
          !/[\u0000-\u001f]/u.test(name) &&
          !list.some((c) => c !== current && c.name.toLowerCase() === name.toLowerCase()),
        'Choisis un nom de catégorie unique de 1 à 32 caractères.',
      );
      valid(current || list.length < 40, 'Limite de 40 catégories atteinte.');
      const values = { name, color: color(op.color) };
      if (current) Object.assign(current, values);
      else list.push({ ...values, id: crypto.randomUUID() });
    }
    s.categories = list;
  }
  const voiceLimits = (s, user) => s?.voiceLimits?.[user] || {};
  function canSilence(s, who, member) {
    return (
      can(s, who, 'admin') &&
      member !== who &&
      s.members.includes(member) &&
      (s.owner === who || !can(s, member, 'admin'))
    );
  }
  // power : « founder » agit comme le propriétaire, « moderator » comme un administrateur.
  function manage(s, who, op, power = '') {
    valid(power || can(s, who, 'admin'), 'Administration du serveur requise.');
    const owner = s.owner === who || power === 'founder';
    const roles = s.roles || [];
    const role = roles.find((r) => r.id === op.id);
    const protectedRole = (r) => r.permissions.includes('admin');
    const editable = (r) => owner || !protectedRole(r);
    switch (op.type) {
      case 'space-category':
      case 'space-delete-category':
      case 'space-rank-category':
        return manageCategory(s, op);
      case 'space-voice': {
        valid(canSilence(s, who, op.member), 'Ce membre est protégé ou absent.');
        valid(
          ['mute', 'deaf'].includes(op.limit) && typeof op.enabled === 'boolean',
          'Restriction vocale invalide.',
        );
        const limits = { ...voiceLimits(s, op.member) };
        if (op.enabled) limits[op.limit] = true;
        else delete limits[op.limit];
        if (limits.mute || limits.deaf) (s.voiceLimits ||= {})[op.member] = limits;
        else if (s.voiceLimits) delete s.voiceLimits[op.member];
        break;
      }
      case 'space-everyone':
        s.everyone = checked(op.permissions, shared);
        break;
      case 'space-assign': {
        valid(
          s.members.includes(op.member) && (owner || !can(s, op.member, 'admin')),
          'Ce membre est protégé.',
        );
        const wanted = ids(s, op.roles);
        for (const r of roles) {
          if (wanted.includes(r.id) === r.members.includes(op.member)) continue;
          valid(editable(r), 'Seul le propriétaire peut nommer des administrateurs.');
        }
        for (const r of roles)
          r.members = wanted.includes(r.id)
            ? [...new Set([...r.members, op.member])]
            : r.members.filter((x) => x !== op.member);
        break;
      }
      case 'space-role': {
        valid(op.id == null || (role && editable(role)), 'Ce rôle est protégé ou a été supprimé.');
        valid(role || roles.length < 40, 'Limite de 40 rôles atteinte.');
        const name = typeof op.name === 'string' ? op.name.normalize('NFKC').trim() : '';
        valid(
          name &&
            name.length <= 28 &&
            !/[\u0000-\u001f]/u.test(name) &&
            !roles.some((r) => r !== role && r.name.toLowerCase() === name.toLowerCase()),
          'Choisis un nom de rôle unique de 1 à 28 caractères.',
        );
        valid(typeof op.color === 'string' && /^#[0-9a-f]{6}$/i.test(op.color), 'Couleur invalide.');
        const values = { name, color: op.color, permissions: checked(op.permissions, permissions) };
        valid(editable(values), 'Seul le propriétaire peut créer un rôle administrateur.');
        if (role) Object.assign(role, values);
        else (s.roles ||= []).push({ ...values, id: crypto.randomUUID(), members: [] });
        break;
      }
      case 'space-delete-role':
        valid(role && editable(role), 'Ce rôle est protégé ou a été supprimé.');
        s.roles = roles.filter((r) => r !== role);
        for (const c of s.channels)
          for (const field of ['access', 'writers'])
            if (c[field]) c[field] = c[field].filter((id) => id !== op.id);
        break;
      case 'space-rank': {
        valid(role && editable(role) && [1, -1].includes(op.delta), 'Ce rôle ne peut pas être déplacé.');
        const i = roles.indexOf(role),
          j = i + op.delta;
        valid(roles[j] && editable(roles[j]), 'Ce rôle ne peut pas être déplacé.');
        [roles[i], roles[j]] = [roles[j], roles[i]];
        break;
      }
      case 'space-move': {
        const c = s.channels.find((item) => item.id === op.id);
        const destination = placement(s, op.category, op.group ?? c?.group);
        const { category, group } = destination;
        valid(
          c && [0, 1, 2].includes(group) && (group === 2) === (c.group === 2),
          'Le type du salon ne peut pas changer pendant un déplacement.',
        );
        const rest = s.channels.filter((item) => item !== c);
        valid(
          category === categoryOf(c) ||
            !rest.some(
              (x) =>
                categoryOf(x) === category &&
                x.name.normalize('NFKC').toLowerCase() === c.name.normalize('NFKC').toLowerCase(),
            ),
          'Un salon porte déjà ce nom dans cette catégorie.',
        );
        valid(
          (group === 1 && c.access == null) || rest.some((x) => x.group === 1 && x.access == null),
          'Conserve un salon textuel ouvert à tous.',
        );
        const at =
          op.before == null
            ? rest.length
            : rest.findIndex((x) => x.id === op.before && categoryOf(x) === category);
        valid(at >= 0, 'Ce salon a changé de place. Réessaie.');
        Object.assign(c, destination);
        rest.splice(at, 0, c);
        s.channels = rest;
        break;
      }
    }
  }

  function access(s, c, op) {
    const next = {};
    for (const key of ['access', 'writers']) {
      if (!Object.hasOwn(op, key)) continue;
      next[key] = op[key] === null ? null : ids(s, op[key]);
    }
    valid(
      c.group !== 1 ||
        next.access == null ||
        s.channels.some((x) => x !== c && x.group === 1 && x.access == null),
      'Conserve un salon textuel ouvert à tous.',
    );
    return next;
  }
  // Un code par serveur, généré sur l’hôte. L’état public des serveurs ne contient aucun code.
  const active = (invite) => invite.expiresAt > Date.now() && (!invite.limit || invite.uses < invite.limit);
  const managed = (s, who) => can(s, who, 'invite');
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
    valid(managed(server, who), 'Droit de gérer les invitations requis.');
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
    if (server.voiceLimits) delete server.voiceLimits[member];
    // Un nouveau propriétaire doit pouvoir reprendre la gestion du vocal.
    if (server.owner === member && server.voiceLimits)
      delete server.voiceLimits[server.members.find((id) => id !== member)];
    for (const role of server.roles || []) role.members = role.members.filter((id) => id !== member);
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
  return {
    categories,
    categoryOf,
    categoryNames,
    color,
    placement,
    voiceLimits,
    canSilence,
    templates,
    channels,
    directory,
    apply,
    depart,
    photo,
    can,
    rolesOf,
    canRemove,
    manage,
    access,
    permissions,
    defaults,
    shared,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoSpacesModel;
