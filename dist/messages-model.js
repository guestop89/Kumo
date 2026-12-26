'use strict';
// Mentions et fils de discussion. Règles communes au serveur et à l'aperçu autonome.
const KumoMessagesModel = (() => {
  const markdown = typeof module === 'undefined' ? KumoMarkdown : require('./markdown.js');
  const MAX_MENTIONS = 20,
    MAX_THREADS = 500;
  const everyone = 'everyone';
  const key = (value) => String(value).normalize('NFKC').toLowerCase();
  const ensure = (ok, reason = 'Action impossible.') => {
    if (!ok) throw Error(reason);
  };
  // people : liste de { id, name } qui peuvent lire la discussion.
  function find(text, people, allowEveryone = false) {
    const names = markdown.mentions(text);
    if (!names.length) return { ids: [], everyone: false };
    const byName = new Map(people.map((p) => [key(p.name), p.id]));
    const ids = new Set();
    let all = false;
    for (const word of names)
      markdown.resolve(word, (w) => {
        const id = byName.get(key(w));
        if (id !== undefined) {
          if (ids.size < MAX_MENTIONS) ids.add(id);
          return true;
        }
        if (key(w) !== everyone) return false;
        all = true;
        return true;
      });
    return { ids: [...ids], everyone: all && allowEveryone };
  }
  function mayAll(spaces, server, who, room) {
    return server?.kind === 'group' || spaces.can(server, who, 'mention', room);
  }
  // Les MP n'enregistrent rien : leurs mentions se calculent chez le client.
  function mark(state, who, message, server, spaces) {
    delete message.mentions;
    delete message.everyone;
    if (!server || !message.text) return;
    const room = server.channels.find((c) => c.id === message.channel);
    const readers = server.members
      .filter((id) => server.kind === 'group' || spaces.can(server, id, 'read', room))
      .map((id) => state.people[id])
      .filter(Boolean);
    const found = find(message.text, readers, mayAll(spaces, server, who, room));
    if (found.ids.length) message.mentions = found.ids;
    if (found.everyone) message.everyone = true;
  }
  // Un fil porte l'identifiant du message dont il part. Ses messages gardent le salon
  // d'origine (champ channel), donc exactement les mêmes droits, et ajoutent le champ thread.
  const thread = (state, id) => state.threads?.find((t) => t.id === id);
  const title = (value) =>
    typeof value === 'string'
      ? value
          .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ')
          .trim()
          .slice(0, 60)
      : '';
  function checkPost(state, op) {
    if (op.thread === undefined || op.thread === null) return;
    ensure(
      thread(state, op.thread)?.channel === op.channel && !op.channel.startsWith('dm-'),
      'Ce fil a été supprimé.',
    );
    return op.thread;
  }
  function apply(state, who, op, { message, server, spaces, admin }) {
    const current = thread(state, message.id);
    if (op.type === 'thread-create') {
      ensure(server && server.kind !== 'group' && !message.thread, 'Un fil part d’un message de salon.');
      ensure(!current, 'Ce message a déjà un fil.');
      const list = (state.threads ||= []);
      ensure(
        list.filter((t) => t.channel === message.channel).length < MAX_THREADS,
        'Ce salon a trop de fils. Supprimes-en un.',
      );
      const name = title(op.name);
      ensure(name, 'Donne un nom au fil.');
      list.push({ id: message.id, channel: message.channel, name, by: who, at: Date.now() });
      return;
    }
    ensure(current, 'Ce fil a été supprimé.');
    ensure(
      current.by === who ||
        admin ||
        spaces.can(
          server,
          who,
          'moderate',
          server?.channels.find((c) => c.id === message.channel),
        ),
    );
    if (op.type === 'thread-edit') {
      const name = title(op.name);
      ensure(name, 'Donne un nom au fil.');
      current.name = name;
      return;
    }
    state.threads = state.threads.filter((t) => t !== current);
    state.messages = state.messages.filter((m) => m.thread !== current.id);
  }
  // Après tout retrait de messages (message, salon, serveur), les fils orphelins disparaissent.
  function prune(state) {
    if (!state.threads?.length) return;
    const roots = new Set(state.messages.map((m) => m.id));
    const kept = state.threads.filter((t) => roots.has(t.id));
    if (kept.length === state.threads.length) return;
    state.threads = kept;
    const alive = new Set(kept.map((t) => t.id));
    state.messages = state.messages.filter((m) => !m.thread || alive.has(m.thread));
  }
  const directory = (state, readable) => (state.threads || []).filter((t) => readable.has(t.channel));
  return { find, mark, mayAll, thread, title, checkPost, apply, prune, directory };
})();
if (typeof module !== 'undefined') module.exports = KumoMessagesModel;
