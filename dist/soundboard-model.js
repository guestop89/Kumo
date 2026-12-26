'use strict';
// Un format PCM mono fixe permet de vérifier la durée réelle sur l’hôte, sans
// exécuter de décodeur multimédia sur les fichiers fournis par les membres.
const KumoSoundModel = (() => {
  const rate = 16000,
    seconds = 5,
    maxPersonal = 3,
    maxServer = 16;
  const requireThat = (ok, message) => {
    if (!ok) throw Error(message);
  };
  function samples(pcm) {
    const invalid = 'Extrait illisible ou trop long (5 secondes maximum).';
    requireThat(
      typeof pcm === 'string' &&
        pcm.length <= 4 * Math.ceil((rate * seconds * 2) / 3) &&
        pcm.length % 4 === 0 &&
        /^[A-Za-z0-9+/]+={0,2}$/.test(pcm),
      invalid,
    );
    const raw = atob(pcm);
    requireThat(
      raw.length % 2 === 0 && raw.length <= rate * seconds * 2 && raw.length >= rate / 5,
      'Choisis un extrait de 0,1 à 5 secondes.',
    );
    const values = new Float32Array(raw.length / 2);
    let sum = 0,
      power = 0;
    for (let i = 0; i < values.length; i++) {
      const n = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8);
      const value = (n >= 32768 ? n - 65536 : n) / 32768;
      values[i] = value;
      sum += value;
      power += value * value;
    }
    const variance = power / values.length - (sum / values.length) ** 2;
    requireThat(variance > 0.000001, 'Le son est silencieux ou trop faible.');
    return values;
  }
  function directory(state, who, servers, local) {
    const ids = new Set(servers.filter((s) => s.kind !== 'group').map((s) => s.id));
    return (state.sounds || [])
      .filter((clip) => (clip.server ? ids.has(clip.server) : clip.owner === who))
      .map(({ pcm, ...meta }) => (local ? { ...meta, pcm } : meta));
  }
  function lookup(state, who, server, id) {
    const clip = state.sounds?.find((x) => x.id === id);
    requireThat(
      clip &&
        (clip.server
          ? clip.server === server && state.servers.some((s) => s.id === server && s.members.includes(who))
          : clip.owner === who),
      'Son indisponible.',
    );
    return clip;
  }
  function apply(state, who, op, spaces) {
    const sounds = state.sounds || [];
    const scope = op.type === 'sound-delete' ? lookup(state, who, op.server, op.id).server : op.server;
    if (scope != null) {
      const s = state.servers.find((s) => s.id === scope);
      requireThat(spaces.can(s, who, 'admin'), 'Administration du serveur requise.');
    }
    if (op.type === 'sound-delete') {
      state.sounds = sounds.filter((c) => c.id !== op.id);
      return;
    }
    const list = sounds.filter((c) => (scope ? c.server === scope : c.owner === who));
    const limit = scope ? maxServer : maxPersonal;
    requireThat(list.length < limit, 'Limite de {n} sons atteinte.'.replace('{n}', limit));
    const name = typeof op.name === 'string' ? op.name.normalize('NFKC').trim() : '';
    requireThat(
      name &&
        name.length <= 24 &&
        !/[\x00-\x1f]/.test(name) &&
        !list.some((c) => c.name.toLowerCase() === name.toLowerCase()),
      'Choisis un nom unique de 1 à 24 caractères.',
    );
    const duration = samples(op.pcm).length / rate;
    (state.sounds ||= []).push({
      id: crypto.randomUUID(),
      name,
      duration,
      pcm: op.pcm,
      ...(scope ? { server: scope } : { owner: who }),
    });
  }
  return { rate, seconds, maxPersonal, maxServer, samples, directory, lookup, apply };
})();
if (typeof module !== 'undefined') module.exports = KumoSoundModel;
