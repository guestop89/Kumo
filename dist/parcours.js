'use strict';
// Parcours : rangs, récompenses, semaine et rythme. Tout se calcule à partir de ce que le serveur
// envoie déjà (niveau, XP, trente derniers jours). Aucun niveau ni aucune XP n'est modifié ici.
const KumoParcours = (() => {
  const rules = typeof KumoProgression === 'undefined' ? require('./progression-model.js') : KumoProgression;
  const { HOUR, MIN } = rules;
  const roman = ['I', 'II', 'III'];

  // Chaque emblème se découpe en trois étapes, sauf le dernier : on progresse plus souvent.
  function rank(level) {
    const tier = rules.tierOf(level),
      from = rules.tiers[tier].from,
      next = rules.tiers[tier + 1]?.from;
    if (!next) return { tier, step: 0, steps: [from], next: 0 };
    const steps = [0, 1, 2].map((i) => from + Math.ceil((i * (next - from)) / 3));
    const step = steps.findLastIndex((n) => level >= n);
    return { tier, step, steps, next: steps[step + 1] || next };
  }

  // Une récompense par emblème : l'effet joué quand tu envoies un message.
  const effects = ['avion', 'nuages', 'etoiles', 'lunes', 'comete', 'planetes', 'constellation', 'aurore', 'galaxie'];

  // Trois défis par semaine. Le premier est fixe, les deux autres changent chaque semaine.
  const [ACTIVE, VOICE, , MSG, XP] = [0, 1, 2, 3, 4];
  const presence = { id: 'jours', key: 'days', goal: 5 };
  const pool = [
    { id: 'xp', key: 'xp', goal: 1500 },
    { id: 'messages', key: 'msg', goal: 60 },
    { id: 'vocal', key: 'voice', goal: HOUR },
    { id: 'temps', key: 'active', goal: 5 * HOUR },
  ];
  // Le lundi 5 janvier 1970 est le jour 4.
  const mondayOf = (day) => {
    const n = rules.dayNumber(day);
    return n - ((((n - 4) % 7) + 7) % 7);
  };
  const challengesOf = (monday) => {
    const week = Math.round((monday - 4) / 7),
      first = ((week * 7) % pool.length + pool.length) % pool.length,
      second = (first + 1 + (Math.floor(week / 4) % (pool.length - 1))) % pool.length;
    return [presence, pool[first], pool[second]];
  };
  function week(days, monday) {
    const list = Array.from({ length: 7 }, (_, i) => days[rules.dayFrom(monday + i)] || null);
    const sum = (k) => list.reduce((n, d) => n + (d?.[k] || 0), 0);
    const value = { days: list.filter(Boolean).length, xp: sum(XP), msg: sum(MSG), voice: sum(VOICE), active: sum(ACTIVE) };
    const challenges = challengesOf(monday).map((c) => ({ ...c, value: Math.min(c.goal, value[c.key]), done: value[c.key] >= c.goal }));
    return { monday, xp: list.map((d) => d?.[XP] || 0), total: value.xp, challenges, stars: challenges.filter((c) => c.done).length };
  }
  // Semaine en cours et trois précédentes : le serveur garde trente jours, donc elles sont complètes.
  const weeks = (days, day) => [0, 1, 2, 3].map((i) => week(days, mondayOf(day) - 7 * i));

  // Rythme des sept derniers jours, et jours restants avant le prochain niveau.
  function pace(info) {
    const today = rules.dayNumber(info.day),
      g = rules.gauge(info.xp);
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += info.days[rules.dayFrom(today - i)]?.[XP] || 0;
    const daily = sum / 7;
    const left = g.need && daily ? Math.ceil((g.need - g.into) / daily) : 0;
    return { daily: Math.round(daily), left: left > 60 ? 0 : left };
  }
  const flameSteps = [7, 30, 100, 365];
  const nextFlame = (n) => flameSteps.find((x) => x > n) || 0;
  const model = { rank, effects, mondayOf, challengesOf, week, weeks, pace, nextFlame };
  if (typeof document === 'undefined') return model;

  // ---- Affichage
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const effectNames = ['Avion en papier', 'Petits nuages', 'Pluie d’étoiles', 'Lunes', 'Comète', 'Planètes', 'Constellation', 'Aurore', 'Voie lactée'];
  const rankName = (level) => {
    const r = rank(level);
    return t(rules.tiers[r.tier].name) + (r.next ? ' ' + roman[r.step] : '');
  };
  // Les emblèmes des pseudos viennent d'une seule feuille : aucun dessin répété dans chaque message.
  const sheet = document.createElement('style');
  sheet.textContent = rules.tiers
    .map((_, i) => {
      const svg = KumoArt.emblem(i, 48).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/xmlns="[^"]*"(?=[^>]*xmlns=)/, '');
      return `.kx-e${i}{background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")}`;
    })
    .join('');
  document.head.append(sheet);
  const mini = (level) => `<i class="kx-e kx-e${rules.tierOf(level)}" aria-hidden="true"></i>`;

  const key = 'kumo.envoi';
  function chosen() {
    let id = '';
    try {
      id = localStorage.getItem(key + '.' + who) || '';
    } catch {
      /* Stockage refusé : effet de base. */
    }
    const at = effects.indexOf(id);
    return at > 0 && at <= rules.tierOf(me()?.level || 1) ? id : 'avion';
  }
  function choose(id) {
    try {
      localStorage.setItem(key + '.' + who, id);
    } catch {
      /* L'effet reste joué une fois, sans être gardé. */
    }
  }

  const bar = (ratio, label) =>
    `<div class="pr-bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(ratio * 100)}"><i style="width:${(Math.min(1, ratio) * 100).toFixed(1)}%"></i></div>`;
  const n = (v) => KumoProgress.number(v);

  // Anneau autour de l'emblème : l'XP du niveau en cours.
  function hero(info) {
    const g = rules.gauge(info.xp),
      r = rank(g.level),
      p = pace(info),
      today = info.days[info.day]?.[XP] || 0;
    const turn = 2 * Math.PI * 70;
    const hint = !g.need
      ? ''
      : p.left === 1
        ? fill('À ton rythme, niveau {n} dès demain.', { n: g.level + 1 })
        : p.left
          ? fill('À ton rythme, niveau {n} dans environ {d} jours.', { n: g.level + 1, d: p.left })
          : '';
    return `<section class="pr-hero kx-hero" data-tier="${r.tier}" aria-label="${esc(t('Mon niveau'))}">
      <div class="kx-ring">
        <svg viewBox="0 0 152 152" width="152" height="152" aria-hidden="true"><circle cx="76" cy="76" r="70"/><circle class="kx-turn" cx="76" cy="76" r="70" stroke-dasharray="${turn.toFixed(1)}" style="--from:${turn.toFixed(1)};stroke-dashoffset:${(turn * (1 - g.ratio)).toFixed(1)}"/></svg>
        <div class="pr-crest">${KumoArt.emblem(r.tier, 104)}</div>
      </div>
      <div class="pr-rank">
        <small>${esc(rankName(g.level))}</small>
        <h2>${esc(fill('Niveau {n}', { n: g.level }))}</h2>
        ${r.next ? `<ol class="kx-steps" aria-hidden="true">${roman.map((x, i) => `<li class="${i <= r.step ? 'on' : ''}">${x}</li>`).join('')}</ol>` : ''}
        <p><b>${n(g.into)}</b>${g.need ? ' / ' + n(g.need) : ''} XP<span>${
          g.need ? esc(fill('Encore {n} XP avant le niveau {level}', { n: n(g.need - g.into), level: g.level + 1 })) : esc(t('Niveau maximal'))
        }</span></p>
        <div class="kx-facts">${today ? `<span class="kx-chip">${icon('Sparkles', 14)}${esc(fill('+{n} XP aujourd’hui', { n: n(today) }))}</span>` : ''}${
          r.next ? `<span class="kx-chip">${icon('Star', 14)}${esc(fill('Rang suivant au niveau {n}', { n: r.next }))}</span>` : ''
        }</div>
        ${hint ? `<p class="kx-pace">${esc(hint)}</p>` : ''}
      </div>
    </section>`;
  }

  // Chemin des neuf emblèmes, avec l'effet d'envoi débloqué par chacun.
  function path(info) {
    const level = rules.levelOf(info.xp),
      at = rules.tierOf(level),
      mine = chosen();
    const stops = rules.tiers
      .map((tier, i) => {
        const open = i <= at,
          worn = effects[i] === mine,
          to = rules.tiers[i + 1]?.from;
        const part = i < at ? 1 : i > at || !to ? 0 : (level - tier.from) / (to - tier.from);
        return `<li class="${open ? 'open' : ''} ${i === at ? 'here' : ''} ${worn ? 'worn' : ''}" style="--part:${part.toFixed(2)}">
        <button type="button" data-kx-effect="${i}" aria-pressed="${worn}">
          <span class="kx-stop">${KumoArt.emblem(i, 58)}${open ? '' : `<em>${icon('LockKeyhole', 13)}</em>`}</span>
          <strong>${esc(t(tier.name))}</strong><small>${esc(fill('niv. {n}', { n: tier.from }))}</small>
          <span class="kx-gift">${worn ? icon('Check', 13) : icon('SendHorizontal', 13)}${esc(t(effectNames[i]))}</span>
        </button></li>`;
      })
      .join('');
    return `<section class="pr-card kx-path" aria-label="${esc(t('Parcours'))}">
      <div class="pr-head"><h3>${esc(t('Parcours'))}</h3><small>${esc(t('Chaque emblème débloque un effet quand tu envoies un message. Touche-le pour l’essayer.'))}</small></div>
      <ol class="kx-road scroll" tabindex="0">${stops}</ol>
    </section>`;
  }

  const texts = {
    jours: ['Venir {n} jours', (c) => n(c.goal)],
    xp: ['Gagner {n} XP', (c) => n(c.goal)],
    messages: ['Écrire {n} messages', (c) => n(c.goal)],
    vocal: ['Parler {n} en vocal', (c) => KumoProgress.time(c.goal)],
    temps: ['Passer {n} sur Kumo', (c) => KumoProgress.time(c.goal)],
  };
  const amount = (c, v) => (['voice', 'active'].includes(c.key) ? KumoProgress.time(v) : n(v));
  const stars = (count) => `<span class="kx-stars" role="img" aria-label="${esc(fill('{n} étoiles sur 3', { n: count }))}">${[0, 1, 2].map((i) => `<i class="${i < count ? 'on' : ''}">${icon('Star', 15)}</i>`).join('')}</span>`;
  function weekly(info) {
    const all = weeks(info.days, info.day),
      now = all[0],
      top = Math.max(...now.xp, 1),
      born = Math.floor((info.since || 0) / rules.DAY);
    const today = rules.dayNumber(info.day) - now.monday;
    const letter = new Intl.DateTimeFormat(KumoBadges.locale(), { weekday: 'narrow', timeZone: 'UTC' }),
      long = new Intl.DateTimeFormat(KumoBadges.locale(), { weekday: 'long', timeZone: 'UTC' }),
      short = new Intl.DateTimeFormat(KumoBadges.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const date = (d) => new Date(rules.dayFrom(d) + 'T00:00:00Z');
    return `<section class="pr-card kx-week" aria-label="${esc(t('Cette semaine'))}">
      <div class="pr-head"><h3>${esc(t('Cette semaine'))}</h3>${stars(now.stars)}</div>
      <div class="kx-duo">
        <div>
          <ol class="kx-bars">${now.xp
            .map(
              (v, i) =>
                `<li class="${i === today ? 'today' : ''}" title="${esc(long.format(date(now.monday + i)) + ' · ' + n(v) + ' XP')}"><i style="--h:${Math.round((v / top) * 100)}%;--i:${i}"></i><span>${esc(letter.format(date(now.monday + i)))}</span></li>`,
            )
            .join('')}</ol>
          <p class="kx-total"><b>${n(now.total)} XP</b> <span>${esc(fill('Semaine d’avant : {n} XP', { n: n(all[1].total) }))}</span></p>
        </div>
        <ul class="pr-quests">${now.challenges
          .map((c) => {
            const [text, value] = texts[c.id],
              label = fill(text, { n: value(c) });
            return `<li class="${c.done ? 'done' : ''}"><span class="pr-tick">${c.done ? icon('Star', 14) : ''}</span><div><strong>${esc(label)}</strong>${bar(c.value / c.goal, label)}</div>
            <span class="pr-gain"><small>${c.done ? esc(t('Étoile gagnée')) : esc(amount(c, c.value) + ' / ' + amount(c, c.goal))}</small></span></li>`;
          })
          .join('')}</ul>
      </div>
      <ol class="kx-past">${all
        .slice(1)
        .filter((w) => w.total || w.monday + 6 >= born)
        .map((w) => `<li><small>${esc(fill('Semaine du {date}', { date: short.format(date(w.monday)) }))}</small>${stars(w.stars)}</li>`)
        .join('')}</ol>
    </section>`;
  }

  // Classement amical : le niveau est déjà visible sur chaque profil, rien de plus n'est montré.
  function circle() {
    const list = [me(), ...allDms()].filter((p) => p.level).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
    if (list.length < 2) return '';
    const top = list.slice(0, 8);
    if (!top.some((p) => p.id === who)) top[7] = me();
    return `<section class="pr-card kx-circle" aria-label="${esc(t('Entre amis'))}">
      <div class="pr-head"><h3>${esc(t('Entre amis'))}</h3><small>${esc(t('Selon le niveau de chacun'))}</small></div>
      <ol>${top
        .map(
          (p) => `<li class="${p.id === who ? 'me' : ''}"><button type="button" data-act="member" data-id="${p.id}"><b>${list.indexOf(p) + 1}</b>${face(p, 34, true)}
          <span class="cut"><strong class="cut">${esc(p.name)}</strong><small>${esc(rankName(p.level))}</small></span>${mini(p.level)}<em>${esc(fill('niv. {n}', { n: p.level }))}</em></button></li>`,
        )
        .join('')}</ol></section>`;
  }
  function flameGoal(info) {
    const goal = nextFlame(info.flame);
    if (!goal) return '';
    const label = fill('Nouvelle couleur de flamme à {n} jours', { n: goal });
    return `<div class="kx-flame">${bar(info.flame / goal, label)}<small>${esc(label)}</small></div>`;
  }

  // Fine barre au-dessus de ton nom : l'avancement se voit sans ouvrir la page.
  function gauge(info) {
    const box = $('#account');
    if (!box) return;
    box.classList.toggle('kx-on', !!info);
    if (info) box.style.setProperty('--xp', rules.gauge(info.xp).ratio.toFixed(3));
  }

  // Nouvel emblème : une vraie petite cérémonie, fermée d'un clic ou toute seule.
  let party, closing;
  function ceremony(level) {
    const r = rank(level);
    if (!KumoThemes.motion() || document.hidden || me()?.status === 'busy') return;
    if (!party) {
      party = document.createElement('div');
      party.id = 'kx-party';
      party.setAttribute('role', 'status');
      if (party.showPopover) party.popover = 'manual';
      document.body.append(party);
    }
    clearTimeout(closing);
    party.innerHTML = `<div class="kx-card"><div class="kx-morph"><span>${KumoArt.emblem(Math.max(0, r.tier - 1), 132)}</span><span>${KumoArt.emblem(r.tier, 132)}</span></div>
      <small>${esc(fill('Niveau {n}', { n: level }))}</small><h2>${esc(t(rules.tiers[r.tier].name))}</h2>
      <p>${esc(fill('Effet débloqué : {nom}', { nom: t(effectNames[r.tier]) }))}</p>
      <div><button type="button" class="secondary" data-kx-close>${esc(t('Fermer'))}</button><button type="button" class="primary" data-kx-wear="${r.tier}">${esc(t('Utiliser cet effet'))}</button></div></div>`;
    if (party.matches?.(':popover-open')) party.hidePopover();
    party.showPopover?.();
    party.classList.add('on');
    setTimeout(() => KumoVivant.crown(party.querySelector('.kx-morph')), 620);
    closing = setTimeout(leave, 9000);
  }
  function leave() {
    clearTimeout(closing);
    party.classList.remove('on');
    if (party.matches?.(':popover-open')) party.hidePopover();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && party?.classList.contains('on')) leave();
  });
  function wear(i) {
    choose(effects[i]);
    KumoProgress.paint();
  }
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('[data-kx-close]')) return leave();
    const take = e.target.closest('[data-kx-wear]');
    if (take) {
      wear(Number(take.dataset.kxWear));
      leave();
      return notify(t('Effet choisi. Il se joue à chaque message envoyé.'));
    }
    const stop = e.target.closest('[data-kx-effect]');
    if (!stop) return;
    const i = Number(stop.dataset.kxEffect),
      r = stop.querySelector('.kx-stop').getBoundingClientRect();
    const open = i <= rules.tierOf(me()?.level || 1);
    KumoVivant.trail(effects[i], r.left + r.width / 2, r.top + r.height / 2);
    if (open) wear(i);
    notify(open ? t('Effet choisi. Il se joue à chaque message envoyé.') : fill('Aperçu. Cet effet se débloque au niveau {n}.', { n: rules.tiers[i].from }));
  });
  // À l'ouverture de la page, le chemin se place sur l'emblème actuel.
  function settle() {
    const road = $('.kx-road'),
      here = road?.querySelector('.here');
    if (here && !road.placed) road.scrollLeft = here.offsetLeft - road.clientWidth / 2 + here.offsetWidth / 2;
    if (road) road.placed = true;
  }
  return { ...model, rankName, mini, chosen, hero, path, weekly, circle, flameGoal, gauge, ceremony, settle };
})();
if (typeof module !== 'undefined') module.exports = KumoParcours;
