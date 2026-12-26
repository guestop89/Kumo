'use strict';
// Fichiers joints, GIF, stickers et émojis de serveur. Règles partagées par l'hôte et le navigateur.
const KumoMediaModel = (() => {
  const limits = {
    files: 10,
    emoji: 50,
    sticker: 30,
    emojiBytes: 512 * 1024,
    stickerBytes: 1024 * 1024,
    emojiSide: 512,
    stickerSide: 1024,
    favorites: 100,
    used: 20,
  };
  const fileId = /^[a-f0-9]{32}$/;
  const emojiName = /^(?=.*\p{L})[\p{L}\p{N}_]{2,32}$/u;
  const reactionKey = /^:([\p{L}\p{N}_]{2,32}):([a-f0-9]{32})$/u;
  const ensure = (ok, message = 'Fichier joint invalide.') => {
    if (!ok) throw Error(message);
  };
  // Seuls ces types s'affichent dans la page. Tout le reste se télécharge.
  const kinds = {
    'image/png': 'image',
    'image/jpeg': 'image',
    'image/gif': 'image',
    'image/webp': 'image',
    'image/avif': 'image',
    'video/mp4': 'video',
    'video/webm': 'video',
    'video/ogg': 'video',
    'audio/mpeg': 'audio',
    'audio/mp4': 'audio',
    'audio/ogg': 'audio',
    'audio/wav': 'audio',
    'audio/flac': 'audio',
    'audio/webm': 'audio',
    'audio/aac': 'audio',
  };
  const kindOf = (type) => (Object.hasOwn(kinds, type) ? kinds[type] : 'file');

  // Nom affiché et proposé au téléchargement : ni chemin, ni caractère de contrôle ou d'inversion.
  function fileName(value) {
    const name = String(value ?? '')
      .normalize('NFC')
      .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim()
      .replace(/^\.+/, '');
    if (name.length <= 120) return name || 'fichier';
    const ext = /\.[a-zA-Z0-9]{1,8}$/.exec(name)?.[0] || '';
    return Array.from(name.slice(0, 120 - ext.length)).join('') + ext;
  }
  const side = (n) => (Number.isInteger(n) && n > 0 && n <= 32768 ? n : 0);

  // Le type vient des premiers octets, jamais du nom ni de ce qu'annonce le client.
  function sniff(bytes) {
    const b = bytes,
      n = b.length;
    const ascii = (from, to) => String.fromCharCode(...b.subarray(from, Math.min(to, n)));
    const u16 = (i) => (b[i] << 8) | b[i + 1];
    const l16 = (i) => b[i] | (b[i + 1] << 8);
    const u32 = (i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const is = (type, w = 0, h = 0, animated = false) => ({
      type,
      kind: kindOf(type),
      w: side(w),
      h: side(h),
      animated,
    });
    if (n >= 24 && u32(0) === 0x89504e47 && u32(4) === 0x0d0a1a0a && ascii(12, 16) === 'IHDR')
      return is('image/png', u32(16), u32(20), ascii(24, Math.min(n, 4096)).includes('acTL'));
    if (n >= 10 && /^GIF8[79]a$/.test(ascii(0, 6))) return is('image/gif', l16(6), l16(8), true);
    if (n >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
      const chunk = ascii(12, 16);
      if (chunk === 'VP8X')
        return is(
          'image/webp',
          1 + (b[24] | (b[25] << 8) | (b[26] << 16)),
          1 + (b[27] | (b[28] << 8) | (b[29] << 16)),
          !!(b[20] & 2),
        );
      if (chunk === 'VP8 ') return is('image/webp', l16(26) & 0x3fff, l16(28) & 0x3fff);
      if (chunk === 'VP8L')
        return is('image/webp', 1 + (((b[22] & 63) << 8) | b[21]), 1 + (((b[24] & 15) << 10) | (b[23] << 2) | (b[22] >> 6)));
      return null;
    }
    if (n >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
      for (let i = 2; i + 9 < n; ) {
        if (b[i] !== 0xff) break;
        const mark = b[i + 1];
        if (mark === 0xff) {
          i++;
          continue;
        }
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark))
          return is('image/jpeg', u16(i + 7), u16(i + 5));
        i += 2 + u16(i + 2);
      }
      return is('image/jpeg');
    }
    if (n >= 12 && ascii(4, 8) === 'ftyp') {
      const brand = ascii(8, 12);
      if (/^avi[fs]$/.test(brand)) return is('image/avif');
      if (/^M4[AB] $/.test(brand)) return is('audio/mp4');
      if (/^(?:isom|iso\d|mp4\d|avc1|M4V |MSNV|dash|qt  )$/.test(brand)) return is('video/mp4');
      return null;
    }
    if (n >= 4 && u32(0) === 0x1a45dfa3) {
      const head = ascii(0, Math.min(n, 4096));
      if (!head.includes('webm')) return null;
      return is(head.includes('A_') && !head.includes('V_') ? 'audio/webm' : 'video/webm');
    }
    if (n >= 4 && ascii(0, 4) === 'OggS')
      return is(ascii(0, 200).includes('theora') ? 'video/ogg' : 'audio/ogg');
    if (n >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return is('audio/wav');
    if (n >= 4 && ascii(0, 4) === 'fLaC') return is('audio/flac');
    if (n >= 3 && ascii(0, 3) === 'ID3') return is('audio/mpeg');
    if (n >= 2 && b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return is('audio/aac');
    if (n >= 3 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 6) === 2 && b[2] >> 4 !== 15)
      return is('audio/mpeg');
    return null;
  }

  // Description publique d'un fichier déjà vérifié par l'hôte.
  function describe(file) {
    ensure(fileId.test(file?.id) && Number.isSafeInteger(file.size) && file.size > 0);
    if (file.sealed) return { id: file.id, size: file.size, sealed: true };
    const type = kindOf(file.type) === 'file' ? 'application/octet-stream' : file.type;
    const out = { id: file.id, name: fileName(file.name), type, size: file.size };
    if (side(file.w) && side(file.h)) Object.assign(out, { w: file.w, h: file.h });
    if (file.animated) out.animated = true;
    return out;
  }
  function attachments(list, sealed) {
    if (list === undefined || list === null) return [];
    ensure(Array.isArray(list) && list.length <= limits.files, 'Limite de 10 fichiers par message.');
    const out = list.map(describe);
    ensure(new Set(out.map((f) => f.id)).size === out.length && out.every((f) => !!f.sealed === sealed));
    return out;
  }
  // Partie lue par le destinataire d'un message chiffré : noms, types et clés de déchiffrement.
  function sealedFiles(list) {
    if (list === undefined || list === null) return [];
    ensure(Array.isArray(list) && list.length <= limits.files, 'Limite de 10 fichiers par message.');
    return list.map((f) => {
      ensure(/^[A-Za-z0-9+/]{43}=$/.test(f?.key) && /^[A-Za-z0-9+/]{11}=$/.test(f.iv));
      return { ...describe({ ...f, sealed: false }), key: f.key, iv: f.iv, sealed: true };
    });
  }
  function gif(value) {
    ensure(value && typeof value === 'object', 'GIF indisponible.');
    const { provider, url, sig } = value;
    ensure(
      ['klipy', 'giphy'].includes(provider) &&
        typeof url === 'string' &&
        url.length <= 600 &&
        /^https:\/\/[a-z0-9.]+\/[^\s"'<>\\]+$/.test(url) &&
        typeof sig === 'string' &&
        /^[\w-]{43}$/.test(sig),
      'GIF indisponible.',
    );
    return {
      provider,
      url,
      sig,
      title: String(value.title ?? '')
        .replace(/[\u0000-\u001f]/g, ' ')
        .trim()
        .slice(0, 120),
      w: side(value.w) || 200,
      h: side(value.h) || 200,
    };
  }

  const all = (s) => s?.emojis || [];
  const find = (servers, id) => {
    for (const s of servers) {
      const item = all(s).find((e) => e.id === id);
      if (item) return { server: s, item };
    }
    return null;
  };
  const mine = (state, who) => state.servers.filter((s) => s.members.includes(who));
  // Table « nom → identifiant » jointe au message : il reste lisible après un changement de nom.
  function used(value, check) {
    if (value === undefined || value === null) return null;
    ensure(typeof value === 'object' && !Array.isArray(value), 'Émoji indisponible.');
    const rows = Object.entries(value);
    ensure(rows.length <= limits.used, 'Trop d’émojis différents dans ce message.');
    const out = {};
    for (const [name, id] of rows) {
      ensure(emojiName.test(name) && fileId.test(id), 'Émoji indisponible.');
      if (check(id)) out[name] = id;
    }
    return Object.keys(out).length ? out : null;
  }
  function sticker(value) {
    ensure(fileId.test(value?.id) && emojiName.test(value.name), 'Sticker indisponible.');
    return { id: value.id, name: value.name };
  }
  const extras = (op) => !!(op.files?.length || op.gif || op.sticker);
  // Complète un message en clair déjà validé par le modèle.
  function post(state, who, op, message) {
    const files = attachments(op.files, false);
    ensure([files.length, op.gif, op.sticker].filter(Boolean).length <= 1, 'Envoie ces éléments séparément.');
    if (files.length) message.files = files;
    if (op.gif) message.gif = gif(op.gif);
    if (op.sticker) {
      const hit = find(mine(state, who), op.sticker.id);
      ensure(hit?.item.kind === 'sticker', 'Sticker indisponible.');
      message.sticker = { id: hit.item.id, name: hit.item.name };
    }
    const emojis = used(op.emojis, (id) => find(mine(state, who), id)?.item.kind === 'emoji');
    if (emojis) message.emojis = emojis;
  }
  function sealed(op, message) {
    ensure(!op.gif && !op.sticker && !op.emojis, 'Contenu non chiffré refusé.');
    const files = attachments(op.files, true);
    if (files.length) message.files = files;
  }
  function edit(state, who, op, message) {
    const emojis = used(op.emojis, (id) => find(mine(state, who), id)?.item.kind === 'emoji');
    if (emojis) message.emojis = emojis;
    else delete message.emojis;
  }
  function reaction(state, who, message, key) {
    const match = typeof key === 'string' && reactionKey.exec(key);
    if (!match) return false;
    // Une réaction déjà posée reste utilisable par les autres lecteurs du message.
    return Object.hasOwn(message.reactions, key) || find(mine(state, who), match[2])?.item.kind === 'emoji';
  }
  function named(s, item, value, kind) {
    const name = String(value ?? '')
      .normalize('NFKC')
      .trim()
      .replace(/^:|:$/g, '');
    ensure(emojiName.test(name), 'Choisis un nom de 2 à 32 lettres, chiffres ou tirets bas.');
    ensure(
      !all(s).some((e) => e !== item && e.kind === kind && e.name.toLowerCase() === name.toLowerCase()),
      'Ce nom est déjà utilisé sur ce serveur.',
    );
    return name;
  }
  function apply(state, who, op, spaces) {
    if (op.type === 'media-favorite') {
      ensure(['gif', 'sticker'].includes(op.kind) && typeof op.on === 'boolean', 'Favori invalide.');
      const favorites = ((state.mediaFavorites ||= {})[who] ||= {});
      const list = favorites[op.kind] || [];
      if (op.kind === 'gif') {
        const value = gif(op.value);
        const rest = list.filter((g) => g.url !== value.url);
        ensure(!op.on || rest.length < limits.favorites, 'Limite de 100 favoris atteinte.');
        favorites.gif = op.on ? [value, ...rest] : rest;
      } else {
        ensure(typeof op.value === 'string' && fileId.test(op.value), 'Favori invalide.');
        const rest = list.filter((id) => id !== op.value);
        if (op.on) {
          ensure(find(mine(state, who), op.value)?.item.kind === 'sticker', 'Sticker indisponible.');
          ensure(rest.length < limits.favorites, 'Limite de 100 favoris atteinte.');
        }
        favorites.sticker = op.on ? [op.value, ...rest] : rest;
      }
      return;
    }
    const s = state.servers.find((x) => x.id === op.server);
    ensure(s && s.kind !== 'group' && spaces.can(s, who, 'emoji'), 'Droit de gérer les émojis requis.');
    if (op.type === 'emoji-add') {
      ensure(['emoji', 'sticker'].includes(op.kind), 'Type inconnu.');
      const isEmoji = op.kind === 'emoji';
      ensure(
        all(s).filter((e) => e.kind === op.kind).length < limits[op.kind],
        isEmoji ? 'Limite de 50 émojis atteinte.' : 'Limite de 30 stickers atteinte.',
      );
      const { file } = op;
      ensure(fileId.test(file?.id) && !file.sealed);
      ensure(
        ['image/png', 'image/webp', 'image/gif'].includes(file.type),
        'Choisis une image PNG, WebP ou GIF.',
      );
      ensure(
        file.size <= (isEmoji ? limits.emojiBytes : limits.stickerBytes),
        isEmoji ? 'Un émoji pèse 512 Ko au maximum.' : 'Un sticker pèse 1 Mo au maximum.',
      );
      const max = isEmoji ? limits.emojiSide : limits.stickerSide;
      ensure(side(file.w) && side(file.h) && file.w <= max && file.h <= max, 'Image trop grande.');
      const name = named(s, null, op.name, op.kind);
      (s.emojis ||= []).push({
        id: file.id,
        name,
        kind: op.kind,
        by: who,
        ...(file.animated ? { animated: true } : {}),
      });
      return;
    }
    const item = all(s).find((e) => e.id === op.id);
    ensure(item, 'Cet élément a déjà été supprimé.');
    if (op.type === 'emoji-rename') item.name = named(s, item, op.name, item.kind);
    else if (op.type === 'emoji-delete') s.emojis = all(s).filter((e) => e !== item);
    else throw Error('Action inconnue.');
  }
  function directory(state, who) {
    const own = state.mediaFavorites?.[who];
    return { mediaFavorites: { gif: own?.gif || [], sticker: own?.sticker || [] } };
  }
  // Tous les fichiers encore utilisés par la base.
  function references(state) {
    const ids = new Set();
    for (const m of state.messages) for (const f of m.files || []) ids.add(f.id);
    for (const s of state.servers) for (const e of all(s)) ids.add(e.id);
    return ids;
  }
  return {
    limits,
    fileId,
    emojiName,
    reactionKey,
    kindOf,
    fileName,
    sniff,
    describe,
    sealedFiles,
    gif,
    used,
    sticker,
    extras,
    post,
    sealed,
    edit,
    reaction,
    apply,
    directory,
    references,
    find,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoMediaModel;
