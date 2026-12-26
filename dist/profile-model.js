'use strict';
// Bulle du jour, jeux favoris et cadres : règles communes au serveur et au navigateur.
const KumoProfileModel = (() => {
  const day = 86400000;
  const limits = Object.freeze({ bubble: 60, games: 8, game: 40 });
  // Catalogue de la boutique. Tout y est gratuit : un identifiant inconnu est refusé.
  const frames = Object.freeze(['nebula', 'eclipse', 'cloudcat']);
  const types = ['bubble', 'games', 'frame'];
  const ensure = (ok, reason = 'Action indisponible.') => {
    if (!ok) throw Error(reason);
  };
  const tidy = (value) =>
    value
      .normalize('NFC')
      .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  function emoji(value) {
    if (value === undefined || value === '') return '';
    ensure(
      typeof value === 'string' && value.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value),
      'Choisis un seul émoji.',
    );
    ensure([...new Intl.Segmenter('fr').segment(value)].length === 1, 'Choisis un seul émoji.');
    return value;
  }
  const alive = (bubble, now = Date.now()) => !!bubble && bubble.until > now;
  // Une bulle périmée est retirée de la base à la première écriture qui suit.
  function sweep(state) {
    for (const p of state.people) if (p.bubble && !alive(p.bubble)) delete p.bubble;
  }
  function guard(state, who, op, community) {
    if (!types.includes(op.type)) return;
    // Retirer un élément de son profil reste toujours possible.
    if (op.clear === true || (op.type === 'frame' && op.action === 'remove')) return;
    ensure(community.permitted(state, who, 'profiles'), 'Personnalisation du profil · option désactivée par l’administration.');
    if (op.type === 'bubble')
      ensure(!(state.timeouts?.[who] > Date.now()), 'Envoi suspendu temporairement. Ta bulle attendra un peu.');
  }
  function apply(state, who, op) {
    const p = state.people[who];
    if (op.type === 'bubble') {
      if (op.clear === true) return delete p.bubble;
      ensure(typeof op.text === 'string' && op.text.length <= limits.bubble * 2);
      const text = tidy(op.text);
      ensure([...text].length <= limits.bubble, 'Ta bulle est trop longue.');
      const symbol = emoji(op.emoji);
      ensure(text || symbol, 'Écris quelques mots ou choisis un émoji.');
      p.bubble = { text, emoji: symbol, until: Date.now() + day };
    } else if (op.type === 'games') {
      ensure(Array.isArray(op.games) && op.games.length <= limits.games, 'Huit jeux au maximum.');
      const list = [];
      for (const game of op.games) {
        ensure(typeof game === 'string' && game.length <= limits.game * 2);
        const name = tidy(game);
        ensure(name && [...name].length <= limits.game, 'Indique un nom de jeu plus court.');
        if (!list.some((other) => other.toLowerCase() === name.toLowerCase())) list.push(name);
      }
      if (list.length) p.games = list;
      else delete p.games;
    } else if (op.type === 'frame') {
      ensure(['get', 'wear', 'remove'].includes(op.action));
      if (op.action === 'remove') return delete p.frame;
      ensure(frames.includes(op.id), 'Ce cadre n’existe pas.');
      const owned = (p.frames || []).filter((id) => frames.includes(id));
      if (op.action === 'get') {
        ensure(!owned.includes(op.id), 'Ce cadre est déjà dans ton inventaire.');
        p.frames = [...owned, op.id];
      } else {
        ensure(owned.includes(op.id), 'Ajoute d’abord ce cadre à ton inventaire.');
        p.frame = op.id;
      }
    }
  }
  const friends = (state, a, b) =>
    state.relationships.some((r) => r.accepted && ((r.from === a && r.to === b) || (r.from === b && r.to === a)));
  // « hidden » réunit déjà les blocages, la présence masquée et les fiches limitées.
  function visible(state, who, p, { own, hidden, limited, prefs }) {
    const bubble =
      alive(p.bubble) && (own || (!hidden && (prefs.bubbleFriends !== true || friends(state, who, p.id)))) ? p.bubble : null;
    return {
      bubble,
      games: limited ? [] : p.games || [],
      frame: !limited && frames.includes(p.frame) ? p.frame : '',
    };
  }
  // L'inventaire ne figure que dans la vue de son propriétaire.
  const directory = (state, who) => ({ wardrobe: (state.people[who].frames || []).filter((id) => frames.includes(id)) });
  // Réponse à la demande, pour ne pas recalculer ces listes à chaque synchronisation.
  function mutual(state, who, id, community) {
    ensure(Number.isSafeInteger(id) && id !== who && state.people[id]);
    if (community.blocked(state, who, id)) return { friends: [], since: null };
    const known =
      state.servers.some((s) => s.members.includes(who) && s.members.includes(id)) ||
      state.relationships.some((r) => [r.from, r.to].includes(who) && [r.from, r.to].includes(id));
    ensure(known, 'Ce profil n’est pas accessible.');
    const circle = (a) =>
      new Set(state.relationships.filter((r) => r.accepted && [r.from, r.to].includes(a)).map((r) => (r.from === a ? r.to : r.from)));
    const theirs = circle(id);
    const link = state.relationships.find((r) => r.accepted && [r.from, r.to].includes(who) && [r.from, r.to].includes(id));
    return {
      friends: [...circle(who)].filter((other) => theirs.has(other) && !community.blocked(state, id, other)),
      since: link?.since || null,
    };
  }
  return { types, limits, frames, day, alive, sweep, guard, apply, visible, directory, mutual, tidy };
})();
if (typeof module !== 'undefined') module.exports = KumoProfileModel;
