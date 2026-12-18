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
    shareActivity: true,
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
        !own && (hidden || status === 'offline' || privatePrefs.shareActivity === false) ? '' : p.activity,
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
    const meta = { settings: settings(s, who), badgeCatalog: s.badges || [] };
    if (admin(s, who)) {
      meta.moderation = {
        members: s.people.map((p) => ({
          id: p.id,
          name: p.name,
          admin: admin(s, p.id),
          langue: p.langue || 'fr',
          badges: p.badges || [],
          banned: !!s.banned?.[p.id],
        })),
        spaces: s.servers.map((space) => ({
          id: space.id,
          name: space.name,
          owner: space.owner,
          members: space.members.slice(),
          group: space.kind === 'group',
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
    if (op.action === 'badge-create' || op.action === 'badge-edit') {
      const name = typeof op.name === 'string' ? op.name.trim() : '';
      ensure(
        /^[\p{L}\p{N} _.-]{1,20}$/u.test(name) &&
          !/^admin$/i.test(name.normalize('NFKC')) &&
          !badges.some((b) => b !== badge && b.name.toLowerCase() === name.toLowerCase()),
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
        description = op.value ? 'Attribution du rôle ADMIN' : 'Retrait du rôle ADMIN';
      } else {
        ensure(id !== 0 && id !== who && (!target.admin || who === 0), 'Ce compte est protégé.');
        if (op.action === 'ban') {
          ensure(active(s, id));
          (s.banned ||= {})[id] = Date.now();
          target.admin = false;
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
      { by: who, target: Number.isSafeInteger(id) ? id : null, description, time: Date.now() },
      ...(s.moderationLog || []),
    ].slice(0, 100);
  }
  return {
    languages,
    language,
    active,
    admin,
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
