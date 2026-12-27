'use strict';
// Statistiques personnelles. Temps, vocal, stream et messages viennent du serveur ;
// jeux et musique restent mesurés et gardés sur l'appareil.
const KumoStats = (() => {
  const rules = KumoProgression;
  const { t, locale } = KumoBadges;
  const { time, number, flameDays } = KumoProgress;
  const { MIN, HOUR } = rules;
  const metrics = {
    app: { name: 'Temps sur Kumo', glyph: 'Orbit', index: 0, total: 'active' },
    msg: { name: 'Messages', glyph: 'MessageCircle', index: 3, total: 'msg', count: true },
    voice: { name: 'En vocal', glyph: 'Headphones', index: 1, total: 'voice' },
    stream: { name: 'En stream', glyph: 'TvMinimalPlay', index: 2, total: 'stream' },
    game: { name: 'Jeux', glyph: 'Gamepad2', local: true },
    music: { name: 'Musique', glyph: 'Music2', local: true },
  };
  let metric = 'app',
    period = 7,
    cursor = -1;
  const show = (key, value) => (metrics[key].count ? number(Math.round(value)) : time(value));

  // Une ligne par jour civil, dans le fuseau retenu par le serveur.
  function gather() {
    const info = KumoProgress.info,
      book = KumoActivity.book();
    const span = period || 30;
    const today = info?.day || rules.localDay(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone);
    const start = info ? rules.localDay(info.since, info.zone) : book.since;
    const local = new Map(KumoActivityCore.summary(book, Date.now(), 30).days.map((d) => [d.day, d]));
    const row = (day) => {
      const saved = info?.days[day] || [],
        own = local.get(day);
      const out = { day, tracked: day >= start };
      for (const [key, m] of Object.entries(metrics))
        out[key] = m.local || !info ? own?.[key] || 0 : saved[m.index] || 0;
      return out;
    };
    const last = rules.dayNumber(today);
    const days = Array.from({ length: span }, (_, i) => row(rules.dayFrom(last - span + 1 + i)));
    const before = period === 7 ? Array.from({ length: 7 }, (_, i) => row(rules.dayFrom(last - 13 + i))) : [];
    const lifetime = KumoActivityCore.summary(book, Date.now(), 0).totals;
    const total = (key) =>
      period ? days.reduce((sum, d) => sum + d[key], 0) : metrics[key].local || !info ? lifetime[key] || 0 : info.total[metrics[key].total];
    const count = period ? days.filter((d) => d.tracked).length : Math.max(1, last - rules.dayNumber(start) + 1);
    return { info, days, before, total, count: Math.max(1, count), today };
  }
  // Graduations rondes : 0, une ou deux valeurs intermédiaires, un sommet.
  function scale(max, count) {
    const steps = count
      ? [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]
      : [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 480].map((n) => n * MIN);
    const step = steps.find((s) => max <= s * 3) || steps.at(-1);
    const n = Math.max(1, Math.ceil(max / step));
    return { top: step * n, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
  }
  const longDay = (day) =>
    new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(day + 'T00:00:00Z'));
  const shortDay = (day, i, span) => {
    const date = new Date(day + 'T00:00:00Z');
    if (span === 7) return new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
    return (span - 1 - i) % 7 === 0
      ? new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(date)
      : '';
  };
  const frame = () => `
    <div class="ka-heading"><h2>${esc(t('Mes statistiques'))}</h2><div class="ka-range" role="group" aria-label="${esc(t('Période'))}">
      ${[7, 30, 0].map((n) => `<button type="button" data-st-period="${n}">${esc(n ? t('{n} jours', { n }) : t('Total'))}</button>`).join('')}</div></div>
    <div class="sx-tiles" role="group" aria-label="${esc(t('Mesure à afficher'))}"></div>
    <section class="ka-chart sx-chart" aria-label="${esc(t('Détail par jour'))}">
      <div class="pr-head"><h3></h3><small></small></div>
      <div class="sx-plot"><div class="sx-grid" aria-hidden="true"></div><div class="sx-bars" role="group"></div><div class="sx-tip" aria-hidden="true" hidden></div></div>
      <div class="sx-facts"></div>
      <details class="sx-table"><summary>${esc(t('Voir en tableau'))}</summary><div></div></details>
    </section>
    <div class="sx-more"></div>`;
  function set(node, html) {
    if (node.sxHtml === html) return false;
    node.sxHtml = html;
    node.innerHTML = html;
    return true;
  }
  function paint() {
    const host = $('#st-board');
    if (!host || !data) return;
    if (!host.firstElementChild) host.innerHTML = frame();
    const { info, days, before, total, count, today } = gather();
    const keys = Object.keys(metrics).filter((k) => (metrics[k].local ? window.kumoDesktop?.nowPlaying || total(k) : k !== 'msg' || info));
    if (!keys.includes(metric)) metric = 'app';
    for (const b of host.querySelectorAll('[data-st-period]')) b.setAttribute('aria-pressed', String(Number(b.dataset.stPeriod) === period));

    const tiles = host.querySelector('.sx-tiles'),
      held = tiles.contains(document.activeElement);
    const changed = set(
      tiles,
      keys
        .map((k) => {
          const m = metrics[k],
            sum = total(k),
            old = before.reduce((n, d) => n + d[k], 0);
          let trend = t('{value} par jour', { value: show(k, sum / count) });
          // Comparer seulement deux semaines entièrement suivies.
          if (before.length && before[0].tracked && old) {
            const change = Math.round(((sum - old) / old) * 100);
            trend = t('{value} vs semaine passée', { value: (change > 0 ? '+' : '') + change + ' %' });
          }
          return `<button type="button" class="sx-${k}" data-st-key="${k}" aria-pressed="${k === metric}"><span>${icon(m.glyph, 17)}${esc(t(m.name))}</span><b>${esc(show(k, sum))}</b><small>${esc(trend)}</small></button>`;
        })
        .join(''),
    );
    if (changed && held) tiles.querySelector(`[data-st-key="${metric}"]`).focus({ preventScroll: true });

    const m = metrics[metric],
      span = days.length;
    const chart = host.querySelector('.sx-chart');
    chart.dataset.metric = metric;
    chart.querySelector('h3').textContent = t(m.name);
    chart.querySelector('.pr-head small').textContent = m.local
      ? t('Mesuré sur cet appareil')
      : period
        ? t('Par jour')
        : t('30 derniers jours');
    const { top, ticks } = scale(Math.max(...days.map((d) => d[metric])), m.count);
    set(
      chart.querySelector('.sx-grid'),
      ticks.map((v) => `<i style="bottom:${(v / top) * 100}%"><span>${esc(v ? show(metric, v) : '0')}</span></i>`).join(''),
    );
    const bars = chart.querySelector('.sx-bars');
    bars.setAttribute('aria-label', t(m.name) + ' · ' + t('utilise les flèches pour changer de jour'));
    if (bars.children.length !== span || bars.dataset.first !== days[0].day || bars.lang !== locale()) {
      bars.dataset.first = days[0].day;
      bars.lang = locale();
      bars.classList.toggle('dense', span > 7);
      bars.innerHTML = days
        .map((d, i) => `<button type="button" data-st-day="${i}" tabindex="${i === span - 1 ? 0 : -1}"><i></i><small>${esc(shortDay(d.day, i, span))}</small></button>`)
        .join('');
      // Point de départ des colonnes, pour qu'elles s'élèvent à l'affichage.
      void bars.offsetHeight;
    }
    days.forEach((d, i) => {
      const b = bars.children[i],
        value = d[metric];
      b.style.setProperty('--h', value ? Math.max(2, (value / top) * 100) + '%' : '0%');
      b.classList.toggle('none', !d.tracked);
      b.classList.toggle('today', d.day === today);
      b.setAttribute('aria-label', longDay(d.day) + ' · ' + (d.tracked ? show(metric, value) : t('avant le début du suivi')));
    });
    current = { days, metric };
    if (cursor >= 0) point(cursor);

    const peak = days.reduce((a, b) => (b[metric] > (a?.[metric] || 0) ? b : a), null);
    const facts = [
      ['Meilleur jour', peak ? show(metric, peak[metric]) + ' · ' + new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(peak.day + 'T00:00:00Z')) : '—'],
      ['Moyenne par jour', show(metric, total(metric) / count)],
      ...(info ? [['Flamme', flameDays(info.flame)]] : []),
    ];
    set(chart.querySelector('.sx-facts'), facts.map(([k, v]) => `<div><small>${esc(t(k))}</small><strong>${esc(v)}</strong></div>`).join(''));
    set(
      chart.querySelector('.sx-table div'),
      `<table><thead><tr><th scope="col">${esc(t('Jour'))}</th>${keys.map((k) => `<th scope="col">${esc(t(metrics[k].name))}</th>`).join('')}</tr></thead><tbody>${days
        .filter((d) => d.tracked)
        .reverse()
        .map((d) => `<tr><th scope="row">${esc(longDay(d.day))}</th>${keys.map((k) => `<td>${esc(show(k, d[k]))}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`,
    );
    const facts2 = [
      ...(info ? [['Sparkles', 'XP totale', number(info.xp)], ['CircleCheck', 'Quêtes terminées', number(info.total.quests)], ['Smile', 'Réactions données', number(info.total.react)]] : []),
      ['UsersRound', 'Amis', number(allDms().length)],
      ['Orbit', 'Serveurs', number(data.servers.filter((s) => s.kind !== 'group').length)],
      ['MessagesSquare', 'Groupes', number(data.servers.filter((s) => s.kind === 'group').length)],
    ];
    set(host.querySelector('.sx-more'), facts2.map(([g, name, n]) => `<div>${icon(g, 17)}<b>${esc(n)}</b><small>${esc(t(name))}</small></div>`).join(''));
  }
  let current;
  function point(i) {
    const bars = $('#st-board .sx-bars'),
      tip = $('#st-board .sx-tip'),
      b = bars?.children[i];
    if (!b || !current) return;
    cursor = i;
    for (const other of bars.children) other.classList.toggle('on', other === b);
    const d = current.days[i];
    tip.replaceChildren();
    const value = document.createElement('strong'),
      name = document.createElement('span');
    value.textContent = d.tracked ? show(current.metric, d[current.metric]) : '—';
    name.textContent = d.tracked ? longDay(d.day) : t('avant le début du suivi');
    tip.append(value, name);
    tip.hidden = false;
    const x = bars.offsetLeft + b.offsetLeft + b.offsetWidth / 2 - tip.offsetWidth / 2;
    tip.style.left = Math.max(0, Math.min(x, bars.parentElement.offsetWidth - tip.offsetWidth)) + 'px';
  }
  function leave() {
    cursor = -1;
    const tip = $('#st-board .sx-tip');
    if (tip) tip.hidden = true;
    for (const b of document.querySelectorAll('#st-board .sx-bars .on')) b.classList.remove('on');
  }
  for (const type of ['pointerover', 'focusin', 'click'])
    document.addEventListener(type, (e) => {
      const b = e.target.closest?.('[data-st-day]');
      if (b) point(Number(b.dataset.stDay));
      else if (type !== 'focusin' && cursor >= 0) leave();
    });
  document.addEventListener('focusout', (e) => {
    if (e.target.closest?.('[data-st-day]')) leave();
  });
  document.addEventListener('keydown', (e) => {
    const b = e.target.closest?.('[data-st-day]');
    if (!b) return;
    const all = [...b.parentElement.children],
      i = all.indexOf(b);
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined || !all[to]) return;
    e.preventDefault();
    b.tabIndex = -1;
    all[to].tabIndex = 0;
    all[to].focus();
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-st-period],[data-st-key]');
    if (!b) return;
    if (b.dataset.stPeriod) period = Number(b.dataset.stPeriod);
    if (b.dataset.stKey) metric = b.dataset.stKey;
    leave();
    paint();
  });
  return { paint };
})();
