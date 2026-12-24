'use strict';
// Catalogue commun au service et au navigateur. Les dates proviennent exclusivement de l’hôte.
const KumoBadges = (() => {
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
  const ogDuration = 14 * day;
  function windowOG(start, now = Date.now()) {
    if (!Number.isFinite(start) || start <= 0 || now < start)
      return { active: false, text: 'Ouverture prochaine · 14 jours pour obtenir OG' };
    const end = start + ogDuration;
    const remaining = Math.max(0, Math.ceil((end - now) / 1000));
    const pad = (n) => String(Math.floor(n)).padStart(2, '0');
    return {
      end,
      active: now < end,
      text: remaining
        ? 'OG · ' +
          Math.floor(remaining / 86400) +
          ' j ' +
          pad((remaining / 3600) % 24) +
          ':' +
          pad((remaining / 60) % 60) +
          ':' +
          pad(remaining % 60)
        : 'OG · période terminée',
    };
  }
  function catalog(p, _unused, languages, now = Date.now()) {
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
        at: p.adminAt || p.createdAt,
        text: 'Accès à la gestion de Kumo, réservé au fondateur.',
      },
      {
        id: 'beta',
        name: 'Bêta-testeur',
        icon: 'Sparkles',
        color: '#fc98cc',
        owned: !!p.betaTester,
        at: p.betaTester ? p.createdAt : null,
        text: 'Pour les membres qui avaient déjà un compte avant la version 0.7 Alpha.',
      },
      {
        id: 'og',
        name: 'OG',
        icon: 'Crown',
        color: '#ffc16b',
        owned: !!p.ogAt,
        at: p.ogAt,
        text: 'Pour les premiers membres de Kumo, pendant les 14 jours qui suivent la réouverture. Ce badge reste ensuite sur le profil.',
      },
    ];
  }
  return { ageInfo, catalog, windowOG, ogDuration };
})();
if (typeof module !== 'undefined') module.exports = KumoBadges;
