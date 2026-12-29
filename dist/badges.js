'use strict';
// Catalogue commun au service et au navigateur. Les dates proviennent exclusivement de l’hôte.
const KumoBadges = (() => {
  // Texte traduit dans l'interface, français côté serveur. {n} est remplacé par sa valeur.
  const t = (key, values = {}) => {
    const text = typeof KumoI18n === 'undefined' ? key : KumoI18n.t(key);
    return text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
  };
  const locale = () =>
    (typeof document !== 'undefined' && typeof KumoI18n !== 'undefined' && KumoI18n.code !== 'fr' && KumoI18n.code) ||
    'fr-FR';
  const stamp = (at, options = { dateStyle: 'long', timeStyle: 'short' }) => new Date(at).toLocaleString(locale(), options);
  const days = (n) => t(n === 1 ? '{n} jour' : '{n} jours', { n });
  const years = (n) => t(n === 1 ? '{n} an' : '{n} ans', { n });
  // Mois révolus, avec anniversaire au dernier jour d’un mois plus court (29 février, 31 janvier).
  const day = 86400000;
  function ageInfo(p, now = Date.now()) {
    const origin = p.createdAt || p.trackedAt;
    if (!origin)
      return { years: '—', duration: t('Ancienneté inconnue'), tooltip: t('Date d’inscription non enregistrée') };
    const start = new Date(origin),
      end = new Date(Math.max(now, origin));
    const shift = (months) => {
      const dt = new Date(origin);
      dt.setUTCMonth(start.getUTCMonth() + months + 1, 0);
      dt.setUTCDate(Math.min(start.getUTCDate(), dt.getUTCDate()));
      return dt.getTime();
    };
    let elapsed =
      (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    if (shift(elapsed) > now) elapsed = Math.max(0, elapsed - 1);
    const full = Math.floor(elapsed / 12),
      rest = Math.max(0, Math.floor((now - shift(elapsed)) / day));
    const current = shift(full * 12),
      next = shift((full + 1) * 12);
    const span = [full && years(full), t('{n} mois', { n: elapsed % 12 }), days(rest)].filter(Boolean).join(' · ');
    const duration = p.createdAt ? span : t('Au moins {span}', { span });
    const date = stamp(origin);
    return {
      years: full,
      months: elapsed % 12,
      days: rest,
      duration,
      current,
      next,
      progress: Math.max(0, (now - current) / (next - current)),
      tooltip:
        duration + ' · ' + t(p.createdAt ? 'Inscription le {date}' : 'Ancien compte suivi depuis le {date}', { date }),
    };
  }
  const ogDuration = 14 * day;
  function windowOG(start, now = Date.now()) {
    if (!Number.isFinite(start) || start <= 0 || now < start)
      return { active: false, text: t('Ouverture prochaine · 14 jours pour obtenir OG') };
    const end = start + ogDuration;
    const remaining = Math.max(0, Math.ceil((end - now) / 1000));
    const pad = (n) => String(Math.floor(n)).padStart(2, '0');
    return {
      end,
      active: now < end,
      text: remaining
        ? t('OG · {d} j {time}', {
            d: Math.floor(remaining / 86400),
            time: [(remaining / 3600) % 24, (remaining / 60) % 60, remaining % 60].map(pad).join(':'),
          })
        : t('OG · période terminée'),
    };
  }
  // Badges remis à la main par le fondateur (p.grants). Un identifiant inconnu est ignoré.
  const grantable = Object.freeze({
    createur: { name: 'Créateur', text: 'Remis par le fondateur aux membres qui créent pour Kumo.' },
    traducteur: { name: 'Traducteur', text: 'Remis par le fondateur aux membres qui traduisent Kumo.' },
    chasseur: { name: 'Chasseur de bugs', text: 'Remis par le fondateur aux membres qui signalent des problèmes utiles.' },
    entraide: { name: 'Entraide', text: 'Remis par le fondateur aux membres qui aident les autres.' },
  });
  function catalog(p, ogStart, languages, now = Date.now()) {
    const age = ageInfo(p, now);
    const calendar = age.next
      ? ' · ' + t('Prochain palier le {date}', { date: stamp(age.next, { dateStyle: 'long' }) })
      : '';
    // `how` dit où et comment obtenir le badge.
    const list = [
      {
        id: 'age',
        name: t('Ancienneté'),
        owned: true,
        at: p.createdAt,
        text: p.createdAt ? t('Temps écoulé depuis l’inscription · {span}', { span: age.duration }) : age.tooltip,
        how: t('Obtenu dès l’inscription. Il grandit avec le temps.'),
        progress: age.progress,
        detail: age.next ? Math.floor(age.progress * 100) + ' %' + calendar : '',
      },
      {
        id: 'language',
        code: p.langue,
        name: t(languages[p.langue]),
        owned: true,
        at: p.langueAt,
        text: t('Langue du profil'),
        how: t('À choisir dans Paramètres, Profil, Badge de langue.'),
      },
      {
        id: 'admin',
        name: t('Fondateur'),
        owned: !!p.admin,
        at: p.adminAt || p.createdAt,
        text: t('Compte qui a créé ce serveur Kumo et le gère.'),
        how: t('Réservé au fondateur, il ne se transmet pas.'),
      },
      {
        id: 'beta',
        name: t('Bêta-testeur'),
        owned: !!p.betaTester,
        at: p.betaTester ? p.createdAt : null,
        text: t('Pour les membres qui avaient déjà un compte avant la version 0.7 Alpha.'),
        how: t('Ce badge n’est plus distribué.'),
      },
      {
        id: 'og',
        name: 'OG',
        owned: !!p.ogAt,
        at: p.ogAt,
        text: t('Pour les premiers membres de Kumo, pendant les 14 jours qui suivent la réouverture.'),
        how: windowOG(ogStart, now).text,
      },
      {
        id: 'moderator',
        name: t({ admin: 'Admin', cofounder: 'Cofondateur' }[p.staff] || 'Modérateur'),
        owned: !!p.moderator,
        at: null,
        text: t('Aide le fondateur à garder Kumo agréable.'),
        how: t('Nommé par le fondateur depuis l’administration.'),
      },
      {
        id: 'newyear',
        name: t('Nouvel An 2027'),
        owned: !!p.newYear,
        at: p.newYear || null,
        text: t('Pour les membres connectés au passage à 2027.'),
        how: t(
          now > Date.UTC(2026, 11, 31, 23, 10)
            ? 'L’événement est terminé, ce badge n’est plus distribué.'
            : 'Être connecté à Kumo le 1er janvier 2027 entre 00:00 et 00:10, heure de Paris.',
        ),
      },
    ];
    for (const [id, badge] of Object.entries(grantable))
      list.push({
        id,
        name: t(badge.name),
        owned: !!p.grants?.includes(id),
        at: null,
        text: t(badge.text),
        how: t('Remis par le fondateur.'),
      });
    return list;
  }
  return { t, locale, stamp, grantable, ageInfo, catalog, windowOG, ogDuration };
})();
if (typeof module !== 'undefined') module.exports = KumoBadges;
