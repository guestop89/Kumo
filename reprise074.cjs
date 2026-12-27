'use strict';
// Reprise des données enregistrées par Kumo 0.7.4. Chaque étape ne s'applique qu'une fois
// et ne retire jamais une donnée sans l'avoir convertie. Voir reprise074.test.cjs.
const { Readable } = require('node:stream');
const frames = { orbit: 'nebula', eclipse: 'eclipse', miso: 'cloudcat' };

// Conversions sans fichier : profils, lien de dons, droit de mention. Rend true si l'état a changé.
function state074(state, now = Date.now()) {
  let changed = false;
  for (const p of state.people) {
    if (Object.hasOwn(p, 'thought') || Object.hasOwn(p, 'thoughtUntil')) {
      if (p.thought && p.thoughtUntil > now && !p.bubble)
        p.bubble = { text: [...p.thought].slice(0, 60).join(''), emoji: '', until: p.thoughtUntil };
      delete p.thought;
      delete p.thoughtUntil;
      changed = true;
    }
    if (Array.isArray(p.frames) && p.frames.some((f) => frames[f])) {
      p.frames = [...new Set(p.frames.map((f) => frames[f] || f))];
      changed = true;
    }
    if (frames[p.frame]) {
      p.frame = frames[p.frame];
      changed = true;
    }
  }
  if (Object.hasOwn(state, 'supportUrl')) {
    if (state.supportUrl && !state.donations?.url) state.donations = { url: state.supportUrl, text: '' };
    delete state.supportUrl;
    changed = true;
  }
  // En 0.7.4, « mention » autorisait à nommer quelqu'un. Il signifie désormais @everyone : ne pas l'étendre.
  if (!state.mention074) {
    for (const s of state.servers) {
      if (Array.isArray(s.everyone)) s.everyone = s.everyone.filter((p) => p !== 'mention');
      for (const r of s.roles || []) r.permissions = r.permissions.filter((p) => p !== 'mention');
    }
    state.mention074 = true;
    changed = true;
  }
  return changed;
}
// Niveaux et flamme : la progression 0.7.4 était dans le profil (journey).
function journeys(state, progress) {
  let changed = false;
  for (const p of state.people) {
    if (!p.journey) continue;
    progress.inherit(p.id, p.journey);
    delete p.journey;
    changed = true;
  }
  return changed;
}
// Émojis de serveur en data URL : ils deviennent des fichiers. JPEG n'est plus accepté pour un émoji.
async function emotes(state, files) {
  const made = [];
  for (const s of state.servers) {
    if (!Array.isArray(s.emotes)) continue;
    for (const e of s.emotes) {
      const match = /^data:image\/(png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(e?.url || '');
      if (!match || !/^[a-z0-9_]{2,32}$/.test(e.name || '')) continue;
      if ((s.emojis || []).some((x) => x.kind === 'emoji' && x.name.toLowerCase() === e.name)) continue;
      const bytes = Buffer.from(match[2], 'base64');
      try {
        const { id } = files.open(s.owner, { size: bytes.length, name: e.name + '.' + match[1], purpose: 'emoji' });
        await files.part(s.owner, id, 0, Readable.from([bytes]));
        const info = await files.close(s.owner, id);
        if (!['image/png', 'image/webp', 'image/gif'].includes(info.type)) {
          files.cancel?.(s.owner, id);
          continue;
        }
        made.push({ server: s.id, item: { id, name: e.name, kind: 'emoji', by: s.owner, ...(info.animated ? { animated: true } : {}) } });
      } catch {
        /* Image illisible ou espace plein : l'émoji est simplement abandonné. */
      }
    }
  }
  return made;
}
module.exports = { state074, journeys, emotes, frames };
