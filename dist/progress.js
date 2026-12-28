'use strict';
// Niveaux, quêtes, flamme et succès : affichage seul. Les valeurs viennent du serveur.
const KumoProgress = (() => {
  const rules = KumoProgression;
  const { t, locale, stamp } = KumoBadges;
  const available = !!(KumoStore.shared || KumoStore.desktop);
  let info = null,
    account = null,
    loading = false,
    again = false,
    language = '',
    tab = 'levels',
    shelf = 'feats',
    timer;
  const number = (n) => new Intl.NumberFormat(locale()).format(n);
  // Durée courte dans la langue de l'interface : « 5 min », « 1 h 20 min ».
  function time(ms) {
    const minutes = Math.floor(ms / 60000),
      hours = Math.floor(minutes / 60);
    const unit = (value, name) =>
      new Intl.NumberFormat(locale(), { style: 'unit', unit: name, unitDisplay: 'short' }).format(value);
    if (!hours) return unit(minutes, 'minute');
    return unit(hours, 'hour') + (minutes % 60 ? ' ' + unit(minutes % 60, 'minute') : '');
  }
  const timed = (key) => ['active', 'voice', 'stream'].includes(key);
  const amount = (key, value) => (timed(key) ? time(value) : number(value));
  const levelText = (n) => t('niv. {n}', { n });

  // Mention discrète dans les listes et les messages.
  const mark = (p) =>
    p?.level ? `<small class="pr-mark" title="${esc(t('Niveau {n}', { n: p.level }) + ' · ' + KumoParcours.rankName(p.level))}">${KumoParcours.mini(p.level)}${esc(levelText(p.level))}</small>` : '';
  // Ligne placée sous le pseudo, sur le profil.
  function badge(p) {
    if (!p?.level) return '';
    const tier = rules.tierOf(p.level);
    return `<div class="pr-level">${KumoArt.emblem(tier, 30)}<strong>${esc(levelText(p.level))}</strong><span>${esc(KumoParcours.rankName(p.level))}</span></div>`;
  }
  // Badges ronds : icône seule, nom au survol, au focus et au toucher.
  const round = (b, owner, size = 26) =>
    `<button type="button" class="pr-badge" data-gallery="${b.id}" data-owner="${owner}" data-pr-tip="${esc(b.name)}" aria-label="${esc(b.name)}" aria-haspopup="dialog">${KumoArt.badge(b, size)}</button>`;

  let bubble;
  function showTip(target) {
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.id = 'pr-tip';
      bubble.setAttribute('aria-hidden', 'true');
      if (bubble.showPopover) bubble.popover = 'manual';
      document.body.append(bubble);
    }
    bubble.textContent = target.dataset.prTip;
    // La couche supérieure du navigateur place le nom au-dessus des fenêtres modales.
    if (bubble.matches?.(':popover-open')) bubble.hidePopover();
    bubble.showPopover?.();
    bubble.classList.add('on');
    const r = target.getBoundingClientRect(),
      w = bubble.offsetWidth,
      h = bubble.offsetHeight;
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    const y = r.top - h - 6 > 6 ? r.top - h - 6 : r.bottom + 6;
    bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  function hideTip() {
    if (!bubble) return;
    bubble.classList.remove('on');
    if (bubble.matches?.(':popover-open')) bubble.hidePopover();
  }
  const tipped = (e) => e.target.closest?.('[data-pr-tip]');
  let touched = null;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'touch') tipped(e) ? showTip(tipped(e)) : hideTip();
  });
  document.addEventListener('focusin', (e) => {
    if (tipped(e)?.matches(':focus-visible')) showTip(tipped(e));
  });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('scroll', hideTip, { capture: true, passive: true });
  document.addEventListener('pointerdown', (e) => {
    touched = e.pointerType === 'touch' ? tipped(e) || null : null;
    if (!tipped(e)) hideTip();
  });
  // Au doigt, un premier appui montre le nom. Un second ouvre la collection.
  let named = null;
  document.addEventListener(
    'click',
    (e) => {
      const target = tipped(e);
      if (!target || touched !== target) {
        named = null;
        if (target) hideTip();
        return;
      }
      if (named === target) {
        named = null;
        hideTip();
        return;
      }
      named = target;
      e.stopPropagation();
      e.preventDefault();
      showTip(target);
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTip();
  });

  async function load() {
    if (!available || who === null) return;
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    const source = who;
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const next = await KumoStore.account('signal', { type: 'progress', zone });
      if (source === who && next?.feats) {
        if (info) KumoVivant.gain(info.xp, next.xp);
        info = next;
        // Ce qui a été gagné pendant l'absence se lit dans le parcours : rien ne surgit au lancement.
        delete info.news;
        paint();
      }
    } catch {
      // Un serveur plus ancien ou une coupure : l'espace reste simplement en attente.
    } finally {
      loading = false;
      if (again) {
        again = false;
        load();
      }
    }
  }
  function sync() {
    if (!data || who === null) return;
    const key = who + '.' + (me().createdAt || me().trackedAt || 0);
    if (account !== key) {
      account = key;
      info = null;
      KumoParcours.gauge(null);
      language = locale();
      load();
      clearInterval(timer);
      // Pendant la lecture de la page seulement. Ailleurs, les événements suffisent.
      timer = setInterval(() => {
        if (KumoActivity.active && !document.hidden) load();
      }, 20000);
    }
    if (language !== locale()) {
      language = locale();
      const page = $('#ka-page');
      if (page) page.remove();
      if (KumoActivity.active) KumoActivity.draw();
    }
  }

  // Notification discrète, une à la fois. Silencieuse en « Ne pas déranger ».
  const queue = [];
  let card, showing;
  function describe(event) {
    if (event.kind === 'level') {
      const tier = rules.tierOf(event.value);
      return {
        art: KumoArt.emblem(tier, 44),
        title: t('Niveau {n} atteint', { n: event.value }),
        text: KumoParcours.rankName(event.value),
      };
    }
    if (event.kind === 'quest') {
      const quest = rules.pools.flat().find((q) => q.id === event.id);
      return quest && { art: icon('CircleCheck', 30), title: t('Quête terminée'), text: t(quest.text) + ' · +' + quest.xp + ' XP' };
    }
    if (event.kind === 'feat') {
      const feat = rules.feats.find((f) => f.id === event.id);
      return feat && { art: KumoArt.feat(feat.id, 34), title: t('Succès débloqué'), text: t(feat.name), shelf: 'feats' };
    }
    if (event.kind === 'flame')
      return { art: KumoArt.flame(event.value, 38), title: t('{n} jours de suite', { n: event.value }), text: t('Ta flamme grandit.') };
    if (event.kind === 'badge' && event.id === 'newyear')
      return { art: KumoArt.badge({ id: 'newyear' }, 38), title: t('Nouvel An 2027'), text: t('Badge obtenu. Bonne année !'), shelf: 'badges' };
    return null;
  }
  function announce(event) {
    const quiet = me()?.status === 'busy' || data?.settings.notifications === false;
    const note = !quiet && describe(event);
    if (!note || queue.length > 5) return;
    note.event = event;
    queue.push(note);
    if (event.kind === 'level') KumoSpecial.react('niveau');
    // Un nouvel emblème, pas seulement un niveau de plus.
    if (event.kind === 'level' && rules.tierOf(event.value) > rules.tierOf(event.value - 1)) KumoParcours.ceremony(event.value);
    if (!showing) next();
  }
  function next() {
    const note = queue.shift();
    if (!note) return;
    if (!card) {
      card = document.createElement('div');
      card.id = 'pr-note';
      card.setAttribute('role', 'status');
      if (card.showPopover) card.popover = 'manual';
      document.body.append(card);
    }
    card.innerHTML = `<button type="button">${note.art}<span><strong>${esc(note.title)}</strong><small>${esc(note.text)}</small></span></button>`;
    card.firstChild.onclick = () => {
      close();
      if (dialog.open) dialog.close();
      if ($('#settings').open) $('#settings').close();
      tab = note.shelf ? 'stats' : 'levels';
      if (note.shelf) shelf = note.shelf;
      KumoActivity.open();
      if (note.shelf) $('#pr-shelves')?.scrollIntoView({ block: 'start' });
    };
    if (card.matches?.(':popover-open')) card.hidePopover();
    card.showPopover?.();
    card.classList.add('on');
    KumoVivant.note(card, note.event);
    showing = setTimeout(close, 4500);
  }
  function close() {
    clearTimeout(showing);
    showing = null;
    card.classList.remove('on');
    if (card.matches?.(':popover-open')) card.hidePopover();
    if (queue.length) showing = setTimeout(next, 350);
  }
  KumoStore.on((msg) => {
    if (msg.type !== 'progress' || !data) return;
    if (Date.now() - enteredAt > 8000) announce(msg);
    load();
    // Le niveau affiché près du pseudo vient de la vue partagée.
    if (msg.kind === 'level' || msg.kind === 'badge') refresh(true).then(() => drawMessages());
  });

  const bar = (ratio, label, cls = '') =>
    `<div class="pr-bar ${cls}" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(ratio * 100)}"><i style="width:${(Math.min(1, ratio) * 100).toFixed(1)}%"></i></div>`;
  const flameDays = (n) => t(n === 1 ? '{n} jour' : '{n} jours', { n: number(n) });

  function levels() {
    const quests = info.quests.map((q) => ({ ...rules.pools.flat().find((r) => r.id === q.id), ...q }));
    const week = Array.from({ length: 7 }, (_, i) => rules.dayFrom(rules.dayNumber(info.day || '2026-01-01') - 6 + i));
    const letter = new Intl.DateTimeFormat(locale(), { weekday: 'narrow', timeZone: 'UTC' });
    const left = quests.filter((q) => !q.done).length;
    const ways = [
      ['MessageCircle', 'Messages', 'Jusqu’à {n} XP par minute, dans un salon partagé ou en privé.', rules.gains.message, info.today.msg, rules.gains.messageCap],
      ['Headphones', 'Vocal', '{n} XP par minute à deux ou plus, micro et son actifs.', rules.gains.voice, info.today.voice, rules.gains.voiceCap],
      ['SmilePlus', 'Réactions', '{n} XP par réaction au message d’une autre personne.', rules.gains.reaction, info.today.react, rules.gains.reactionCap],
    ];
    return `${KumoParcours.hero(info)}
      ${KumoParcours.path(info) + KumoPrestige.view()}
      <div class="pr-duo">
        <section class="pr-card pr-fire" aria-label="${esc(t('Flamme'))}">
          ${KumoArt.flame(info.flame, 84)}
          <div><small>${esc(t('Flamme'))}</small><strong>${esc(flameDays(info.flame))}</strong>
            <p>${esc(t('Record : {span}', { span: flameDays(info.best) }))}</p></div>
          <ol class="pr-week" aria-label="${esc(t('Sept derniers jours'))}">${week
            .map((day) => {
              const lit = !!info.days[day],
                date = new Date(day + 'T00:00:00Z');
              const label = new Intl.DateTimeFormat(locale(), { weekday: 'long', timeZone: 'UTC' }).format(date);
              return `<li class="${lit ? 'lit' : ''} ${day === info.day ? 'today' : ''}"><span aria-hidden="true">${esc(letter.format(date))}</span><i role="img" aria-label="${esc(label + ' · ' + t(lit ? 'connecté' : 'absent'))}"></i></li>`;
            })
            .join('')}</ol>
          ${KumoParcours.flameGoal(info)}
          <p class="pr-hint">${esc(t('Connecte-toi chaque jour. Un jour manqué remet la flamme à zéro.'))}</p>
        </section>
        <section class="pr-card" aria-label="${esc(t('Quêtes du jour'))}">
          <div class="pr-head"><h3>${esc(t('Quêtes du jour'))}</h3><small>${esc(left ? t('Renouvelées à minuit') : t('Toutes terminées, bravo !'))}</small></div>
          <ul class="pr-quests">${quests
            .map(
              (q) => `<li class="${q.done ? 'done' : ''}"><span class="pr-tick">${q.done ? icon('Check', 16) : ''}</span>
              <div><strong>${esc(t(q.text))}</strong>${bar(q.value / q.goal, t(q.text))}</div>
              <span class="pr-gain"><b>+${q.xp} XP</b><small>${q.done ? esc(t('Terminée')) : esc(amount(q.key, q.value) + ' / ' + amount(q.key, q.goal))}</small></span></li>`,
            )
            .join('')}</ul>
        </section>
      </div>
      ${KumoParcours.weekly(info)}
      ${KumoParcours.circle()}
      <section class="pr-card" aria-label="${esc(t('Gagner de l’XP'))}">
        <div class="pr-head"><h3>${esc(t('Gagner de l’XP'))}</h3><small>${esc(t('Aujourd’hui'))}</small></div>
        <ul class="pr-ways">${ways
          .map(
            ([glyph, name, text, n, got, cap]) => `<li>${icon(glyph, 20)}<div><strong>${esc(t(name))}</strong><small>${esc(t(text, { n }))}</small></div>
            <span>${number(got)} / ${number(cap)}</span></li>`,
          )
          .join('')}</ul>
      </section>`;
  }

  function shelves() {
    const all = KumoBadges.catalog(me(), data.ogStart, KumoCommunity.languages, info?.now || Date.now());
    const feats = info ? info.feats.map((f) => ({ ...rules.feats.find((r) => r.id === f.id), ...f })) : [];
    const day = (at) => stamp(at, { dateStyle: 'medium' });
    const tabs = [
      ['badges', 'Badges', all.filter((b) => b.owned).length, all.length],
      ['feats', 'Général', feats.filter((f) => f.at).length, feats.length],
    ];
    const body =
      shelf === 'badges'
        ? all
            .map(
              (b) => `<li class="${b.owned ? 'won' : ''}"><span class="pr-medal round">${KumoArt.badge(b, 44)}</span>
              <div><strong>${esc(b.name)}</strong><p>${esc(b.text)}</p><small>${b.owned ? icon('CircleCheck', 14) + esc(b.at ? t('Obtenu le {date}', { date: day(b.at) }) : t('Obtenu')) : icon('Compass', 14) + esc(b.how)}</small></div></li>`,
            )
            .join('')
        : feats
            .map(
              (f) => `<li class="${f.at ? 'won' : ''}"><span class="pr-medal">${KumoArt.feat(f.id, 34)}</span>
              <div><strong>${esc(t(f.name))}</strong><p>${esc(t(f.text))}</p>${
                f.at
                  ? `<small>${icon('CircleCheck', 14)}${esc(t('Obtenu le {date}', { date: day(f.at) }))}</small>`
                  : bar(f.value / f.goal, t(f.name)) + `<small>${esc(amount(f.key, f.value) + ' / ' + amount(f.key, f.goal))}</small>`
              }</div></li>`,
            )
            .join('');
    return `<div class="ka-heading"><h2>${esc(t('Succès'))}</h2><div class="ka-range" role="group" aria-label="${esc(t('Catégorie'))}">${tabs
      .map(([id, name, n, of]) => `<button type="button" data-pr-shelf="${id}" aria-pressed="${shelf === id}">${esc(t(name))} <small>${n} / ${of}</small></button>`)
      .join('')}</div></div>
      ${body ? `<ul class="pr-feats">${body}</ul>` : `<p class="pr-wait">${esc(t('Disponible avec un serveur Kumo.'))}</p>`}`;
  }
  // Ne réécrit une zone que si son contenu change : les animations ne repartent pas.
  function put(node, html) {
    if (!node || node.prHtml === html) return;
    const focus = node.contains(document.activeElement) && document.activeElement.dataset.prShelf;
    node.prHtml = html;
    node.innerHTML = html;
    if (focus) node.querySelector(`[data-pr-shelf="${focus}"]`)?.focus();
  }
  function paint() {
    KumoParcours.gauge(info);
    const page = $('#ka-page');
    if (!page || !data) return;
    for (const b of page.querySelectorAll('[data-pr-tab]')) b.setAttribute('aria-pressed', String(b.dataset.prTab === tab));
    $('#pr-levels').hidden = tab !== 'levels';
    $('#pr-stats').hidden = tab !== 'stats';
    $('#pr-cinema').hidden = tab !== 'cinema';
    if (tab === 'cinema') return KumoCinema.paint($('#pr-cinema'));
    if (tab === 'levels')
      put($('#pr-levels'), info ? levels() : `<p class="pr-wait">${esc(t(available ? 'Chargement…' : 'Disponible avec un serveur Kumo.'))}</p>`);
    if (tab === 'levels') KumoParcours.settle();
    else {
      KumoStats.paint();
      put($('#pr-shelves'), shelves());
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-pr-tab],[data-pr-shelf]');
    if (!b) return;
    if (b.dataset.prTab) {
      tab = b.dataset.prTab;
      $('#friends').scrollTop = 0;
    }
    if (b.dataset.prShelf) shelf = b.dataset.prShelf;
    paint();
  });
  const opened = () => load();
  // Après une activité : une relecture par minute au plus, pour ne pas charger le serveur.
  let asked = 0;
  function nudge() {
    if (Date.now() - asked < 60000) return;
    asked = Date.now();
    setTimeout(load, 2500);
  }
  const switcher = () =>
    `<div class="ka-range pr-tabs" role="group" aria-label="${esc(t('Affichage'))}">${[
      ['levels', 'Sparkles', 'Niveaux'],
      ['stats', 'AudioLines', 'Statistiques'],
      ['cinema', 'Clapperboard', 'Cinéma'],
    ]
      .map(([id, glyph, name]) => `<button type="button" data-pr-tab="${id}">${icon(glyph, 17)}${esc(t(name))}</button>`)
      .join('')}</div>`;
  return {
    sync,
    mark,
    badge,
    round,
    paint,
    opened,
    nudge,
    switcher,
    time,
    number,
    flameDays,
    announce,
    get info() {
      return info;
    },
    get tab() {
      return tab;
    },
  };
})();
