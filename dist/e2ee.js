'use strict';
// Kumo MP v1. Le modèle ne voit que les enveloppes. La phrase du coffre reste sur le client.
const KumoDM = (() => {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const aes = { name: 'AES-GCM', length: 256 };
  const subtle = globalThis.isSecureContext === false ? null : globalThis.crypto?.subtle;
  const insecure = 'Les MP chiffrés nécessitent HTTPS, localhost ou l’application installée.';
  const invalid = 'Enveloppe chiffrée invalide.';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const utf8 = (value) => new TextEncoder().encode(value);
  const encode = (...fields) => utf8(JSON.stringify(fields));
  const channelOf = (a, b) => 'dm-' + [a, b].sort().join('-');
  const isDM = (channel) => typeof channel === 'string' && channel.startsWith('dm-');
  const ensure = (ok, reason = invalid) => {
    if (!ok) throw Error(reason);
  };
  function base64(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.toBase64) return bytes.toBase64();
    let raw = '';
    for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(raw);
  }
  function decode(value) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(value);
    const raw = atob(value),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  const random = (length) => base64(crypto.getRandomValues(new Uint8Array(length)));
  function binary(value, min, max = min) {
    return (
      typeof value === 'string' &&
      value.length >= min &&
      value.length <= max &&
      value.length % 4 === 0 &&
      /^[a-zA-Z0-9+/]+={0,2}$/.test(value) &&
      (!value.endsWith('=') || /(?:[AQgw]==|[AEIMQUYcgkosw048]=)$/.test(value))
    );
  }
  function validPub(value) {
    // Point P-256 non compressé. WebCrypto vérifiera le point lors de son import.
    return binary(value, 88) && value.endsWith('=') && !value.endsWith('==') && decode(value)[0] === 4;
  }
  function checkParams(value) {
    ensure(
      value?.v === 1 &&
        binary(value.salt, 24) &&
        value.salt.endsWith('==') &&
        binary(value.iv, 16) &&
        !value.iv.includes('='),
    );
  }
  function checkVault(vault) {
    checkParams(vault);
    const { v, pub, salt, iv, wrapped } = vault;
    ensure(validPub(pub) && binary(wrapped, 128, 512));
    return { v, pub, salt, iv, wrapped };
  }
  function friends(relationships, who) {
    return relationships
      .filter((r) => r.accepted && (r.from === who || r.to === who))
      .map((r) => (r.from === who ? r.to : r.from));
  }

  // Partie modèle. Ne jamais copier le répertoire complet dans un profil ou un snapshot.
  function directory(state, who) {
    const publicKeys = {};
    for (const id of friends(state.relationships, who)) {
      const pub = state.dmKeys?.[id]?.pub;
      if (pub) publicKeys[id] = pub;
    }
    const vault = state.dmKeys?.[who];
    return { vault: vault ? { ...vault } : null, publicKeys };
  }
  function publish(state, who, vault) {
    ensure(!state.dmKeys?.[who], 'Coffre déjà créé. Actualise Kumo pour le déverrouiller.');
    const verified = checkVault(vault);
    (state.dmKeys ||= {})[who] = verified;
  }
  function replace(state, who, vault, expectedPub) {
    const old = state.dmKeys?.[who];
    ensure(
      old && expectedPub === old.pub && vault?.pub === old.pub && vault?.salt !== old.salt,
      'Le coffre a changé. Actualise Kumo.',
    );
    state.dmKeys[who] = checkVault(vault);
  }
  function drop(state, who) {
    if (state.dmKeys) delete state.dmKeys[who];
  }
  function envelope(box) {
    checkParams(box);
    const { v, id, from, to, salt, iv, body } = box;
    ensure(
      typeof id === 'string' &&
        uuid.test(id) &&
        validPub(from) &&
        validPub(to) &&
        from !== to &&
        binary(body, 48, 5650000),
    );
    return { v, id, from, to, salt, iv, body };
  }
  function checkBox(state, who, channel, value, oldBox, oldId = oldBox?.id) {
    ensure(value, 'Les messages privés doivent être chiffrés.');
    const box = envelope(value);
    const peer = friends(state.relationships, who).find((id) => channelOf(who, id) === channel);
    ensure(
      peer !== undefined && state.dmKeys?.[who]?.pub === box.from && state.dmKeys?.[peer]?.pub === box.to,
      'Clés indisponibles ou modifiées. Actualise Kumo.',
    );
    if (oldId !== undefined) ensure(box.id === oldId);
    else ensure(!state.messages.some((m) => m.id === box.id), 'Ce message existe déjà.');
    if (oldBox)
      ensure(
        box.id === oldBox.id &&
          box.from === oldBox.from &&
          box.to === oldBox.to &&
          box.salt !== oldBox.salt &&
          box.iv !== oldBox.iv,
      );
    return box;
  }

  // Partie client. La clé de déverrouillage est indépendante du mot de passe de connexion.
  const gcm = (params, additionalData) => ({
    name: 'AES-GCM',
    iv: decode(params.iv),
    additionalData,
    tagLength: 128,
  });
  function vaultParams(who, vault) {
    return gcm(vault, encode('Kumo vault', vault.v, who, vault.pub, vault.salt));
  }
  async function wrappingKey(phrase, salt) {
    ensure(subtle, insecure);
    ensure(
      typeof phrase === 'string' && phrase.trim().length >= 12 && phrase.length <= 256,
      'Choisis une phrase secrète de 12 à 256 caractères.',
    );
    const input = await subtle.importKey('raw', utf8(phrase), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: decode(salt) },
      input,
      aes,
      false,
      ['wrapKey', 'unwrapKey'],
    );
  }
  async function wrap(who, pub, privateKey, phrase) {
    const vault = { v: 1, pub, salt: random(16), iv: random(12) };
    const key = await wrappingKey(phrase, vault.salt);
    vault.wrapped = base64(await subtle.wrapKey('pkcs8', privateKey, key, vaultParams(who, vault)));
    return { vault, key };
  }
  async function unwrap(who, vault, key, extractable = false) {
    try {
      return await subtle.unwrapKey(
        'pkcs8',
        decode(vault.wrapped),
        key,
        vaultParams(who, vault),
        curve,
        extractable,
        ['deriveBits'],
      );
    } catch {
      throw Error('Phrase secrète incorrecte ou coffre endommagé.');
    }
  }
  async function rewrap({ who, vault }, current, next) {
    checkVault(vault);
    const key = await unwrap(who, vault, await wrappingKey(current, vault.salt), true);
    return (await wrap(who, vault.pub, key, next)).vault;
  }
  async function fingerprint(...parts) {
    const bytes = new Uint8Array(await subtle.digest('SHA-256', encode('Kumo identity', 1, ...parts)));
    return Array.from(bytes.subarray(0, 16), (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
      .match(/.{4}/g)
      .join(' ');
  }
  async function agree(privateKey, pub) {
    const point = await subtle.importKey('raw', decode(pub), curve, false, []);
    const bits = await subtle.deriveBits({ name: 'ECDH', public: point }, privateKey, 256);
    try {
      return await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
    } finally {
      new Uint8Array(bits).fill(0);
    }
  }
  async function messageKey(session, peerKey, box, channel) {
    if (!session.secrets.has(peerKey)) session.secrets.set(peerKey, agree(session.privateKey, peerKey));
    const secret = await session.secrets.get(peerKey);
    return subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: decode(box.salt),
        info: encode('Kumo DM', box.v, channel, box.from, box.to),
      },
      secret,
      aes,
      false,
      ['encrypt', 'decrypt'],
    );
  }
  function header(box, channel, author, reply, edited) {
    return JSON.stringify([
      'Kumo message',
      box.v,
      channel,
      author,
      box.id,
      reply || null,
      !!edited,
      box.from,
      box.to,
      box.salt,
      box.iv,
    ]);
  }
  function content(text, image) {
    text = typeof text === 'string' ? text.trim().slice(0, 2000) : '';
    ensure(text || image, 'Ton message est vide.');
    if (!image) return { text, image: null };
    ensure(
      typeof image.url === 'string' &&
        image.url.length <= 4200000 &&
        /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(image.url),
      'Image invalide ou trop lourde.',
    );
    const name = typeof image.name === 'string' ? image.name.trim().slice(0, 120) : '';
    return { text, image: { url: image.url, name } };
  }
  function hidden(message, text = 'Message verrouillé') {
    return { ...message, encrypted: true, locked: true, text: '🔒 ' + text, image: null };
  }
  async function read(session, m, peer, cache) {
    if (!isDM(m.channel)) return m;
    if (!m.box) return { ...m, legacy: true, encrypted: false, locked: false };
    if (!session) return hidden(m);
    try {
      const box = envelope(m.box);
      ensure(box.id === m.id && peer !== undefined && (m.author === session.who || m.author === peer));
      const outgoing = m.author === session.who;
      if ((outgoing ? box.from : box.to) !== session.pub) return hidden(m, 'Ancienne clé nécessaire');
      const aad = header(box, m.channel, m.author, m.reply, m.edited);
      let hit = session.cache.get(m.id);
      if (!hit || hit.aad !== aad || hit.body !== box.body) {
        const key = await messageKey(session, outgoing ? box.to : box.from, box, m.channel);
        const clear = await subtle.decrypt(gcm(box, utf8(aad)), key, decode(box.body));
        const payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(clear));
        hit = { aad, body: box.body, payload: content(payload.text, payload.image) };
      }
      cache.set(m.id, hit);
      const { text, image } = hit.payload;
      return { ...m, encrypted: true, locked: false, text, image: image && { ...image } };
    } catch {
      return hidden(m, 'Impossible de vérifier ce message');
    }
  }

  function create() {
    let session,
      view,
      generation = 0,
      queue = Promise.resolve();
    let channels = new Map(),
      personal = '';
    const pins = new Map();
    const confirmed = new Set();
    function confirmPlain(channel, requestId) {
      const peer = channels.get(channel);
      ensure(
        requestId &&
          peer &&
          (peer.plainId === requestId || (peer.requestId === requestId && peer.requestedBy === view.who)),
        'La conversation a changé. Vérifie le mode choisi.',
      );
      confirmed.add(requestId);
    }
    function pinned(key) {
      if (pins.has(key)) return pins.get(key);
      try {
        return globalThis.localStorage?.getItem(key);
      } catch {}
    }
    function pin(key, pub) {
      try {
        if (globalThis.localStorage) {
          globalThis.localStorage.setItem(key, pub);
          pins.delete(key);
          return;
        }
      } catch {}
      pins.set(key, pub);
    }
    function lock() {
      confirmed.clear();
      generation++;
      if (view) view.messages = view.messages.map((m) => (m.box ? hidden(m) : m));
      session = null;
    }
    async function unlock(data, phrase) {
      ensure(subtle, insecure);
      ensure(Number.isSafeInteger(data.who) && data.who >= 0);
      const { who } = data,
        stamp = generation;
      let vault = data.vault,
        key;
      if (vault) {
        checkVault(vault);
        key = await wrappingKey(phrase, vault.salt);
      } else {
        const pair = await subtle.generateKey(curve, true, ['deriveBits']);
        const pub = base64(await subtle.exportKey('raw', pair.publicKey));
        ({ vault, key } = await wrap(who, pub, pair.privateKey, phrase));
      }
      const privateKey = await unwrap(who, vault, key);
      ensure(stamp === generation, 'Session fermée.');
      lock();
      session = {
        who,
        pub: vault.pub,
        wrapped: vault.wrapped,
        pending: !data.vault,
        privateKey,
        secrets: new Map(),
        cache: new Map(),
      };
      return data.vault ? null : vault;
    }
    function status(channel, keysOnly = false) {
      const entry = channels.get(channel);
      const setup = !view?.vault,
        locked = !session || session.who !== view?.who || session.pub !== view?.vault?.pub;
      const knownKey = entry?.pinKey && pinned(entry.pinKey);
      const changed = !!(knownKey && knownKey !== entry.pub);
      const waiting = !!channel && !!entry && !entry.pub;
      let reason = '';
      if (!subtle) reason = insecure;
      else if (setup) reason = 'Active le chiffrement des messages privés.';
      else if (locked) reason = 'Déverrouille tes messages privés.';
      else if (waiting) reason = 'Ton ami doit aussi activer les messages privés.';
      else if (channel && !entry?.fingerprint) reason = 'Clé de contact indisponible.';
      else if (changed) reason = 'La clé de ton ami a changé. Vérifiez la nouvelle empreinte ensemble.';
      const plain = !!entry?.plainId && entry.privacy === 'plain';
      const ask = entry?.privacy === 'ask';
      if (!keysOnly) {
        if (ask) reason = 'Chiffrement de bout en bout ?';
        if (plain)
          reason = confirmed.has(entry.plainId) ? '' : 'Confirme le mode sans chiffrement sur cet appareil.';
      }
      return {
        plain,
        ask,
        requestId: entry?.requestId,
        requestedBy: entry?.requestedBy,
        plainId: entry?.plainId,
        ready: !reason,
        reason,
        changed,
        setup,
        locked,
        insecure: !subtle,
        waiting,
        fingerprint: channel ? entry?.fingerprint || '' : personal,
      };
    }
    function trust(channel, expected) {
      const entry = channels.get(channel);
      ensure(
        session && entry?.pinKey && expected && entry.fingerprint === expected,
        'Vérifie à nouveau l’empreinte de cette conversation.',
      );
      pin(entry.pinKey, entry.pub);
      return status(channel);
    }
    async function update(data) {
      // Les réponses de deux clients peuvent se croiser. Ne jamais rétablir un ancien répertoire.
      if (view?.who === data.who && view.revision > data.revision) return view;
      // Une notification de présence peut arriver entre la création et la publication du coffre.
      const publishing = session?.pending && session.who === data.who && !data.vault;
      if (session && !publishing) {
        if (
          session.who !== data.who ||
          session.pub !== data.vault?.pub ||
          session.wrapped !== data.vault?.wrapped
        )
          lock();
        else session.pending = false;
      }
      const stamp = generation,
        active = publishing ? null : session;
      const peers = new Map(),
        cache = new Map();
      for (const r of data.relationships) {
        if (!r.accepted || (r.from !== data.who && r.to !== data.who)) continue;
        const id = r.from === data.who ? r.to : r.from;
        const { privacy, requestId, requestedBy, plainId } = r;
        peers.set(channelOf(data.who, id), {
          id,
          pub: data.publicKeys?.[id],
          privacy,
          requestId,
          requestedBy,
          plainId,
        });
      }
      const messages = [];
      for (const m of data.messages) {
        messages.push(await read(active, m, peers.get(m.channel)?.id, cache));
      }
      const own = data.vault?.pub;
      const ownId = subtle && own ? await fingerprint(data.who, own) : '';
      if (ownId) {
        for (const [channel, peer] of peers) {
          if (!peer.pub || !validPub(peer.pub) || peer.pub === own) continue;
          try {
            await subtle.importKey('raw', decode(peer.pub), curve, false, []);
            const keys = [
              [data.who, own],
              [peer.id, peer.pub],
            ].sort((a, b) => a[0] - b[0]);
            peer.fingerprint = await fingerprint(channel, ...keys);
            peer.pinKey = 'kumo.dm.v1.' + ownId + '.' + peer.id;
          } catch {
            /* Une clé invalide bloque seulement la conversation correspondante. */
          }
        }
      }
      ensure(stamp === generation, 'Le verrouillage des messages privés a changé.');
      if (active) {
        // En cas de premier accès depuis cet appareil, utiliser la dernière clé à laquelle
        // on a déjà envoyé un message authentifié, même si le contact en annonce une nouvelle.
        const history = new Map();
        for (const m of messages)
          if (m.box && m.encrypted && !m.locked && m.author === data.who) history.set(m.channel, m.box.to);
        for (const [channel, peer] of peers)
          if (peer.pinKey && !pinned(peer.pinKey)) pin(peer.pinKey, history.get(channel) || peer.pub);
        active.cache = cache;
      }
      data.messages = messages;
      channels = peers;
      personal = ownId;
      view = data;
      return data;
    }
    function open(data) {
      const task = queue.then(() => update(data));
      queue = task.catch(() => {});
      return task;
    }
    async function seal(op) {
      if (op?.type !== 'post' && op?.type !== 'edit') return op;
      const editing = op.type === 'edit';
      const m = editing ? view?.messages.find((m) => m.id === op.id) : null;
      ensure(!editing || m, 'Message indisponible.');
      const channel = editing ? m.channel : op.channel;
      if (!isDM(channel)) return op;
      const info = status(channel, !!m?.box);
      ensure(info.ready, info.reason);
      if (info.plain && !m?.box) {
        ensure(op.plainId && op.plainId === info.plainId, 'Confirme à nouveau le mode sans chiffrement.');
        ensure(!op.poll && !op.box);
        return op;
      }
      ensure(!op.plainId, 'Le mode a changé. Vérifie le chiffrement.');
      const active = session,
        peer = channels.get(channel);
      if (editing) {
        ensure(!m.locked && m.author === active.who, 'Modification impossible.');
        ensure(!m.box || m.box.to === peer.pub, 'La clé de ton ami a changé. Écris un nouveau message.');
      }
      ensure(!op.poll, 'Sondage indisponible en message privé.');
      const payload = content(op.text, editing ? m.image : op.image);
      const reply = (editing ? m.reply : op.reply) || null;
      const box = {
        v: 1,
        id: editing ? m.id : crypto.randomUUID(),
        from: active.pub,
        to: peer.pub,
        salt: random(16),
        iv: random(12),
      };
      const key = await messageKey(active, peer.pub, box, channel);
      const aad = header(box, channel, active.who, reply, editing);
      box.body = base64(await subtle.encrypt(gcm(box, utf8(aad)), key, utf8(JSON.stringify(payload))));
      ensure(
        session === active && channels.get(channel)?.pub === peer.pub && status(channel).ready,
        'La conversation a changé. Réessaie.',
      );
      return editing ? { type: 'edit', id: m.id, box } : { type: 'post', channel, reply, box };
    }
    return { open, unlock, lock, seal, status, trust, rewrap, confirmPlain };
  }
  return { directory, publish, replace, drop, checkBox, create };
})();
if (typeof module !== 'undefined') module.exports = KumoDM;
