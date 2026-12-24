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

function makeServer(service, host, invite = '') {
  if (!invite && host !== '127.0.0.1') throw Error('HTTP est limité à cet ordinateur.');
  const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  const server = invite ? shareServer(host) : http.createServer();
  const protocol = invite ? 'https://' : 'http://';
  const recent = new Map(),
    clients = new Set(),
    issued = new Set();
  server.on('request', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    const json = (obj, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    try {
      const expected = host + ':' + server.address().port;
      if (
        req.headers.host !== expected &&
        !(host === '127.0.0.1' && req.headers.host === 'localhost:' + server.address().port)
      )
        return json({}, 403);
      const url = new URL(req.url, protocol + expected);
      const base = invite ? '/' + invite + '/' : '/';
      if (!url.pathname.startsWith(base)) return json({}, 404);
      const route = url.pathname.slice(base.length);
      if (req.method === 'GET') {
        const asset = route || 'index.html';
        if (!/^(?:assets\/(?:[a-zA-Z0-9_-]+\/)*)?[a-zA-Z0-9._-]+$/.test(asset) || !mime[path.extname(asset)])
          return json({}, 404);
        const dest = path.join(root, asset);
        if (!fs.existsSync(dest)) return json({}, 404);
        res.setHeader('Content-Type', mime[path.extname(asset)]);
        if (asset === 'index.html')
          res.end(fs.readFileSync(dest, 'utf8').replace('<html ', '<html data-shared '));
        else fs.createReadStream(dest).pipe(res);
        return;
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== protocol + req.headers.host ||
        req.headers['content-type'] !== 'application/json'
      )
        return json({}, 403);
      const action = route.replace(/^api\//, '');
      if (req.headers['x-kumo-version'] !== version.version)
        return json({ error: 'Actualise Kumo pour continuer.', upgrade: version }, 426);
      const auth = ['register', 'login'].includes(action);
      const anonymous = [
        'registration-code',
        'reset-request',
        'reset-confirm',
        'reset-key',
        'mail-status',
      ].includes(action);
      const id = auth || anonymous ? randomUUID() : req.headers.authorization?.replace(/^Bearer /, '');
      if (!id || (!auth && !anonymous && (!issued.has(id) || !service.has(id))))
        return json({ error: 'Connexion requise.' }, 401);
      if (
        auth ||
        (anonymous && action !== 'mail-status') ||
        ['email-code', 'email-change', 'recovery-key', 'password-change', 'vault-change'].includes(action)
      ) {
        const address = req.socket.remoteAddress,
          now = Date.now();
        const stamps = (recent.get(address) || []).filter((t) => t > now - 60000);
        if (stamps.length >= 18) return json({ error: 'Trop de tentatives. Réessaie dans une minute.' }, 429);
        recent.set(address, [...stamps, now]);
      }
      if (action === 'events') {
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no' });
        const send = (event) => res.write(JSON.stringify(event) + '\n');
        const cancel = service.subscribe(id, send);
        clients.add(res);
        res.on('close', () => {
          clients.delete(res);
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
      const result = await service.request(id, action, JSON.parse(buffer || '{}'));
      if (auth) {
        if (!server.listening) return service.logout(id);
        issued.add(id);
        result.token = id;
      }
      if (action === 'logout') issued.delete(id);
      json(result);
    } catch (error) {
      json({ error: error.code ? 'Opération indisponible.' : error.message }, 400);
    }
  });
  const heartbeat = setInterval(() => {
    service.expire();
    for (const id of issued) if (!service.has(id)) issued.delete(id);
    for (const res of clients) res.write('\n');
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
}
