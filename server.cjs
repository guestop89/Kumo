'use strict';
const http = require('node:http');
const https = require('node:https');
const { isIPv4 } = require('node:net');
const { randomUUID, X509Certificate } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createService } = require('./service.cjs');
const root = path.join(__dirname, 'dist');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
};

function shareServer(host) {
  // Seul le certificat local est fabriqué par Forge. Node assure le transport
  // HTTPS et la vérification des certificats sur Windows comme sur Linux.
  try {
    if (!isIPv4(host)) throw Error();
    const pki = require('./vendor/node-forge/lib/pki');
    const sha256 = require('./vendor/node-forge/lib/sha256');
    const keys = pki.rsa.generateKeyPair(2048);
    const cert = pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01' + randomUUID().replaceAll('-', '');
    cert.validity.notAfter = new Date(cert.validity.notBefore.getTime() + 24 * 3600000);
    cert.setSubject([{ name: 'commonName', value: 'Kumo LAN' }]);
    cert.setIssuer(cert.subject.attributes);
    cert.setExtensions([
      { name: 'basicConstraints', critical: true, cA: false },
      { name: 'keyUsage', critical: true, digitalSignature: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 7, ip: host }] },
    ]);
    cert.sign(keys.privateKey, sha256.create());
    const certificate = new X509Certificate(pki.certificateToPem(cert));
    if (!certificate.checkIP(host) || certificate.ca || !certificate.verify(certificate.publicKey))
      throw Error();
    const server = https.createServer({
      key: pki.privateKeyToPem(keys.privateKey),
      cert: certificate.toString(),
      minVersion: 'TLSv1.2',
    });
    server.fingerprint = certificate.fingerprint256;
    return server;
  } catch {
    throw Error('Impossible de créer le certificat HTTPS local. Vérifie les fichiers de Kumo.', {
      cause: 'tls',
    });
  }
}

// site : adresse publique (URL) d'un serveur placé derrière un proxy HTTPS.
// updates : paquet signé à proposer à l'application de bureau, s'il existe.
function makeServer(service, host, invite = '', site = null, { updates = '' } = {}) {
  if (!site && !invite && host !== '127.0.0.1') throw Error('HTTP est limité à cet ordinateur.');
  // Un lien de partage local est temporaire : on n'y reste pas connecté.
  const persistent = !invite;
  const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  const server = invite ? shareServer(host) : http.createServer();
  // Garder la connexion ouverte évite une négociation TLS à chaque message.
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 70000;
  const protocol = site ? site.protocol + '//' : invite ? 'https://' : 'http://';
  const streams = new Map(),
    rates = new Map();
  // Le proxy ajoute l'adresse réelle en dernier. Ce qui précède vient du client.
  const addressOf = (req) =>
    (site && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
  function flooding(id, kind, max) {
    const now = Date.now(),
      key = kind + id;
    let rate = rates.get(key);
    if (!rate || rate.until <= now) rates.set(key, (rate = { until: now + 10000, count: 0 }));
    return ++rate.count > max;
  }
  const recent = new Map(),
    clients = new Set(),
    issued = new Set();
  server.on('request', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    const json = (obj, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    try {
      if (site && req.url === '/health') return res.end('ok');
      const expected = site ? site.host : host + ':' + server.address().port;
      if (
        req.headers.host !== expected &&
        !(!site && host === '127.0.0.1' && req.headers.host === 'localhost:' + server.address().port)
      )
        return json({}, 403);
      const url = new URL(req.url, protocol + expected);
      const base = invite ? '/' + invite + '/' : '/';
      if (!url.pathname.startsWith(base)) return json({}, 404);
      const route = url.pathname.slice(base.length);
      if (req.method === 'GET' && /^(?:fichiers|gifs)\//.test(route))
        return await service.files.send(res, await service.readFile(route, url.searchParams, req.headers.range));
      if (['GET', 'HEAD'].includes(req.method) && updates && route === 'mises-a-jour/latest.json') {
        // Public et relayé tel quel : l'application en vérifie la signature.
        if (flooding(addressOf(req), 'u', 20)) return json({}, 429);
        if (!fs.existsSync(updates)) return json({}, 404);
        const file = fs.openSync(updates, 'r');
        const start = Buffer.alloc(120);
        fs.readSync(file, start, 0, start.length, 0);
        const announced = /^\{"payload":"\{\\"version\\":\\"(\d+\.\d+\.\d+)\\"/.exec(start.toString('latin1'))?.[1];
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Content-Length': fs.fstatSync(file).size,
          ...(announced ? { 'X-Kumo-Release': announced } : {}),
        });
        if (req.method === 'HEAD') {
          fs.closeSync(file);
          return res.end();
        }
        const stream = fs.createReadStream(updates, { fd: file, start: 0 });
        res.on('close', () => stream.destroy());
        stream.pipe(res);
        return;
      }
      if (req.method === 'GET') {
        const asset = route || 'index.html';
        if (!/^(?:lang\/|assets\/(?:[a-zA-Z0-9_-]+\/)*)?[a-zA-Z0-9._-]+$/.test(asset) || !mime[path.extname(asset)])
          return json({}, 404);
        const dest = path.join(root, asset);
        if (!fs.existsSync(dest)) return json({}, 404);
        res.setHeader('Content-Type', mime[path.extname(asset)]);
        if (site) {
          // Revalider à chaque ouverture, sans retélécharger ce qui n'a pas changé.
          const { size, mtimeMs } = fs.statSync(dest);
          const tag = 'W/"' + version.version + '-' + size + '-' + Math.floor(mtimeMs) + '"';
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('ETag', tag);
          if (req.headers['if-none-match'] === tag) {
            res.statusCode = 304;
            return res.end();
          }
        }
        if (asset === 'index.html')
          res.end(
            fs
              .readFileSync(dest, 'utf8')
              .replace(
                '<html ',
                '<html data-shared ' + (site ? 'data-public ' : '') + (persistent ? 'data-remember ' : ''),
              ),
          );
        else fs.createReadStream(dest).pipe(res);
        return;
      }
      if (
        req.method !== 'POST' ||
        // L'application de bureau n'envoie pas d'origine. L'accès repose sur un jeton, pas sur un cookie.
        (req.headers.origin !== protocol + req.headers.host && !(site && !req.headers.origin)) ||
        req.headers['content-type'] !== (route === 'api/file-part' ? 'application/octet-stream' : 'application/json')
      )
        return json({}, 403);
      const action = route.replace(/^api\//, '');
      if (req.headers['x-kumo-version'] !== version.version)
        return json({ error: 'Actualise Kumo pour continuer.', upgrade: version }, 426);
      const auth = ['register', 'login', 'resume'].includes(action);
      const anonymous = [
        'registration-code',
        'reset-request',
        'reset-confirm',
        'reset-key',
        'mail-status',
        'prelogin',
        'recovery-open',
      ].includes(action);
      const id = auth || anonymous ? randomUUID() : req.headers.authorization?.replace(/^Bearer /, '');
      if (!id || (!auth && !anonymous && (!issued.has(id) || !service.has(id))))
        return json({ error: 'Connexion requise.' }, 401);
      // Lecture d'un sel ou jeton de 256 bits : une limite large suffit et n'entame pas celle des mots de passe.
      const light = action === 'prelogin' || action === 'resume';
      if (light && flooding(addressOf(req), 'p', 60))
        return json({ error: 'Trop de tentatives. Réessaie dans une minute.' }, 429);
      if (
        (auth && !light) ||
        (anonymous && action !== 'mail-status' && !light) ||
        [
          'email-code',
          'email-change',
          'recovery-key',
          'password-change',
          'vault-change',
          'auth-upgrade',
        ].includes(action)
      ) {
        const address = addressOf(req),
          now = Date.now();
        const stamps = (recent.get(address) || []).filter((t) => t > now - 60000);
        if (stamps.length >= 18) return json({ error: 'Trop de tentatives. Réessaie dans une minute.' }, 429);
        recent.set(address, [...stamps, now]);
      }
      if (site && !auth && !anonymous && flooding(id, 'r', 900))
        return json({ error: 'Trop de demandes. Réessaie dans quelques secondes.' }, 429);
      if (action === 'file-part') {
        const offset = Number(req.headers['x-kumo-offset']);
        try {
          return json({ data: await service.filePart(id, req.headers['x-kumo-file'], offset, req) });
        } catch (error) {
          // Ne pas laisser la suite d'un envoi refusé occuper la connexion.
          res.setHeader('Connection', 'close');
          throw error;
        }
      }
      if (action === 'events') {
        streams.get(id)?.destroy();
        streams.set(id, res);
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no' });
        const send = (event) => {
          res.write(JSON.stringify(event) + '\n');
          // Un client figé ne doit pas remplir la mémoire. Il se resynchronise au retour.
          if (res.writableLength > 8000000) res.destroy();
        };
        const cancel = service.subscribe(id, send);
        clients.add(res);
        res.on('close', () => {
          clients.delete(res);
          if (streams.get(id) === res) streams.delete(id);
          cancel();
        });
        return;
      }
      const limit = action === 'state' ? 6000000 : 64000;
      if (Number(req.headers['content-length']) > limit) return json({ error: 'Fichier trop lourd.' }, 413);
      let buffer = '',
        size = 0;
      req.setEncoding('utf8');
      for await (const part of req) {
        size += Buffer.byteLength(part);
        if (size > limit) return json({ error: 'Fichier trop lourd.' }, 413);
        buffer += part;
      }
      const input = JSON.parse(buffer || '{}');
      // Un mot de passe ou une clé de secours en clair n'a rien à faire ici. Une page périmée est refusée.
      if (action !== 'state' && action !== 'signal' && ['password', 'current', 'key'].some((k) => input && Object.hasOwn(input, k)))
        return json({ error: 'Actualise Kumo pour continuer.' }, 400);
      if (action === 'resume' && !persistent) return json({ error: 'Session terminée.' }, 401);
      if (!persistent && input) delete input.remember;
      if (site && action === 'state' && input?.op && flooding(id, 'w', 150))
        return json({ error: 'Tu vas trop vite. Réessaie dans quelques secondes.' }, 429);
      const result = await service.request(id, action, input);
      if (auth) {
        if (!server.listening) return service.logout(id);
        issued.add(id);
        result.token = id;
      }
      if (action === 'logout') issued.delete(id);
      json(result);
    } catch (error) {
      if (res.headersSent || res.destroyed) return res.destroy();
      json(
        { error: error.code ? 'Opération indisponible.' : error.message },
        error.cause === 'expired' ? 401 : 400,
      );
    }
  });
  const heartbeat = setInterval(() => {
    service.expire();
    for (const id of issued) if (!service.has(id)) issued.delete(id);
    for (const res of clients) res.write('\n');
    const now = Date.now();
    for (const [key, rate] of rates) if (rate.until <= now) rates.delete(key);
    for (const [key, stamps] of recent) if (stamps.at(-1) <= now - 60000) recent.delete(key);
  }, 20000);
  heartbeat.unref();
  server.on('close', () => {
    clearInterval(heartbeat);
    for (const id of issued) service.logout(id);
    issued.clear();
  });
  return server;
}
module.exports = { makeServer };
if (require.main === module) {
  const host = '127.0.0.1',
    port = Number(process.env.PORT || 4177);
  const service = createService(process.env.KUMO_DB || path.join(__dirname, 'kumo-accounts.json'));
  makeServer(service, host).listen(port, host, () => console.log('Kumo sur http://' + host + ':' + port));
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      service.close();
      process.exit(0);
    });
}
