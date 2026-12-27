'use strict';
// Progression des comptes : XP, quêtes, flamme, succès. Tout est mesuré par le serveur.
// Les compteurs vivent en mémoire et dans leur propre petit fichier, écrit au plus une
// fois par minute : un message n'ajoute rien au journal de la base ni à sa copie.
const fs = require('node:fs');
const rules = require('./dist/progression-model.js');
const { MIN, DAY, gains } = rules;
const HISTORY = 30,
  FLUSH = MIN,
  ZONE_DELAY = 7 * DAY,
  BEAT = 90000, // au-delà, la veille ou une coupure ne compte pas comme du temps passé
  PING = 15000;
const emptyDay = () => ({
  msg: 0,
  react: 0,
  reply: 0,
  voice: 0,
  active: 0,
  xpMsg: 0,
  xpVoice: 0,
  xpReact: 0,
  rooms: [],
  reacted: [],
  done: [],
});
const fresh = (born, now) => ({
  born,
  since: now,
  xp: 0,
  zone: '',
  zoneAt: 0,
  day: '',
  flame: 0,
  best: 0,
  total: { msg: 0, react: 0, voice: 0, active: 0, stream: 0, quests: 0 },
  today: emptyDay(),
  // Par jour : temps, vocal, stream, messages, XP. Trente jours au plus.
  days: {},
  won: {},
  newYear: 0,
});
const [ACTIVE, VOICE, STREAM, MSG, XP] = [0, 1, 2, 3, 4];

function createProgress(file, { clock = Date.now, born = () => 0, friends = () => 0, notify = () => false } = {}) {
  let records = {},
    dirty = false,
    timer = null;
  // Repères éphémères, jamais enregistrés.
  const beats = new Map(),
    pings = new Map(),
    sent = new Map(),
    waiting = new Map();
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (saved && typeof saved.records === 'object') records = saved.records || {};
  } catch (error) {
    // Un fichier illisible est mis de côté, jamais écrasé en silence.
    if (error.code !== 'ENOENT')
      try {
        fs.renameSync(file, file + '.illisible');
      } catch {}
  }
  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!dirty) return;
    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify({ version: 1, records }), { mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
      dirty = false;
    } catch {
      schedule();
    }
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(flush, FLUSH);
    timer.unref();
  }
  function touch() {
    dirty = true;
    schedule();
  }
  // Le fichier suit le compte, pas seulement son numéro : une base remplacée repart de zéro.
  function record(who) {
    const origin = born(who) || 0;
    if (records[who]?.born !== origin) {
      records[who] = fresh(origin, clock());
      touch();
    }
    return records[who];
  }
  const peek = (who) => (records[who]?.born === (born(who) || 0) ? records[who] : null);
  // Progression de Kumo 0.7.4 (profil.journey) : XP, flamme et record, une seule fois.
  function inherit(who, journey) {
    const rec = record(who);
    if (rec.inherited) return;
    const n = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
    rec.xp = Math.max(rec.xp, n(journey.xp));
    rec.flame = Math.max(rec.flame, n(journey.streak));
    rec.best = Math.max(rec.best, n(journey.best), rec.flame);
    if (!rec.day && n(journey.day)) rec.day = rules.dayFrom(journey.day);
    rec.inherited = true;
    touch();
    flush();
  }
  function tell(who, event) {
    const message = { type: 'progress', ...event };
    if (notify(who, message)) return;
    const list = waiting.get(who) || [];
    waiting.set(who, [...list, message].slice(-6));
  }
  function log(rec, index, amount) {
    if (!rec.day) return;
    (rec.days[rec.day] ||= [0, 0, 0, 0, 0])[index] += amount;
  }
  function earn(who, rec, amount) {
    if (amount <= 0) return;
    const before = rules.levelOf(rec.xp);
    rec.xp += amount;
    log(rec, XP, amount);
    const level = rules.levelOf(rec.xp);
    if (level > before) tell(who, { kind: 'level', value: level });
  }
  const measure = (who, rec, key) =>
    key === 'best'
      ? rec.best
      : key === 'level'
        ? rules.levelOf(rec.xp)
        : key === 'friends'
          ? friends(who)
          : rec.total[key] || 0;
  const questValue = (rec, key) => (key === 'rooms' ? rec.today.rooms.length : rec.today[key] || 0);
  // Récompenses dues après un changement. Une quête ou un succès ne se gagne qu'une fois.
  function settle(who, rec) {
    if (rec.day)
      for (const quest of rules.questsOf(who, rec.day))
        if (!rec.today.done.includes(quest.id) && questValue(rec, quest.key) >= quest.goal) {
          rec.today.done.push(quest.id);
          rec.total.quests++;
          tell(who, { kind: 'quest', id: quest.id, value: quest.xp });
          earn(who, rec, quest.xp);
        }
    for (const feat of rules.feats)
      if (!rec.won[feat.id] && measure(who, rec, feat.key) >= feat.goal) {
        rec.won[feat.id] = clock();
        tell(who, { kind: 'feat', id: feat.id });
      }
  }
  // Le jour ne recule jamais : changer de fuseau ne rejoue pas une journée.
  function roll(who, rec, now) {
    if (!rec.zone) return;
    const day = rules.localDay(now, rec.zone);
    if (rec.day && day <= rec.day) return;
    const gap = rec.day ? rules.dayNumber(day) - rules.dayNumber(rec.day) : 0;
    rec.flame = gap === 1 ? rec.flame + 1 : 1;
    rec.best = Math.max(rec.best, rec.flame);
    rec.day = day;
    rec.today = emptyDay();
    rec.days[day] ||= [0, 0, 0, 0, 0];
    const oldest = rules.dayFrom(rules.dayNumber(day) - HISTORY + 1);
    for (const key of Object.keys(rec.days)) if (key < oldest) delete rec.days[key];
    if (rec.flame > 1) tell(who, { kind: 'flame', value: rec.flame });
    touch();
  }
  // Présence constatée : connexion, requête, battement ou départ.
  function seen(who) {
    const now = clock(),
      rec = record(who);
    if (rules.inNewYear(now) && !rec.newYear) {
      rec.newYear = now;
      tell(who, { kind: 'badge', id: 'newyear' });
      dirty = true;
      flush();
    }
    if (rec.zone) {
      const day = rec.day;
      roll(who, rec, now);
      if (day !== rec.day) settle(who, rec);
    }
    return rec;
  }
  // Fuseau annoncé par l'appareil : libre la première fois, puis une fois par semaine.
  function zone(who, name) {
    const now = clock(),
      rec = record(who);
    if (!rules.validZone(name) || name === rec.zone) return;
    if (rec.zone && now - rec.zoneAt < ZONE_DELAY) return;
    // La journée en cours est d'abord validée dans l'ancien fuseau.
    roll(who, rec, now);
    rec.zone = name;
    rec.zoneAt = now;
    touch();
  }
  // Temps passé, relevé pour chaque compte connecté, quel que soit le nombre de fenêtres.
  function tick(online) {
    const now = clock();
    for (const who of beats.keys()) if (!online.has(who)) beats.delete(who);
    for (const [who, ping] of pings) if (now - ping.at > MIN) pings.delete(who);
    for (const [who, at] of sent) if (now - at.count > 10 * MIN) sent.delete(who);
    for (const who of online) {
      const rec = record(who);
      if (!rec.zone) zone(who, rules.defaultZone);
      seen(who);
      const elapsed = now - (beats.get(who) ?? now);
      beats.set(who, now);
      if (elapsed <= 0 || elapsed > BEAT) continue;
      rec.total.active += elapsed;
      rec.today.active += elapsed;
      log(rec, ACTIVE, elapsed);
      settle(who, rec);
      touch();
    }
  }
  // Un signal vocal ne vaut que la durée écoulée au serveur depuis le précédent.
  function voice(who, { counted, streaming }) {
    const now = clock(),
      last = pings.get(who);
    // Deux appareils du même compte ne comptent pas double et ne s'annulent pas.
    if (last && now - last.at < 1000) return;
    pings.set(who, { at: now, counted, streaming });
    if (!counted || !last?.counted) return;
    const elapsed = Math.min(now - last.at, PING);
    if (now - last.at > 2 * PING) return;
    const rec = seen(who);
    rec.total.voice += elapsed;
    rec.today.voice += elapsed;
    log(rec, VOICE, elapsed);
    if (streaming && last.streaming) {
      rec.total.stream += elapsed;
      log(rec, STREAM, elapsed);
    }
    const due = Math.min(gains.voiceCap, Math.floor(rec.today.voice / MIN) * gains.voice);
    const won = due - rec.today.xpVoice;
    if (won > 0) {
      rec.today.xpVoice = due;
      earn(who, rec, won);
    }
    settle(who, rec);
    touch();
  }
  const leaveVoice = (who) => pings.delete(who);
  function posted(who, { channel, reply }) {
    const now = clock(),
      last = sent.get(who) || { count: -Infinity, xp: -Infinity };
    if (now - last.count < rules.countGap) return;
    const rec = seen(who);
    rec.total.msg++;
    rec.today.msg++;
    log(rec, MSG, 1);
    if (reply) rec.today.reply++;
    if (rec.today.rooms.length < 8 && !rec.today.rooms.includes(channel)) rec.today.rooms.push(channel);
    const paid = now - last.xp >= gains.messageGap && rec.today.xpMsg < gains.messageCap;
    sent.set(who, { count: now, xp: paid ? now : last.xp, react: last.react });
    if (paid) {
      rec.today.xpMsg += gains.message;
      earn(who, rec, gains.message);
    }
    settle(who, rec);
    touch();
  }
  // Retirer puis remettre une réaction ne rapporte rien : chaque message compte une fois par jour.
  function reacted(who, message) {
    const now = clock(),
      rec = seen(who);
    if (rec.today.reacted.includes(message) || rec.today.reacted.length >= 60) return;
    rec.today.reacted.push(message);
    rec.total.react++;
    rec.today.react++;
    const last = sent.get(who) || { count: -Infinity, xp: -Infinity };
    if (now - (last.react ?? -Infinity) >= gains.reactionGap && rec.today.xpReact < gains.reactionCap) {
      sent.set(who, { ...last, react: now });
      rec.today.xpReact += gains.reaction;
      earn(who, rec, gains.reaction);
    }
    settle(who, rec);
    touch();
  }
  // Fiche privée, demandée par son propriétaire. Elle ne voyage jamais dans les vues partagées.
  function details(who) {
    const rec = seen(who);
    settle(who, rec);
    const news = waiting.get(who) || [];
    waiting.delete(who);
    return {
      now: clock(),
      xp: rec.xp,
      since: rec.since,
      day: rec.day,
      zone: rec.zone,
      flame: rec.flame,
      best: rec.best,
      total: { ...rec.total },
      today: { msg: rec.today.xpMsg, voice: rec.today.xpVoice, react: rec.today.xpReact },
      quests: rec.day
        ? rules
            .questsOf(who, rec.day)
            .map((q) => ({ id: q.id, value: Math.min(q.goal, questValue(rec, q.key)), done: rec.today.done.includes(q.id) }))
        : [],
      feats: rules.feats.map((f) => ({
        id: f.id,
        value: Math.min(f.goal, measure(who, rec, f.key)),
        at: rec.won[f.id] || 0,
      })),
      days: Object.fromEntries(Object.entries(rec.days).map(([day, row]) => [day, row.slice()])),
      news,
    };
  }
  // Seuls le niveau et le badge daté sont visibles des autres. La flamme reste privée :
  // elle trahirait la connexion d'une personne qui masque sa présence.
  function decorate(view) {
    for (const p of view.people) {
      const rec = peek(p.id);
      p.level = rec ? rules.levelOf(rec.xp) : 1;
      if (rec?.newYear) p.newYear = rec.newYear;
    }
    return view;
  }
  return { inherit, seen, zone, tick, voice, leaveVoice, posted, reacted, details, decorate, flush, file };
}
module.exports = { createProgress };
