'use strict';
// Aucune préférence privée ne transite dans une fiche publique.
const KumoCommunity = (() => {
  const languages = Object.freeze({
    fr: 'Français',
    en: 'Anglais',
    de: 'Allemand',
    es: 'Espagnol',
    it: 'Italien',
    pt: 'Portugais',
    nl: 'Néerlandais',
    pl: 'Polonais',
    tr: 'Turc',
    uk: 'Ukrainien',
    ar: 'Arabe',
    ja: 'Japonais',
    ko: 'Coréen',
    zh: 'Chinois',
    ru: 'Russe',
    hi: 'Hindi',
  });
  const defaults = {
    friendRequests: true,
    shareActivity: false,
    typing: true,
    showOnline: true,
    notifications: true,
    friendAlerts: true,
    previews: true,
    sounds: false,
    compact: false,
    reducedMotion: false,
    contrast: false,
    showPictures: true,
    showReactions: true,
    largeText: false,
    enterSend: true,
    clock24: true,
    muteJoin: false,
    echo: true,
    noise: true,
    gain: true,
    volume: 80,
  };
  const ensure = (ok, reason = 'Action indisponible.') => {
    if (!ok) throw Error(reason);
  };
  function language(value) {
    ensure(typeof value === 'string' && Object.hasOwn(languages, value), 'Choisis un badge de langue.');
    return value;
  }
  function active(s, id) {
    return Number.isSafeInteger(id) && id >= 0 && !!s.people[id] && !s.banned?.[id];
  }
  function admin(s, id) {
    return active(s, id) && (id === 0 || s.people[id].admin === true);
  }
  // Les politiques sont communes à cet hôte, indépendantes des rôles de chaque serveur.
  const rules = Object.freeze({
    registrations: 'Inscriptions',
    requests: 'Demandes d’amis',
    servers: 'Création de serveurs',
    groups: 'Création de groupes',
    invitations: 'Invitations et codes',
    posting: 'Écriture dans les salons et groupes',
    images: 'Images en pièce jointe',
    polls: 'Création de sondages',
    reactions: 'Réactions',
  });
  const slowValues = Object.freeze([0, 5, 15, 30, 60, 300]);
  function policy(s) {
    return {
      ...Object.fromEntries(Object.keys(rules).map((k) => [k, s.policy?.[k] !== false])),
      slow: s.policy?.slow || 0,
    };
  }
  function registration(s) {
    ensure(
      !s.people.length || s.policy?.registrations !== false,
      'Les inscriptions sont fermées sur cet hôte.',
    );
  }
  function guard(s, who, op) {
    if (admin(s, who)) return;
    const requireRule = (key) =>
      ensure(s.policy?.[key] !== false, rules[key] + ' · option désactivée par l’administration.');
    if (op.type === 'request') requireRule('requests');
    if (['server', 'space-create'].includes(op.type)) requireRule('servers');
    if (op.type === 'group') requireRule('groups');
    if (
      ['member', 'space-invite', 'space-join'].includes(op.type) ||
      (['group', 'server'].includes(op.type) && op.members?.length)
    )
      requireRule('invitations');
    if (!['post', 'edit', 'poll', 'react', 'vote', 'pin', 'close-poll'].includes(op.type)) return;
    const now = Date.now();
    const until = s.timeouts?.[who];
    if (until > now)
      throw Error(
        'Envoi suspendu temporairement. Réessaie dans ' + Math.ceil((until - now) / 60000) + ' min.',
      );
    const sends = op.type === 'post' || op.type === 'poll';
    const channel = sends ? op.channel : s.messages.find((m) => m.id === op.id)?.channel;
    if (typeof channel !== 'string' || channel.startsWith('dm-')) return;
    requireRule('posting');
    const space = s.servers.find((x) => x.members.includes(who) && x.channels.some((c) => c.id === channel));
    if (space?.readOnly) throw Error('Cet espace a été placé en lecture seule par l’administration.');
    if (op.type === 'react') requireRule('reactions');
    if (op.type === 'poll') requireRule('polls');
    if (op.type === 'post' && op.image) requireRule('images');
    if (sends && s.policy?.slow) {
      const last = s.lastPost?.[who] || 0;
      const remaining = last + s.policy.slow * 1000 - now;
      if (remaining > 0) throw Error('Mode lent · réessaie dans ' + Math.ceil(remaining / 1000) + ' s.');
    }
  }
  function recordPost(s, who, op) {
    if (
      s.policy?.slow &&
      ['post', 'poll'].includes(op.type) &&
      !op.channel.startsWith('dm-') &&
      !admin(s, who)
    )
      (s.lastPost ||= {})[who] = Date.now();
  }
  const prefs = (s, id) => s.preferences?.[id] || {};
  function settings(s, who) {
    const p = prefs(s, who);
    return {
      ...defaults,
      ...p,
      blocked: [...(p.blocked || [])],
      favorites: [...(p.favorites || [])],
      notes: { ...p.notes },
    };
  }
  function blocked(s, a, b) {
    return (
      prefs(s, a).blocked?.includes(b) || prefs(s, b).blocked?.includes(a) || !active(s, a) || !active(s, b)
    );
  }
  function allow(s, who, to) {
    return !blocked(s, who, to) && prefs(s, to).friendRequests !== false;
  }
  function media(value, banner = false) {
    if (value === null || value === '') return '';
    ensure(
      typeof value === 'string' &&
        value.length <= (banner ? 360000 : 150000) &&
        /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value),
      'Image trop lourde ou format invalide.',
    );
    return value;
  }
  function profile(op) {
    const details = {};
    if (Object.hasOwn(op, 'langue')) details.langue = language(op.langue);
    if (Object.hasOwn(op, 'bio'))
      details.bio = String(op.bio ?? '')
        .trim()
        .slice(0, 320);
    if (Object.hasOwn(op, 'photo')) details.photo = media(op.photo);
    if (Object.hasOwn(op, 'banner')) details.banner = media(op.banner, true);
    if (Object.hasOwn(op, 'tint')) {
      ensure(/^#[0-9a-f]{6}$/i.test(op.tint));
      details.tint = op.tint;
    }
    return details;
  }
  function visible(s, who, p, online, limited = false) {
    const own = p.id === who,
      privatePrefs = prefs(s, p.id);
    const hidden = limited || (!own && (blocked(s, who, p.id) || privatePrefs.showOnline === false));
    const status = hidden || (online && !online.has(p.id)) ? 'offline' : p.status;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      status,
      activity:
        !own && (hidden || status === 'offline' || privatePrefs.shareActivity !== true) ? '' : p.activity,
      photo: p.photo || '',
      banner: limited ? '' : p.banner || '',
      tint: p.tint || p.color,
      bio: limited ? '' : p.bio || '',
      langue: p.langue || 'fr',
      createdAt: p.createdAt || null,
      trackedAt: p.trackedAt || null,
      admin: admin(s, p.id),
      badges: p.badges || [],
    };
  }
  function directory(s, who) {
    const meta = { settings: settings(s, who), badgeCatalog: s.badges || [], rules: policy(s) };
    if (admin(s, who)) {
      const now = Date.now();
      const invites = new Set(
        (s.spaceInvites || [])
          .filter((i) => i.expiresAt > now && (!i.limit || i.uses < i.limit))
          .map((i) => i.server),
      );
      meta.moderation = {
        policy: policy(s),
        members: s.people.map((p) => ({
          id: p.id,
          name: p.name,
          admin: admin(s, p.id),
          langue: p.langue || 'fr',
          badges: p.badges || [],
          banned: !!s.banned?.[p.id],
          until: s.timeouts?.[p.id] > now ? s.timeouts[p.id] : null,
          createdAt: p.createdAt || null,
        })),
        spaces: s.servers.map((space) => ({
          id: space.id,
          name: space.name,
          owner: space.owner,
          members: space.members.slice(),
          group: space.kind === 'group',
          channels: space.channels.length,
          readOnly: !!space.readOnly,
          invite: invites.has(space.id),
        })),
        history: s.moderationLog || [],
      };
    }
    return meta;
  }
  function touch(s, who) {
    return ((s.preferences ||= {})[who] ||= {});
  }
  function list(s, who, key, id, on) {
    const p = touch(s, who),
      items = new Set(p[key] || []);
    if (on) items.add(id);
    else items.delete(id);
    p[key] = [...items];
  }
  function separate(s, a, b) {
    s.relationships = s.relationships.filter(
      (r) => !((r.from === a && r.to === b) || (r.from === b && r.to === a)),
    );
    list(s, a, 'favorites', b, false);
    list(s, b, 'favorites', a, false);
  }
  function apply(s, who, op, spaces) {
    const id = op.member;
    if (op.type === 'preferences') {
      const patch = {};
      ensure(op.values && typeof op.values === 'object');
      for (const [key, value] of Object.entries(op.values)) {
        ensure(Object.hasOwn(defaults, key) && typeof value === typeof defaults[key]);
        if (key === 'volume') ensure(Number.isInteger(value) && value >= 0 && value <= 100);
        patch[key] = value;
      }
      Object.assign(touch(s, who), patch);
      return;
    }
    if (['note', 'block', 'favorite'].includes(op.type)) {
      ensure(Number.isSafeInteger(id) && s.people[id]);
      if (op.type === 'note') {
        ensure(typeof op.text === 'string' && op.text.length <= 800);
        const notes = (touch(s, who).notes ||= {});
        if (op.text.trim()) notes[id] = op.text.trim();
        else delete notes[id];
      } else if (op.type === 'block') {
        ensure(who !== id && typeof op.blocked === 'boolean');
        if (op.blocked) separate(s, who, id);
        list(s, who, 'blocked', id, op.blocked);
      } else {
        ensure(
          typeof op.favorite === 'boolean' &&
            s.relationships.some(
              (r) => r.accepted && [r.from, r.to].includes(who) && [r.from, r.to].includes(id) && id !== who,
            ),
        );
        list(s, who, 'favorites', id, op.favorite);
      }
      return;
    }
    ensure(op.type === 'moderate' && admin(s, who), 'Accès réservé à l’administration.');
    const badges = (s.badges ||= []);
    const badge = badges.find((b) => b.id === op.badge);
    let description = '';
    if (op.action === 'policy') {
      const key = op.key;
      if (key === 'slow') {
        ensure(slowValues.includes(op.value), 'Délai non pris en charge.');
        description = op.value ? 'Mode lent · ' + op.value + ' s' : 'Mode lent désactivé';
        if (!op.value) delete s.lastPost;
      } else {
        ensure(typeof key === 'string' && Object.hasOwn(rules, key) && typeof op.value === 'boolean');
        description = (op.value ? 'Activation · ' : 'Désactivation · ') + rules[key];
      }
      (s.policy ||= {})[key] = op.value;
    } else if (['read-only', 'revoke-invites'].includes(op.action)) {
      const space = s.servers.find((x) => x.id === op.server);
      ensure(space, 'Cet espace n’existe plus.');
      if (op.action === 'read-only') {
        ensure(typeof op.value === 'boolean');
        space.readOnly = op.value;
        description = (op.value ? 'Lecture seule' : 'Fin de la lecture seule') + ' · ' + space.name;
      } else {
        ensure(
          s.spaceInvites?.some((i) => i.server === space.id),
          'Aucun code à révoquer.',
        );
        s.spaceInvites = s.spaceInvites.filter((i) => i.server !== space.id);
        description = 'Révocation des invitations · ' + space.name;
      }
    } else if (op.action === 'badge-create' || op.action === 'badge-edit') {
      const name = typeof op.name === 'string' ? op.name.trim() : '';
      ensure(
        /^[\p{L}\p{N} _.-]{1,20}$/u.test(name) &&
          !/^admin$/i.test(name.normalize('NFKC')) &&
          !badges.some(
            (b) =>
              (op.action === 'badge-create' || b !== badge) && b.name.toLowerCase() === name.toLowerCase(),
          ),
        'Choisis un nom de badge unique.',
      );
      ensure(/^#[a-f0-9]{6}$/i.test(op.color) && typeof op.color === 'string');
      if (op.action === 'badge-create') {
        ensure(badges.length < 24, 'Maximum de 24 badges personnalisés.');
        badges.push({ id: crypto.randomUUID(), name, color: op.color });
        description = 'Création du badge ' + name;
      } else {
        ensure(badge);
        Object.assign(badge, { name, color: op.color });
        description = 'Modification du badge ' + name;
      }
    } else if (op.action === 'badge-delete') {
      ensure(badge);
      s.badges = badges.filter((b) => b !== badge);
      for (const p of s.people) if (p.badges) p.badges = p.badges.filter((b) => b !== op.badge);
      description = 'Suppression du badge ' + badge.name;
    } else {
      ensure(Number.isSafeInteger(id) && s.people[id]);
      const target = s.people[id];
      ensure(who === 0 || who === id || (id !== 0 && !target.admin), 'Ce compte est protégé.');
      if (op.action === 'assign') {
        ensure(badge && typeof op.value === 'boolean');
        const set = new Set(target.badges || []);
        if (op.value) set.add(badge.id);
        else set.delete(badge.id);
        target.badges = [...set];
        description = (op.value ? 'Ajout' : 'Retrait') + ' du badge ' + badge.name;
      } else if (op.action === 'language') {
        target.langue = language(op.langue);
        description = 'Badge de langue modifié';
      } else if (op.action === 'role') {
        ensure(
          who === 0 && id !== 0 && active(s, id) && typeof op.value === 'boolean',
          'Seul le fondateur peut attribuer ou retirer le rôle ADMIN.',
        );
        target.admin = op.value;
        if (op.value && s.timeouts) delete s.timeouts[id];
        description = op.value ? 'Attribution du rôle ADMIN' : 'Retrait du rôle ADMIN';
      } else {
        ensure(id !== 0 && id !== who && (!target.admin || who === 0), 'Ce compte est protégé.');
        if (op.action === 'timeout') {
          ensure(active(s, id) && !admin(s, id), 'Ce compte est protégé.');
          ensure([0, 10, 60, 1440, 10080].includes(op.minutes), 'Durée non prise en charge.');
          const timeouts = (s.timeouts ||= {});
          if (op.minutes) timeouts[id] = Date.now() + op.minutes * 60000;
          else delete timeouts[id];
          description = op.minutes ? 'Écriture suspendue · ' + op.minutes + ' min' : 'Écriture rétablie';
        } else if (op.action === 'ban') {
          ensure(active(s, id));
          (s.banned ||= {})[id] = Date.now();
          target.admin = false;
          if (s.timeouts) delete s.timeouts[id];
          for (const r of s.relationships.slice())
            if (r.from === id || r.to === id) separate(s, r.from, r.to);
          description = 'Bannissement permanent';
        } else if (op.action === 'unban') {
          ensure(s.banned?.[id]);
          delete s.banned[id];
          description = 'Levée du bannissement';
        } else if (op.action === 'kick') {
          ensure(active(s, id));
          description = 'Déconnexion de toutes les sessions';
        } else if (op.action === 'clear-profile') {
          Object.assign(target, { bio: '', photo: '', banner: '', activity: '' });
          description = 'Retrait des éléments du profil';
        } else if (op.action === 'remove') {
          const space = s.servers.find((x) => x.id === op.server);
          ensure(
            space && space.members.includes(id) && space.owner !== id,
            'Impossible de retirer le propriétaire.',
          );
          spaces.depart(s, space, id, true);
          space.members = space.members.filter((member) => member !== id);
          description = 'Exclusion de ' + space.name;
        } else throw Error('Action inconnue.');
      }
    }
    s.moderationLog = [
      {
        by: who,
        target: [
          'role',
          'assign',
          'language',
          'timeout',
          'kick',
          'ban',
          'unban',
          'clear-profile',
          'remove',
        ].includes(op.action)
          ? id
          : null,
        description,
        time: Date.now(),
      },
      ...(s.moderationLog || []),
    ].slice(0, 100);
  }
  return {
    languages,
    language,
    active,
    admin,
    rules,
    slowValues,
    guard,
    registration,
    recordPost,
    settings,
    prefs,
    allow,
    blocked,
    profile,
    visible,
    directory,
    apply,
    separate,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoCommunity;
