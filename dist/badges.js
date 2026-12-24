'use strict';
// Catalogue commun au service et au navigateur. Les dates proviennent exclusivement de l’hôte.
const KumoBadges = (() => {
  const milestones = [
    [
      'portrait',
      'Portrait',
      'Palette',
      '#e38acd',
      'Enregistrer un profil avec une bio, une photo et une bannière.',
    ],
    ['architect', 'Architecte', 'House', '#70caed', 'Créer un serveur en plus de son espace personnel.'],
    ['circle', 'Cercle', 'UsersRound', '#8b94fd', 'Créer un groupe de discussion.'],
    ['channel', 'Sur les ondes', 'RadioTower', '#f89783', 'Créer un salon vocal.'],
    [
      'poll',
      'Micro ouvert',
      'Megaphone',
      '#75d9ae',
      'Publier un premier sondage dans un salon ou un groupe.',
    ],
    [
      'ten',
      'Conversation',
      'MessagesSquare',
      '#ac97fa',
      'Publier 10 messages dans les salons ou les groupes.',
      10,
    ],
    ['hundred', 'Plume', 'Pencil', '#fac466', 'Publier 100 messages dans les salons ou les groupes.', 100],
  ];
  function record(person, op, now = Date.now()) {
    const award = (key) => ((person.earned ||= {})[key] ??= now);
    switch (op.type) {
      case 'profile':
        if (person.bio && person.photo && person.banner) award('portrait');
        break;
      case 'server':
      case 'space-create':
        award('architect');
        break;
      case 'group':
        award('circle');
        break;
      case 'channel':
        if (op.group === 2) award('channel');
        break;
      case 'poll':
        award('poll');
        break;
      case 'post':
        if (op.channel.startsWith('dm-')) break;
        person.posts = Math.min(100, (person.posts || 0) + 1);
        for (const [key, , , , , threshold] of milestones) if (person.posts === threshold) award(key);
        break;
    }
  }

  // Mois révolus, avec anniversaire au dernier jour d’un mois plus court (29 février, 31 janvier).
  const day = 86400000;
  function ageInfo(p, now = Date.now()) {
    const stamp = p.createdAt || p.trackedAt;
    if (!stamp)
      return { years: '—', duration: 'Ancienneté inconnue', tooltip: 'Date d’inscription non enregistrée' };
    const start = new Date(stamp),
      end = new Date(Math.max(now, stamp));
    const shift = (months) => {
      const dt = new Date(stamp);
      dt.setUTCMonth(start.getUTCMonth() + months + 1, 0);
      dt.setUTCDate(Math.min(start.getUTCDate(), dt.getUTCDate()));
      return dt.getTime();
    };
    let elapsed =
      (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    if (shift(elapsed) > now) elapsed = Math.max(0, elapsed - 1);
    const years = Math.floor(elapsed / 12),
      days = Math.max(0, Math.floor((now - shift(elapsed)) / day));
    const current = shift(years * 12),
      next = shift((years + 1) * 12);
    const duration =
      (p.createdAt ? '' : 'Au moins ') +
      (years ? years + (years === 1 ? ' an · ' : ' ans · ') : '') +
      (elapsed % 12) +
      ' mois · ' +
      days +
      (days === 1 ? ' jour' : ' jours');
    const exact = start.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
    return {
      years,
      months: elapsed % 12,
      days,
      duration,
      current,
      next,
      progress: Math.max(0, (now - current) / (next - current)),
      tooltip: duration + (p.createdAt ? ' · Inscription le ' : ' · Ancien compte suivi depuis le ') + exact,
    };
  }
  function catalog(p, custom, languages, now = Date.now()) {
    const age = ageInfo(p, now);
    const calendar = age.next
      ? ' · Prochain palier le ' + new Date(age.next).toLocaleDateString('fr-FR', { dateStyle: 'long' })
      : '';
    return [
      {
        id: 'age',
        name: 'Ancienneté',
        label:
          age.years === '—'
            ? 'Membre'
            : age.years
              ? age.years + (age.years === 1 ? ' an' : ' ans')
              : age.months
                ? age.months + ' mois'
                : age.days
                  ? age.days + (age.days === 1 ? ' jour' : ' jours')
                  : 'Nouveau',
        icon: 'Orbit',
        color: '#91b5fe',
        owned: true,
        at: p.createdAt,
        text: p.createdAt ? 'Temps écoulé depuis l’inscription · ' + age.duration : age.tooltip,
        progress: age.progress,
        detail: age.next ? Math.floor(age.progress * 100) + ' %' + calendar : '',
      },
      {
        id: 'language',
        name: 'Langue',
        label: p.langue.toUpperCase(),
        icon: 'Compass',
        color: '#b793fc',
        owned: true,
        at: p.langueAt,
        text: languages[p.langue] + ' · La langue du profil peut être modifiée dans les paramètres.',
      },
      {
        id: 'admin',
        name: 'ADMIN',
        icon: 'ShieldCheck',
        color: '#58d9ab',
        owned: p.admin,
        at: p.id === 0 ? p.createdAt : p.adminAt,
        text: 'Administration globale de Kumo. Seul le fondateur peut accorder ce rôle.',
      },
      ...milestones.map(([id, name, icon, color, text, goal]) => {
        const at = p.earned?.[id];
        const count = at ? goal : p.posts;
        const show = goal && count != null;
        return {
          id,
          name,
          icon,
          color,
          text,
          owned: !!at,
          at,
          progress: show ? Math.min(count / goal, 1) : null,
          detail: show ? Math.min(count, goal) + ' / ' + goal + ' messages' : '',
        };
      }),
      ...custom.map(({ id, name, color, description }) => ({
        id,
        name,
        color,
        icon: 'Sparkles',
        owned: p.badges.includes(id),
        at: p.earned?.[id],
        text: description || 'Distinction personnalisée attribuée par l’équipe d’administration de cet hôte.',
      })),
    ];
  }
  return { record, ageInfo, catalog, milestones };
})();
if (typeof module !== 'undefined') module.exports = KumoBadges;
