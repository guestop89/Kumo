'use strict';
// Aucune préférence privée ne transite dans une fiche publique.
const KumoCommunity = (() => {
  const extras = typeof module === 'undefined' ? KumoProfileModel : require('./profile-model.js');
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
    bubbleFriends: false,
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
    systemAlerts: true,
    systemContent: true,
    muteJoin: false,
    echo: true,
    noise: true,
    gain: true,
    volume: 80,
    callSounds: true,
    callEffects: true,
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
    return active(s, id) && id === (s.founderId ?? 0) && s.founderVerified === true;
  }
  // Nommé par le fondateur, sans aucun droit sur lui ni sur les autres modérateurs.
  // Équipe : cofondateur (tous les droits, sauf sur le fondateur et les autres cofondateurs), admin, modérateur.
  function staff(s, id) {
    if (!active(s, id) || admin(s, id)) return '';
    const level = s.people[id].staff;
    return ['cofounder', 'admin'].includes(level) ? level : s.people[id].moderator === true ? 'moderator' : '';
  }
  const moderator = (s, id) => !!staff(s, id);
  // Les politiques sont communes à cet hôte, indépendantes des rôles de chaque serveur.
  const rules = Object.freeze({
    registrations: 'Inscriptions',
    requests: 'Demandes d’amis',
    servers: 'Création de serveurs',
    groups: 'Création de groupes',
    invitations: 'Invitations et codes',
    posting: 'Écriture dans les salons et groupes',
    images: 'Images et fichiers joints',
    polls: 'Création de sondages',
    reactions: 'Réactions',
    pins: 'Épinglage de messages',
    profiles: 'Personnalisation du profil',
    activity: 'Partage de l’activité',
    channels: 'Création de salons et catégories',
    sounds: 'Ajout de sons',
    direct: 'Écriture en message privé',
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
  function permitted(s, who, key) {
    return (
      active(s, who) && (admin(s, who) || (s.policy?.[key] !== false && !s.denied?.[who]?.includes(key)))
    );
  }
  function guard(s, who, op) {
    if (admin(s, who)) return;
    const requireRule = (key) =>
      ensure(permitted(s, who, key), '{libelle} · option désactivée par l’administration.'.replace('{libelle}', rules[key]));
    if (op.type === 'profile' && !permitted(s, who, 'profiles')) {
      // Même sous restriction, le membre garde la possibilité de masquer sa présence.
      const user = s.people[who];
      if (
        [
          'name',
          'avatar',
          'photo',
          'banner',
          'bio',
          'langue',
          'activity',
          'tint',
          'accent',
          'pronouns',
          'bannerX',
          'bannerY',
          'bannerZoom',
          'shape',
        ].some(
          (key) =>
            (Object.hasOwn(op, key) || key === 'activity') &&
            (op[key] ?? '') !== (user[key] ?? (key === 'tint' ? user.color : '')),
        )
      )
        requireRule('profiles');
    }
    if (op.type === 'channel' || (op.type === 'space-category' && op.id == null)) requireRule('channels');
    if (op.type === 'sound-add') requireRule('sounds');
    if (op.type === 'request') requireRule('requests');
    if (['server', 'space-create'].includes(op.type)) requireRule('servers');
    if (op.type === 'group') requireRule('groups');
    if (
      ['member', 'space-invite', 'space-join'].includes(op.type) ||
      (['group', 'server'].includes(op.type) && op.members?.length)
    )
      requireRule('invitations');
    if (!['post', 'edit', 'poll', 'react', 'vote', 'pin', 'close-poll', 'thread-create', 'thread-edit'].includes(op.type)) return;
    const now = Date.now();
    const until = s.timeouts?.[who];
    if (until > now)
      throw Error(
        'Envoi suspendu temporairement. Réessaie dans {n} min.'.replace('{n}', Math.ceil((until - now) / 60000)),
      );
    const sends = op.type === 'post' || op.type === 'poll';
    const channel = sends ? op.channel : s.messages.find((m) => m.id === op.id)?.channel;
    if (typeof channel !== 'string') return;
    if (channel.startsWith('dm-')) return requireRule('direct');
    if (op.type === 'pin') requireRule('pins');
    requireRule('posting');
    const space = s.servers.find((x) => x.members.includes(who) && x.channels.some((c) => c.id === channel));
    if (space?.readOnly) throw Error('Cet espace a été placé en lecture seule par l’administration.');
    if (op.type === 'react') requireRule('reactions');
    if (op.type === 'poll') requireRule('polls');
    if (op.type === 'post' && (op.image || op.files?.length || op.gif)) requireRule('images');
    if (sends && space?.slow) {
      const remaining = (s.spacePosts?.[space.id]?.[who] || 0) + space.slow * 1000 - now;
      if (remaining > 0)
        throw Error('Mode lent de cet espace · réessaie dans {n} s.'.replace('{n}', Math.ceil(remaining / 1000)));
    }
    if (sends && s.policy?.slow) {
      const last = s.lastPost?.[who] || 0;
      const remaining = last + s.policy.slow * 1000 - now;
      if (remaining > 0) throw Error('Mode lent · réessaie dans {n} s.'.replace('{n}', Math.ceil(remaining / 1000)));
    }
  }
  function recordPost(s, who, op) {
    if (!['post', 'poll'].includes(op.type) || op.channel.startsWith('dm-') || admin(s, who)) return;
    if (s.policy?.slow) (s.lastPost ||= {})[who] = Date.now();
    const local = s.servers.find((room) => room.slow && room.channels.some((c) => c.id === op.channel));
    if (local) ((s.spacePosts ||= {})[local.id] ||= {})[who] = Date.now();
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
  function profile(op, user) {
    const details = {};
    if (['fr', 'en', 'es', 'ru', 'zh', 'ja'].includes(op.locale)) details.locale = op.locale;
    if (op.welcomed === true) details.welcomed = true;
    if (Object.hasOwn(op, 'langue')) {
      details.langue = language(op.langue);
      if (details.langue !== user?.langue) details.langueAt = Date.now();
    }
    if (Object.hasOwn(op, 'bio'))
      details.bio = String(op.bio ?? '')
        .trim()
        .slice(0, 320);
    if (Object.hasOwn(op, 'photo')) details.photo = media(op.photo);
    if (Object.hasOwn(op, 'banner')) details.banner = media(op.banner, true);
    if (Object.hasOwn(op, 'pronouns')) {
      ensure(typeof op.pronouns === 'string' && op.pronouns.length <= 32, 'Pronoms trop longs.');
      details.pronouns = op.pronouns.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim();
    }
    for (const key of ['tint', 'accent'])
      if (Object.hasOwn(op, key)) {
        ensure(typeof op[key] === 'string' && /^#[0-9a-f]{6}$/i.test(op[key]));
        details[key] = op[key];
      }
    if (Object.hasOwn(op, 'shape')) {
      ensure(['round', 'soft', 'square'].includes(op.shape));
      details.shape = op.shape;
    }
    for (const key of ['bannerX', 'bannerY', 'bannerZoom'])
      if (Object.hasOwn(op, key)) {
        const zoom = key === 'bannerZoom';
        ensure(Number.isInteger(op[key]) && op[key] >= (zoom ? 100 : 0) && op[key] <= (zoom ? 250 : 100));
        details[key] = op[key];
      }
    return details;
  }
  function visible(s, who, p, online, limited = false) {
    const own = p.id === who,
      privatePrefs = prefs(s, p.id);
    const hidden = limited || (!own && (blocked(s, who, p.id) || privatePrefs.showOnline === false));
    const status =
      hidden || (online && !online.has(p.id))
        ? 'offline'
        : p.status === 'work' && !admin(s, p.id)
          ? 'online'
          : p.status;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      status,
      activity:
        !own &&
        (hidden ||
          status === 'offline' ||
          privatePrefs.shareActivity !== true ||
          !permitted(s, p.id, 'activity'))
          ? ''
          : p.activity,
      photo: p.photo || '',
      banner: limited ? '' : p.banner || '',
      tint: p.tint || p.color,
      accent: p.accent || p.color,
      shape: p.shape || 'round',
      bannerX: p.bannerX ?? 50,
      bannerY: p.bannerY ?? 50,
      bannerZoom: p.bannerZoom ?? 100,
      pronouns: limited ? '' : p.pronouns || '',
      hearts: admin(s, p.id) ? 3 : Number.isInteger(p.hearts) ? Math.min(3, Math.max(0, p.hearts)) : 0,
      bio: limited ? '' : p.bio || '',
      langue: p.langue || 'fr',
      createdAt: p.createdAt || null,
      trackedAt: p.trackedAt || null,
      admin: admin(s, p.id),
      moderator: moderator(s, p.id),
      staff: staff(s, p.id),
      grants: (p.grants || []).filter((g) => typeof g === 'string'),
      betaTester: !!p.betaTester || !!p.grants?.includes('beta'),
      ogAt: p.ogAt || (p.grants?.includes('og') && p.grantedAt?.og) || null,
      langueAt: p.langueAt || null,
      adminAt: p.adminAt || null,
      ...extras.visible(s, who, p, { own, hidden, limited, prefs: privatePrefs }),
    };
  }
  function directory(s, who) {
    const meta = {
      ...extras.directory(s, who),
      activityAllowed: permitted(s, who, 'activity'),
      settings: settings(s, who),
      locale: s.people[who].locale || '',
      welcomed: s.people[who].welcomed === true,
      ogStart: s.ogStart || null,
      badgeClock: Date.now(),
      rules: policy(s),
    };
    if (admin(s, who) || staff(s, who) === 'cofounder') {
      const now = Date.now();
      const invites = new Set(
        (s.spaceInvites || [])
          .filter((i) => i.expiresAt > now && (!i.limit || i.uses < i.limit))
          .map((i) => i.server),
      );
      meta.moderation = {
        policy: policy(s),
        members: s.people
          .filter((p) => p.name)
          .map((p) => ({
            id: p.id,
            name: p.name,
            admin: admin(s, p.id),
            langue: p.langue || 'fr',
            betaTester: !!p.betaTester,
            ogAt: p.ogAt || null,
            banned: !!s.banned?.[p.id],
            denied: [...(s.denied?.[p.id] || [])],
            until: s.timeouts?.[p.id] > now ? s.timeouts[p.id] : null,
            createdAt: p.createdAt || null,
          })),
        spaces: s.servers.map((space) => ({
          id: space.id,
          name: space.name,
          owner: space.owner,
          members: space.members.slice(),
          group: space.kind === 'group',
          roles: (space.roles || []).map((role) => ({
            name: role.name,
            members: role.members.slice(),
            admin: role.permissions.includes('admin'),
          })),
          color: space.color || '#85b9ff',
          channels: space.channels.length,
          readOnly: !!space.readOnly,
          slow: space.slow || 0,
          invite: invites.has(space.id),
        })),
        serverEvents: s.servers
          .flatMap((space) =>
            (s.spaceHistory?.[space.id] || []).map((event) => ({
              by: event.actor,
              time: event.at,
              description: [space.name, event.action, event.detail].filter(Boolean).join(' · '),
            })),
          )
          .sort((a, b) => b.time - a.time)
          .slice(0, 100),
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
  // authorized : la matrice de admin-model.js a déjà validé ce modérateur pour cette action.
  function apply(s, who, op, spaces, authorized = false) {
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
    ensure(op.type === 'moderate' && (admin(s, who) || authorized), 'Accès réservé à l’administration.');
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
    } else if (
      ['read-only', 'revoke-invites', 'space-slow', 'space-identity', 'space-transfer'].includes(op.action)
    ) {
      const space = s.servers.find((x) => x.id === op.server);
      ensure(space, 'Cet espace n’existe plus.');
      if (op.action === 'space-identity' || op.action === 'space-transfer') {
        ensure(space.kind !== 'group', 'Cette action est réservée aux serveurs.');
        ensure(space.owner === op.owner, 'Le propriétaire a changé. Actualise les données.');
        if (op.action === 'space-identity') {
          const name = typeof op.name === 'string' ? op.name.normalize('NFKC').trim() : '';
          ensure(name && name.length <= 32 && !/[\u0000-\u001f]/u.test(name), 'Nom de serveur invalide.');
          const color = spaces.color(op.color);
          description = 'Identité du serveur · ' + space.name + ' → ' + name + ' · ' + color;
          if (space.name !== name) space.customName = true;
          Object.assign(space, { name, color });
        } else {
          ensure(!space.id.startsWith('home-'), 'Un serveur personnel reste lié à son propriétaire.');
          ensure(
            active(s, id) && space.members.includes(id) && id !== space.owner && id !== who,
            'Sélectionne un autre membre actif du serveur.',
          );
          description = 'Transfert de ' + space.name + ' · ancien propriétaire ' + s.people[space.owner].name;
          if (space.voiceLimits) delete space.voiceLimits[id];
          if (s.spaceInvites) s.spaceInvites = s.spaceInvites.filter((i) => i.server !== space.id);
          space.owner = id;
        }
      } else if (op.action === 'space-slow') {
        ensure(slowValues.includes(op.value), 'Délai non pris en charge.');
        space.slow = op.value;
        if (!op.value && s.spacePosts) delete s.spacePosts[space.id];
        description = (op.value ? 'Mode lent · ' + op.value + ' s' : 'Fin du mode lent') + ' · ' + space.name;
      } else if (op.action === 'read-only') {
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
    } else {
      ensure(Number.isSafeInteger(id) && s.people[id]);
      const target = s.people[id];
      ensure(target.name && (who === id || !admin(s, id)), 'Ce compte est protégé.');
      if (op.action === 'language') {
        const code = language(op.langue);
        if (target.langue !== code) target.langueAt = Date.now();
        target.langue = code;
        description = 'Badge de langue modifié';
      } else if (op.action === 'role') {
        throw Error('Le rôle de fondateur ne se transmet pas.');
      } else {
        ensure(id !== who && !admin(s, id), 'Ce compte est protégé.');
        if (op.action === 'permission') {
          ensure(active(s, id) && !admin(s, id), 'Ce compte est protégé.');
          ensure(typeof op.key === 'string' && Object.hasOwn(rules, op.key) && op.key !== 'registrations');
          ensure(typeof op.value === 'boolean');
          const blocked = new Set(s.denied?.[id]);
          if (op.value) blocked.delete(op.key);
          else blocked.add(op.key);
          (s.denied ||= {})[id] = [...blocked];
          description = (op.value ? 'Fin de restriction · ' : 'Restriction · ') + rules[op.key];
        } else if (op.action === 'timeout') {
          ensure(active(s, id) && !admin(s, id), 'Ce compte est protégé.');
          ensure([0, 10, 60, 1440, 10080, 43200].includes(op.minutes), 'Durée non prise en charge.');
          const timeouts = (s.timeouts ||= {});
          if (op.minutes) timeouts[id] = Date.now() + op.minutes * 60000;
          else delete timeouts[id];
          description = op.minutes ? 'Écriture suspendue · ' + op.minutes + ' min' : 'Écriture rétablie';
        } else if (op.action === 'ban') {
          ensure(active(s, id));
          (s.banned ||= {})[id] = Date.now();
          target.admin = false;
          delete target.adminAt;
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
        } else if (op.action === 'clear-field') {
          const fields = {
            pronouns: 'Pronoms',
            bio: 'Bio',
            photo: 'Photo',
            banner: 'Bannière',
            activity: 'Activité',
            bubble: 'Bulle du jour',
            games: 'Jeux favoris',
          };
          ensure(typeof op.key === 'string' && Object.hasOwn(fields, op.key));
          if (['bubble', 'games'].includes(op.key)) delete target[op.key];
          else target[op.key] = '';
          description = 'Retrait du profil · ' + fields[op.key];
        } else if (op.action === 'clear-profile') {
          Object.assign(target, { pronouns: '', bio: '', photo: '', banner: '', activity: '' });
          delete target.bubble;
          delete target.games;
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
          'language',
          'timeout',
          'kick',
          'ban',
          'unban',
          'clear-profile',
          'clear-field',
          'permission',
          'space-transfer',
          'remove',
        ].includes(op.action)
          ? id
          : null,
        description,
        time: Date.now(),
      },
      ...(s.moderationLog || []),
    ].slice(0, 400);
  }
  // Chaque commande est traduite en une opération de modération ordinaire puis revalidée par apply.
  function command(m, line, who) {
    ensure(m && typeof line === 'string' && line.length <= 120, 'Commande invalide.');
    const [cmd, arg, value, extra] = line.trim().toLowerCase().replace(/^\//, '').split(/\s+/);
    const bad = 'Syntaxe incorrecte. Sélectionne une commande dans le guide.';
    ensure(!extra, bad);
    const flag = () => {
      ensure(value === 'on' || value === 'off', 'Indique on ou off.');
      return value === 'on';
    };
    if (cmd === 'regle') {
      ensure(Object.hasOwn(rules, arg), 'Règle inconnue.');
      const enabled = flag();
      return {
        action: 'policy',
        key: arg,
        value: enabled,
        summary: rules[arg] + (enabled ? ' · Activer' : ' · Désactiver'),
      };
    }
    if (cmd === 'lent') {
      ensure(!value && slowValues.map(String).includes(arg), 'Durée en secondes · {liste}'.replace('{liste}', slowValues.join(', ')));
      return {
        action: 'policy',
        key: 'slow',
        value: Number(arg),
        summary: 'Mode lent global · ' + arg + ' s',
      };
    }
    const names = {
      bannir: 'ban',
      debannir: 'unban',
      deconnecter: 'kick',
      effacer: 'clear-profile',
      suspendre: 'timeout',
      compte: 'members',
      autoriser: 'permission',
      interdire: 'permission',
      langue: 'language',
    };
    ensure(Object.hasOwn(names, cmd), 'Commande inconnue. Utilise /aide pour consulter le guide.');
    const member = m.members.find(
      (u) => arg === '@' + u.name.toLowerCase() || arg === 'k-' + String(u.id).padStart(6, '0'),
    );
    ensure(member, 'Indique un @pseudo ou un identifiant K-000000 existant.');
    const action = names[cmd];
    const op = { action, member: member.id };
    if (action === 'permission') {
      ensure(
        Object.hasOwn(rules, value) && value !== 'registrations',
        'Choisis une clé de règle individuelle.',
      );
      ensure(!member.admin && !member.banned, 'Ce compte est protégé.');
      op.key = value;
      op.value = cmd === 'autoriser';
    } else if (action === 'language') {
      op.langue = language(value);
    } else if (action === 'timeout') {
      ensure(
        ['0', '10', '60', '1440', '10080'].includes(value),
        'Durée en minutes · 0, 10, 60, 1440 ou 10080',
      );
      op.minutes = Number(value);
    } else ensure(!value, bad);
    if (action !== 'members') ensure(member.id !== who && !member.admin, 'Ce compte est protégé.');
    const detail = op.key ? ' · ' + rules[op.key] : op.langue ? ' · ' + languages[op.langue] : '';
    return { ...op, summary: member.name + ' · K-' + String(member.id).padStart(6, '0') + detail };
  }
  return {
    command,
    languages,
    language,
    active,
    admin,
    moderator,
    staff,
    rules,
    slowValues,
    permitted,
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
