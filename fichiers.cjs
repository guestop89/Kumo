'use strict';
// Fichiers joints, gardés sur disque à côté de la base. Chaque fichier porte un nom
// aléatoire et une fiche JSON. La base ne contient que sa description publique.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, createHmac, timingSafeEqual } = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');
const model = require('./dist/medias-model.js');
const { createGifs } = require('./gifs.cjs');
const MO = 1024 * 1024,
  PART = 2 * MO,
  HOUR = 3600000,
  LINK = HOUR,
  FREE = 200 * MO,
  OPEN = 12;

function megabytes(value, initial, max = 1048576) {
  if (value === undefined || value === '') return initial * MO;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max) throw Error('Taille de fichier invalide dans la configuration.');
  return n * MO;
}
const size = (n) => (n >= 1024 * MO ? Math.round((n / 1024 / MO) * 10) / 10 + ' Go' : Math.round(n / MO) + ' Mo');

function createFiles(base, { env = process.env, fetch, clock = Date.now } = {}) {
  const dir = path.join(path.dirname(base), 'fichiers');
  const limits = {
    file: megabytes(env.KUMO_FICHIER_MO, 50, 2048),
    account: megabytes(env.KUMO_QUOTA_COMPTE_MO, 1024),
    total: megabytes(env.KUMO_QUOTA_TOTAL_MO, 10240),
  };
  const records = new Map();
  const at = (id) => path.join(dir, id);
  let secretKey;
  function ready() {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  // Conservée pour que les GIF favoris restent valables après un redémarrage.
  function secret() {
    if (secretKey) return secretKey;
    const file = at('cle');
    try {
      const saved = fs.readFileSync(file);
      if (saved.length === 32) return (secretKey = saved);
    } catch {}
    ready();
    const next = randomBytes(32);
    fs.writeFileSync(file, next, { mode: 0o600 });
    return (secretKey = next);
  }
  const gifs = createGifs({ env, secret, fetch, clock });

  function save(record) {
    const { busy, ...rest } = record;
    fs.writeFileSync(at(record.id) + '.json.tmp', JSON.stringify(rest), { mode: 0o600 });
    fs.renameSync(at(record.id) + '.json.tmp', at(record.id) + '.json');
  }
  function remove(record) {
    records.delete(record.id);
    // Sous Windows, un fichier en cours de lecture sera repris au prochain démarrage.
    for (const end of ['', '.part', '.json'])
      try {
        fs.rmSync(at(record.id) + end, { force: true });
      } catch {}
  }
  function load(state) {
    if (!fs.existsSync(dir)) return;
    const refs = model.references(state);
    for (const name of fs.readdirSync(dir)) {
      if (!/^[a-f0-9]{32}\.json$/.test(name)) continue;
      try {
        const record = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
        if (record.id !== name.slice(0, 32) || !record.done || fs.statSync(at(record.id)).size !== record.size)
          throw Error();
        record.used = refs.has(record.id);
        records.set(record.id, record);
      } catch {
        remove({ id: name.slice(0, 32) });
      }
    }
    // Restes d'un transfert interrompu ou d'une fiche perdue.
    for (const name of fs.readdirSync(dir)) {
      const id = /^([a-f0-9]{32})(?:\.part|\.json\.tmp)?$/.exec(name)?.[1];
      if (id && !records.has(id)) fs.rmSync(path.join(dir, name), { force: true });
    }
    if (state.people.length) expire(clock(), 24 * HOUR);
  }
  // Un fichier jamais envoyé, ou dont le transfert s'est arrêté, ne garde pas sa place.
  function expire(now = clock(), unused = 6 * HOUR) {
    for (const r of [...records.values()])
      if (!r.used && !r.busy && now - r.touched > (r.done ? unused : 15 * 60000)) remove(r);
  }
  function usage(who) {
    let account = 0,
      total = 0,
      open = 0;
    for (const r of records.values()) {
      total += r.size;
      if (r.owner !== who) continue;
      account += r.size;
      if (!r.done) open++;
    }
    return { account, total, open };
  }
  function open(who, input, max = limits.file) {
    expire();
    const bytes = input.size;
    if (!Number.isSafeInteger(bytes) || bytes <= 0) throw Error('Ce fichier est vide ou illisible.');
    // Le chiffrement ajoute 16 octets par partie.
    const margin = input.sealed ? 16 * Math.ceil(max / (PART - 16) + 1) : 0;
    if (bytes > max + margin) throw Error('Fichier trop lourd. Limite : ' + size(max) + '.');
    const now = usage(who);
    if (now.open >= OPEN) throw Error('Trop de transferts en cours. Attends la fin des précédents.');
    if (now.account + bytes > limits.account)
      throw Error('Ton espace de fichiers est plein (' + size(limits.account) + '). Supprime d’anciens envois.');
    if (now.total + bytes > limits.total) throw Error('L’espace de fichiers de ce serveur est plein.');
    ready();
    try {
      const disk = fs.statfsSync(dir);
      if (disk.bavail * disk.bsize - bytes < FREE) throw Error('plein');
    } catch (error) {
      if (error.message === 'plein') throw Error('L’espace de fichiers de ce serveur est plein.');
    }
    const record = {
      id: randomBytes(16).toString('hex'),
      owner: who,
      size: bytes,
      received: 0,
      touched: clock(),
      done: false,
      used: false,
      purpose: input.purpose,
      ...(input.sealed ? { sealed: true } : { name: model.fileName(input.name) }),
    };
    records.set(record.id, record);
    return { id: record.id, part: PART };
  }
  const own = (who, id) => {
    const r = typeof id === 'string' ? records.get(id) : null;
    if (!r || r.owner !== who) throw Error('Fichier introuvable.');
    return r;
  };
  // Chaque partie est écrite au fil de sa réception, à la suite de la précédente.
  async function part(who, id, offset, source) {
    const r = own(who, id);
    if (r.done || r.busy) throw Error('Transfert déjà terminé ou en cours.');
    // Une partie renvoyée après une coupure repart du même endroit.
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > r.received || offset % PART)
      throw Error('Transfert désynchronisé. Réessaie.');
    r.busy = true;
    let count = 0;
    const room = Math.min(PART, r.size - offset);
    try {
      await pipeline(
        source,
        async function* (chunks) {
          for await (const chunk of chunks) {
            count += chunk.length;
            if (count > room) throw Error('Fichier trop lourd.');
            yield chunk;
          }
        },
        fs.createWriteStream(at(id) + '.part', offset ? { flags: 'r+', start: offset } : { mode: 0o600 }),
      );
      if (count !== room) throw Error('Transfert incomplet. Réessaie.');
      r.received = offset + count;
      r.touched = clock();
      return { received: r.received };
    } finally {
      r.busy = false;
      if (!records.has(id)) remove(r);
    }
  }
  async function close(who, id, input = {}) {
    const r = own(who, id);
    if (!r.done) {
      if (r.busy || r.received !== r.size) throw Error('Transfert incomplet. Réessaie.');
      const temp = at(id) + '.part';
      if (fs.statSync(temp).size !== r.size) throw Error('Transfert incomplet. Réessaie.');
      if (!r.sealed) {
        const file = await fs.promises.open(temp);
        const head = Buffer.alloc(Math.min(r.size, 256 * 1024));
        try {
          await file.read(head, 0, head.length, 0);
        } finally {
          await file.close();
        }
        const seen = model.sniff(head);
        r.type = seen?.type || 'application/octet-stream';
        const side = (n) => (Number.isInteger(n) && n > 0 && n <= 32768 ? n : 0);
        const w = seen?.w || (seen && side(input.w)),
          h = seen?.h || (seen && side(input.h));
        if (w && h) Object.assign(r, { w, h });
        if (seen?.animated) r.animated = true;
      }
      fs.renameSync(temp, at(id));
      delete r.received;
      r.done = true;
      r.touched = clock();
      save(r);
    }
    return model.describe(r);
  }
  function cancel(who, id) {
    const r = own(who, id);
    if (r.used) throw Error('Ce fichier est déjà envoyé.');
    if (r.busy) records.delete(id);
    else remove(r);
  }
  // Remplace les identifiants reçus par les fiches vérifiées de l'hôte.
  function claim(who, list, purpose, sealed = false) {
    if (!Array.isArray(list) || list.length > model.limits.files) throw Error('Limite de 10 fichiers par message.');
    return list.map((f) => {
      const r = own(who, f?.id);
      if (!r.done || r.used || r.purpose !== purpose || !!r.sealed !== sealed)
        throw Error('Ce fichier n’est plus disponible. Joins-le à nouveau.');
      return model.describe(r);
    });
  }
  function keep(ids) {
    for (const id of ids) if (records.has(id)) records.get(id).used = true;
  }
  // Suppression d'un message, d'un salon ou d'un serveur : ses fichiers partent avec lui.
  const emojis = (state) => state.servers.reduce((n, s) => n + (s.emojis?.length || 0), 0);
  function settle(before, next) {
    if (!records.size) return;
    if (before && next.messages.length >= before.messages.length && emojis(next) >= emojis(before)) return;
    const refs = model.references(next);
    for (const r of [...records.values()]) if (r.used && !refs.has(r.id)) remove(r);
  }

  // Adresses signées et courtes. Elles nomment la session : se déconnecter les annule.
  const digest = (route, client, until) =>
    createHmac('sha256', secret())
      .update(['lien', route, client, until].join('\n'))
      .digest('base64url');
  function link(route, client) {
    const until = clock() + LINK;
    return {
      url: route + '?c=' + client + '&e=' + until + '&s=' + digest(route, client, until),
      until,
    };
  }
  function verify(route, query) {
    const client = query.get('c') || '',
      until = Number(query.get('e'));
    const given = Buffer.from(query.get('s') || ''),
      wanted = Buffer.from(digest(route, client, until));
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted) || !(until > clock())) return null;
    return client;
  }
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'private, max-age=600',
  };
  function disposition(kind, name) {
    const ascii = name.replace(/[^\x20-\x7e]|["\\%]/g, '_');
    const full = encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    return kind + '; filename="' + ascii + '"; filename*=UTF-8\'\'' + full;
  }
  const missing = { status: 404, headers: { ...headers, 'Cache-Control': 'no-store' }, body: null };
  // allowed(client, id) et session(client) revérifient les droits à chaque lecture.
  async function answer(route, query, range, { allowed, session }) {
    const client = verify(route, query);
    if (!client || !session(client)) return { ...missing, status: 403 };
    if (route.startsWith('gifs/')) {
      const url = Buffer.from(route.slice(5), 'base64url').toString('utf8');
      try {
        const { data, type } = await gifs.media(url);
        const name = 'kumo.' + type.split('/')[1];
        return {
          status: 200,
          headers: {
            ...headers,
            'Content-Type': type,
            'Content-Length': data.length,
            'Content-Disposition': disposition(query.has('t') ? 'attachment' : 'inline', name),
          },
          body: data,
        };
      } catch {
        return { ...missing, status: 502 };
      }
    }
    const id = route.slice('fichiers/'.length);
    const r = model.fileId.test(id) && records.get(id);
    if (!r?.done || !allowed(client, id)) return missing;
    const shown = !r.sealed && model.kindOf(r.type) !== 'file';
    const out = {
      ...headers,
      'Content-Type': shown ? r.type : 'application/octet-stream',
      'Content-Disposition': disposition(shown && !query.has('t') ? 'inline' : 'attachment', r.name || 'fichier'),
      'Accept-Ranges': 'bytes',
    };
    let start = 0,
      end = r.size - 1,
      status = 200;
    const asked = typeof range === 'string' && /^bytes=(\d{0,15})-(\d{0,15})$/.exec(range.trim());
    if (asked && (asked[1] || asked[2])) {
      if (asked[1]) {
        start = Number(asked[1]);
        if (asked[2]) end = Math.min(end, Number(asked[2]));
      } else start = Math.max(0, r.size - Number(asked[2]));
      if (start > end || start >= r.size)
        return { status: 416, headers: { ...out, 'Content-Range': 'bytes */' + r.size }, body: null };
      status = 206;
      out['Content-Range'] = 'bytes ' + start + '-' + end + '/' + r.size;
    }
    out['Content-Length'] = end - start + 1;
    return { status, headers: out, body: { path: at(id), start, end } };
  }
  function stream(body) {
    return body.path ? fs.createReadStream(body.path, { start: body.start, end: body.end }) : Readable.from([body]);
  }
  async function send(res, result) {
    for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
    res.statusCode = result.status;
    if (!result.body) return res.end();
    // Le lecteur vidéo coupe souvent la réponse avant la fin : ce n'est pas une erreur.
    await pipeline(stream(result.body), res).catch(() => res.destroy());
  }
  // Même contenu sous forme de Response, pour le protocole interne du bureau.
  function response(result) {
    return new Response(result.body && Readable.toWeb(stream(result.body)), {
      status: result.status,
      headers: result.headers,
    });
  }
  return {
    dir,
    limits,
    gifs,
    records,
    load,
    expire,
    usage,
    open,
    part,
    close,
    cancel,
    claim,
    keep,
    settle,
    link,
    answer,
    send,
    response,
  };
}

// Copie de sauvegarde par liens physiques : un fichier inchangé ne prend pas de place en plus.
function backupFiles(source, target, day, days) {
  if (!fs.existsSync(source)) return;
  const pool = path.join(target, 'fichiers');
  fs.mkdirSync(pool, { recursive: true, mode: 0o700 });
  const names = fs.readdirSync(source).filter((n) => /^(?:[a-f0-9]{32}(?:\.json)?|cle)$/.test(n));
  for (const name of names) {
    const to = path.join(pool, name);
    if (name !== 'cle' && fs.existsSync(to)) continue;
    fs.rmSync(to, { force: true });
    try {
      fs.linkSync(path.join(source, name), to);
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      fs.copyFileSync(path.join(source, name), to);
    }
  }
  const list = (d) => path.join(target, 'kumo-' + d + '.fichiers');
  fs.writeFileSync(list(day), names.join('\n'), { mode: 0o600 });
  const kept = new Set();
  for (const name of fs.readdirSync(target)) {
    const d = /^kumo-(\d{4}-\d\d-\d\d)\.fichiers$/.exec(name)?.[1];
    if (!d) continue;
    if (!days.includes(d)) fs.rmSync(path.join(target, name));
    else for (const id of fs.readFileSync(list(d), 'utf8').split('\n')) kept.add(id);
  }
  for (const name of fs.readdirSync(pool)) if (!kept.has(name)) fs.rmSync(path.join(pool, name));
}
module.exports = { createFiles, backupFiles, PART };
