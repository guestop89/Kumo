'use strict';
// Horaires civils locaux, y compris les journées de 23 h ou 25 h.
const KumoActivityCore = (() => {
  const keys = ['app', 'voice', 'stream'];
  const dateKey = (date) => {
    const d = new Date(date);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  };
  function offset(date, n) {
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }
  function fresh(now) {
    return { since: dateKey(now), days: {} };
  }
  function segment(start, now, elapsed, flags) {
    // Une correction de l'horloge ou la mise en veille ne doit pas compter comme du temps en ligne.
    if (now <= start || elapsed < 0 || elapsed > 90000 || Math.abs(now - start - elapsed) > 2000) return null;
    return { start, now, flags };
  }
  function add(book, interval) {
    if (!interval) return;
    let { start, now, flags } = interval;
    const min = dateKey(offset(now, -29));
    for (const day in book.days) if (day < min) delete book.days[day];
    while (start < now) {
      const day = dateKey(start);
      const end = Math.min(now, offset(start, 1).getTime());
      if (end <= start) break;
      const record = (book.days[day] ||= {});
      for (const key of keys) {
        if (!flags[key]) continue;
        // Réunir les intervalles récents évite de compter deux fois les fenêtres du même compte.
        const stat = (record[key] ||= { total: 0, spans: [] });
        const spans = [...stat.spans, [start, end]].sort((a, b) => a[0] - b[0]);
        stat.spans = [];
        for (const pair of spans) {
          const last = stat.spans.at(-1);
          if (last && last[1] >= pair[0]) last[1] = Math.max(last[1], pair[1]);
          else stat.spans.push(pair);
        }
        while (stat.spans[0]?.[1] < now - 120000) {
          const [a, b] = stat.spans.shift();
          stat.total += b - a;
        }
      }
      start = end;
    }
  }
  function summary(book, now, period) {
    const totals = { app: 0, voice: 0, stream: 0 };
    let count = 0;
    const days = Array.from({ length: period }, (_, i) => {
      const d = offset(now, i + 1 - period);
      const day = dateKey(d),
        tracked = day >= book.since;
      if (tracked) count++;
      const row = { day, date: d, tracked };
      for (const key of keys) {
        const stat = book.days[day]?.[key];
        row[key] = stat ? stat.total + stat.spans.reduce((sum, [a, b]) => sum + b - a, 0) : 0;
        totals[key] += row[key];
      }
      return row;
    });
    return { totals, days, count };
  }
  function format(ms, precise = false) {
    const sec = Math.floor(ms / 1000),
      min = Math.floor(sec / 60),
      hours = Math.floor(min / 60);
    if (!min) return sec + ' s';
    if (!hours) return min + ' min' + (precise ? ' ' + (sec % 60) + ' s' : '');
    return hours + ' h ' + String(min % 60).padStart(2, '0') + (precise ? ' min ' + (sec % 60) + ' s' : '');
  }
  function caption(options, flags, track) {
    const title = String(track?.title || '').trim();
    const artist = String(track?.artist || '').trim();
    const music = options.music && title ? 'Écoute ' + title + (artist ? ' · ' + artist : '') : '';
    const status = options.live && (flags.stream ? 'Partage son écran' : flags.voice ? 'En vocal' : '');
    return [status, music].filter(Boolean).join(' · ').replace(/\s+/g, ' ').slice(0, 120);
  }
  return { fresh, add, segment, summary, format, caption, keys };
})();
if (typeof module !== 'undefined') module.exports = KumoActivityCore;
