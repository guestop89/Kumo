'use strict';
// Serveur Kumo public et indépendant. Il écoute derrière un proxy HTTPS (Caddy).
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, createHmac } = require('node:crypto');
const { createService } = require('./service.cjs');
const { makeServer } = require('./server.cjs');
const { mailer } = require('./mail.cjs');
const { backupFiles } = require('./fichiers.cjs');
const DAY = 24 * 3600000;

function publicSite(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error('Indique l’adresse publique dans KUMO_URL, par exemple https://kumo.exemple.fr');
  }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    throw Error('KUMO_URL doit commencer par https://');
  if (url.pathname !== '/' || url.search || url.hash || url.username)
    throw Error('KUMO_URL doit contenir uniquement le nom de domaine.');
  return url;
}
// Identifiants temporaires du relais vocal, vérifiés par coturn avec le même secret.
function iceServers(host, secret, clock = Date.now) {
  if (!host || !secret) return () => [];
  return (who) => {
    const username = Math.floor(clock() / 1000) + 12 * 3600 + ':' + who;
    return [
      { urls: ['stun:' + host + ':3478'] },
      {
        urls: ['turn:' + host + ':3478?transport=udp', 'turn:' + host + ':3478?transport=tcp'],
        username,
        credential: createHmac('sha1', secret).update(username).digest('base64'),
      },
    ];
  };
}
function backup(file, dir, service, keep = 7, now = new Date()) {
  if (!fs.existsSync(file)) return;
  service.close();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // La progression (niveaux, flammes, succès) a son propre fichier, copié à côté.
  for (const [source, end] of [
    [file, '.json'],
    [file + '.progression', '.progression'],
  ]) {
    if (!fs.existsSync(source)) continue;
    const copy = path.join(dir, 'kumo-' + now.toISOString().slice(0, 10) + end);
    fs.copyFileSync(source, copy + '.tmp');
    fs.renameSync(copy + '.tmp', copy);
    const old = fs.readdirSync(dir).filter((name) => /^kumo-\d{4}-\d\d-\d\d\./.test(name) && name.endsWith(end));
    for (const name of old.sort().slice(0, -keep)) fs.rmSync(path.join(dir, name));
  }
  const days = fs
    .readdirSync(dir)
    .filter((name) => /^kumo-\d{4}-\d\d-\d\d\.json$/.test(name))
    .map((name) => name.slice(5, 15));
  backupFiles(path.join(path.dirname(file), 'fichiers'), dir, now.toISOString().slice(0, 10), days);
}
function createCloud(env = process.env, provider = mailer({ env }), medias = {}) {
  const site = publicSite(env.KUMO_URL);
  const data = path.resolve(env.KUMO_DATA || path.join(__dirname, 'donnees'));
  fs.mkdirSync(data, { recursive: true, mode: 0o700 });
  const file = path.join(data, 'kumo-accounts.json');
  // Le premier compte devient propriétaire. Ce code, visible seulement dans les
  // journaux de la machine, empêche un inconnu de le créer.
  const setupCode = randomBytes(9).toString('hex').toUpperCase().match(/.{6}/g).join('-');
  const service = createService(file, provider, () => true, {
    setupCode,
    medias: { env, ...medias },
    ice: iceServers(env.TURN_HOST || '', env.TURN_SECRET || ''),
  });
  const server = makeServer(service, site.host, '', site, {
    updates: path.join(data, 'mises-a-jour', 'latest.json'),
  });
  return { site, service, server, setupCode, backup: () => backup(file, path.join(data, 'sauvegardes'), service) };
}
module.exports = { createCloud, publicSite, iceServers, backup };
if (require.main === module) {
  let cloud;
  try {
    cloud = createCloud();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const save = () => {
    try {
      cloud.backup();
    } catch (error) {
      console.error('Sauvegarde impossible :', error.message);
    }
  };
  // Par défaut, seule cette machine peut joindre le port : le proxy fournit le HTTPS.
  cloud.server.listen(Number(process.env.PORT || 8080), process.env.KUMO_BIND || '127.0.0.1', () => {
    console.log('Kumo est prêt sur ' + cloud.site.origin);
    if (cloud.service.empty()) console.log('Code du propriétaire : ' + cloud.setupCode);
    if (cloud.service.files.gifs.info().enabled)
      console.log(
        'GIF activés par relais. KLIPY et GIPHY demandent un accord écrit pour relayer ou garder en cache leurs contenus : voir LISEZ-MOI.md.',
      );
    save();
    setInterval(save, DAY);
  });
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      cloud.service.close();
      process.exit(0);
    });
}
