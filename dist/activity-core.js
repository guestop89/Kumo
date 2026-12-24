'use strict';
// Horaires civils locaux, y compris les journées de 23 h ou 25 h.
const KumoActivityCore = (() => {
  const keys = ['app', 'voice', 'stream', 'game', 'music'];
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
    for (const day in book.days)
      if (day < min) {
        // Ne garder que les sommes, jamais un calendrier complet ni le détail des activités.
        const archive = (book.archive ||= {});
        for (const key of keys) archive[key] = (archive[key] || 0) + duration(book.days[day]?.[key]);
        delete book.days[day];
      }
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
  function duration(stat) {
    return stat ? stat.total + stat.spans.reduce((sum, [a, b]) => sum + b - a, 0) : 0;
  }
  function summary(book, now, period) {
    const lifetime = period === 0;
    if (lifetime) period = 30;
    const totals = Object.fromEntries(keys.map((k) => [k, 0]));
    let count = 0;
    const days = Array.from({ length: period }, (_, i) => {
      const d = offset(now, i + 1 - period);
      const day = dateKey(d),
        tracked = day >= book.since;
      if (tracked) count++;
      const row = { day, date: d, tracked };
      for (const key of keys) {
        const stat = book.days[day]?.[key];
        row[key] = duration(stat);
        totals[key] += row[key];
      }
      return row;
    });
    if (lifetime) {
      count = Math.max(1, 1 + (Date.parse(dateKey(now)) - Date.parse(book.since)) / 86400000);
      for (const key of keys) {
        totals[key] = book.archive?.[key] || 0;
        for (const [day, row] of Object.entries(book.days))
          if (day <= dateKey(now)) totals[key] += duration(row[key]);
      }
    }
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
  function caption(options, flags, track, game) {
    const title = String(track?.title || '').trim();
    const artist = String(track?.artist || '').trim();
    const music = options.music && title ? 'Écoute ' + title + (artist ? ' · ' + artist : '') : '';
    const status = options.live && (flags.stream ? 'Partage son écran' : flags.voice ? 'En vocal' : '');
    return [options.game && game && 'Joue à ' + game, status, music]
      .filter(Boolean)
      .join(' · ')
      .replace(/\s+/g, ' ')
      .slice(0, 120);
  }
  // Le serveur et le client n'acceptent qu'une fiche très bornée, sans URL externe.
  function presence(input) {
    const safe = (v, n = 120) =>
      typeof v === 'string'
        ? v
            .replace(/[\x00-\x1f\x7f]/g, ' ')
            .trim()
            .slice(0, n)
        : '';
    const game = safe(input.game, 60);
    const out = {};
    if (game) {
      out.game = game;
      out.hue = Number.isInteger(input.hue) && input.hue >= 0 && input.hue < 360 ? input.hue : 218;
    }
    const song = input.song;
    const title = safe(song?.title);
    if (title) {
      out.song = { title, artist: safe(song.artist), album: safe(song.album) };
      const cover = song.cover;
      if (
        typeof cover === 'string' &&
        cover.length <= 32023 &&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(cover)
      )
        out.song.cover = cover;
    }
    if (['voice', 'stream'].includes(input.call)) out.call = input.call;
    return out;
  }
  return { presence, fresh, add, segment, summary, format, caption, keys };
})();
if (typeof module !== 'undefined') module.exports = KumoActivityCore;
