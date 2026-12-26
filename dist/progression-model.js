'use strict';
// Règles de progression, partagées par le serveur (qui calcule) et l'interface (qui affiche).
// Aucune fonction ne lit l'horloge : l'instant est toujours donné par le serveur.
const KumoProgression = (() => {
  const MIN = 60000,
    HOUR = 60 * MIN,
    DAY = 24 * HOUR;
  // Barème. Les délais et les plafonds quotidiens rendent l'envoi en rafale inutile.
  const gains = Object.freeze({
    message: 15, // un message compté au plus par minute
    messageGap: MIN,
    messageCap: 600,
    voice: 4, // par minute en vocal, à deux au moins, micro et son actifs
    voiceCap: 720,
    reaction: 3, // sur le message de quelqu'un d'autre
    reactionGap: 15000,
    reactionCap: 60,
  });
  // Écart minimal entre deux messages comptés dans les quêtes, les succès et les statistiques.
  const countGap = 5000;
  const maxLevel = 100;
  // Coût du passage de n à n + 1 : 120 + 60 n + 9 n².
  // Repères (XP cumulée) : niv. 5 = 1 350, niv. 10 = 6 345, niv. 20 = 35 910, niv. 50 = 443 205, niv. 100 = 3 264 030.
  // Une journée très active rapporte environ 1 000 XP.
  const cost = (n) => 120 + 60 * n + 9 * n * n;
  const floors = [0, 0];
  for (let n = 1; n < maxLevel; n++) floors.push(floors[n] + cost(n));
  function levelOf(xp) {
    let low = 1,
      high = maxLevel;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (floors[mid] <= xp) low = mid;
      else high = mid - 1;
    }
    return low;
  }
  function gauge(xp) {
    const level = levelOf(xp);
    if (level === maxLevel) return { level, into: 0, need: 0, ratio: 1 };
    const into = xp - floors[level],
      need = cost(level);
    return { level, into, need, ratio: into / need };
  }
  // Neuf emblèmes. Chaque palier garde le nuage de Kumo et l'enrichit.
  const tiers = Object.freeze([
    { from: 1, name: 'Brume' },
    { from: 5, name: 'Nuage' },
    { from: 10, name: 'Première étoile' },
    { from: 20, name: 'Croissant de lune' },
    { from: 30, name: 'Comète' },
    { from: 45, name: 'Planète' },
    { from: 60, name: 'Constellation' },
    { from: 80, name: 'Aurore' },
    { from: 100, name: 'Voie lactée' },
  ]);
  const tierOf = (level) => tiers.findLastIndex((t) => level >= t.from);

  // Journées civiles d'un fuseau. Une clé AAAA-MM-JJ se compare comme du texte.
  const formats = new Map();
  function validZone(zone) {
    if (typeof zone !== 'string' || zone.length > 64 || !/^[A-Za-z]+(?:[/_+-][A-Za-z0-9_+-]+)*$/.test(zone))
      return false;
    if (formats.has(zone)) return true;
    try {
      const format = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      if (formats.size > 700) formats.clear();
      formats.set(zone, format);
      return true;
    } catch {
      return false;
    }
  }
  const defaultZone = 'Europe/Paris';
  function localDay(now, zone) {
    if (!validZone(zone)) validZone((zone = defaultZone));
    const parts = Object.fromEntries(
      formats
        .get(zone)
        .formatToParts(now)
        .map((p) => [p.type, p.value]),
    );
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  const dayNumber = (day) => Math.round(Date.parse(day + 'T00:00:00Z') / DAY);
  const dayFrom = (n) => new Date(n * DAY).toISOString().slice(0, 10);

  // Trois quêtes par jour, une par difficulté. Le tirage dépend du compte et du jour, rien d'autre.
  const pools = Object.freeze([
    [
      { id: 'msg-5', key: 'msg', goal: 5, xp: 40, text: 'Envoyer 5 messages' },
      { id: 'react-3', key: 'react', goal: 3, xp: 40, text: 'Réagir à 3 messages' },
      { id: 'active-15', key: 'active', goal: 15 * MIN, xp: 40, text: 'Passer 15 minutes sur Kumo' },
      { id: 'reply-1', key: 'reply', goal: 1, xp: 40, text: 'Répondre à un message' },
    ],
    [
      { id: 'msg-15', key: 'msg', goal: 15, xp: 80, text: 'Envoyer 15 messages' },
      { id: 'react-8', key: 'react', goal: 8, xp: 80, text: 'Réagir à 8 messages' },
      { id: 'active-45', key: 'active', goal: 45 * MIN, xp: 80, text: 'Passer 45 minutes sur Kumo' },
      { id: 'reply-4', key: 'reply', goal: 4, xp: 80, text: 'Répondre à 4 messages' },
      { id: 'rooms-2', key: 'rooms', goal: 2, xp: 80, text: 'Écrire dans 2 conversations' },
    ],
    [
      { id: 'msg-40', key: 'msg', goal: 40, xp: 150, text: 'Envoyer 40 messages' },
      { id: 'voice-20', key: 'voice', goal: 20 * MIN, xp: 150, text: 'Discuter 20 minutes en vocal' },
      { id: 'active-120', key: 'active', goal: 120 * MIN, xp: 150, text: 'Passer 2 heures sur Kumo' },
      { id: 'reply-10', key: 'reply', goal: 10, xp: 150, text: 'Répondre à 10 messages' },
      { id: 'rooms-4', key: 'rooms', goal: 4, xp: 150, text: 'Écrire dans 4 conversations' },
    ],
  ]);
  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function questsOf(who, day) {
    const used = new Set();
    return pools.map((pool, i) => {
      // Trois mesures différentes : aucune quête n'est incluse dans une autre.
      const list = pool.filter((q) => !used.has(q.key));
      const quest = list[hash(who + '|' + day + '|' + i) % list.length];
      used.add(quest.key);
      return quest;
    });
  }

  // Succès, du plus facile au plus dur. `key` désigne une mesure calculée par le serveur.
  const feats = Object.freeze([
    { id: 'hello', key: 'msg', goal: 1, name: 'Premier souffle', text: 'Envoyer un premier message' },
    { id: 'hour', key: 'active', goal: HOUR, name: 'Bien installé', text: 'Passer 1 heure sur Kumo' },
    { id: 'friend', key: 'friends', goal: 1, name: 'Main tendue', text: 'Avoir un ami sur Kumo' },
    { id: 'react', key: 'react', goal: 25, name: 'Bonne humeur', text: 'Réagir à 25 messages' },
    { id: 'flame3', key: 'best', goal: 3, name: 'Étincelle', text: 'Se connecter 3 jours de suite' },
    { id: 'voice1', key: 'voice', goal: HOUR, name: 'Vive voix', text: 'Discuter 1 heure en vocal' },
    { id: 'msg500', key: 'msg', goal: 500, name: 'Moulin à paroles', text: 'Envoyer 500 messages' },
    { id: 'quests', key: 'quests', goal: 30, name: 'Explorateur', text: 'Terminer 30 quêtes' },
    { id: 'stream10', key: 'stream', goal: 10 * HOUR, name: 'Grand écran', text: 'Partager son écran 10 heures' },
    { id: 'level20', key: 'level', goal: 20, name: 'Clair de lune', text: 'Atteindre le niveau 20' },
    { id: 'flame30', key: 'best', goal: 30, name: 'Feu de camp', text: 'Se connecter 30 jours de suite' },
    { id: 'active250', key: 'active', goal: 250 * HOUR, name: 'Chez soi', text: 'Passer 250 heures sur Kumo' },
    { id: 'voice100', key: 'voice', goal: 100 * HOUR, name: 'Nuit blanche', text: 'Discuter 100 heures en vocal' },
    { id: 'msg10k', key: 'msg', goal: 10000, name: 'Roman-fleuve', text: 'Envoyer 10 000 messages' },
    { id: 'level50', key: 'level', goal: 50, name: 'Haute altitude', text: 'Atteindre le niveau 50' },
    { id: 'flame365', key: 'best', goal: 365, name: 'Soleil éternel', text: 'Se connecter 365 jours de suite' },
  ]);

  // 1er janvier 2027, de 00:00:00 à 00:10:00 à Paris (UTC+1), bornes comprises.
  const newYear = Object.freeze({ start: Date.UTC(2026, 11, 31, 23, 0, 0), end: Date.UTC(2026, 11, 31, 23, 10, 0) });
  const inNewYear = (now) => now >= newYear.start && now <= newYear.end;

  return {
    MIN,
    HOUR,
    DAY,
    gains,
    countGap,
    maxLevel,
    cost,
    floors,
    levelOf,
    gauge,
    tiers,
    tierOf,
    validZone,
    defaultZone,
    localDay,
    dayNumber,
    dayFrom,
    pools,
    questsOf,
    feats,
    newYear,
    inNewYear,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoProgression;
