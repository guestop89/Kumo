'use strict';
const fs = require('node:fs');
const { randomInt, randomBytes, createHmac, timingSafeEqual } = require('node:crypto');
const nodemailer = require('./vendor/nodemailer');
const accounts = require('./dist/accounts.js');

function settings(input) {
  const host = String(input.host || '')
      .trim()
      .toLowerCase(),
    port = Number(input.port || 465);
  const from = accounts.email(input.from || input.user);
  const user = String(input.user || from).trim();
  const pass = String(input.pass || '');
  if (!/^[a-z0-9.-]{1,253}$/.test(host) || !host.includes('.') || ![465, 587].includes(port))
    throw Error('Vérifie le nom du serveur SMTP et le port.');
  if (!user || !pass || /[\r\n]/.test(user + pass))
    throw Error('Indique un identifiant et un mot de passe SMTP.');
  return { host, port, from, user, pass };
}
function transport(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    requireTLS: true,
    auth: { user: cfg.user, pass: cfg.pass },
    tls: { minVersion: 'TLSv1.2' },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  });
}
function mailer({ safeStorage, file, env = process.env, makeTransport = transport } = {}) {
  let encrypted = false;
  async function checkStorage() {
    try {
      encrypted =
        !!safeStorage &&
        (await safeStorage.isAsyncEncryptionAvailable()) &&
        (process.platform !== 'linux' ||
          ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(
            safeStorage.getSelectedStorageBackend(),
          ));
    } catch {
      encrypted = false;
    }
  }
  async function store(next) {
    const secret = await safeStorage.encryptStringAsync(JSON.stringify(next));
    fs.writeFileSync(file + '.tmp', secret, { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
  }
  let ready = Promise.resolve();
  let cfg = null,
    source = 'none',
    error = '';
  if (env.KUMO_SMTP_HOST) {
    source = 'env';
    try {
      cfg = settings({
        host: env.KUMO_SMTP_HOST,
        port: env.KUMO_SMTP_PORT,
        user: env.KUMO_SMTP_USER,
        pass: env.KUMO_SMTP_PASSWORD,
        from: env.KUMO_SMTP_FROM,
      });
    } catch {
      error = 'Vérifie les paramètres SMTP de l’environnement.';
    }
  } else if (file && fs.existsSync(file)) {
    ready = (async () => {
      await checkStorage();
      if (!encrypted) throw Error();
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(fs.readFileSync(file));
      cfg = settings(JSON.parse(result));
      source = 'vault';
      if (shouldReEncrypt) await store(cfg);
    })().catch(() => {
      error =
        'Impossible de lire la configuration enregistrée. Déverrouille le trousseau ou reconfigure l’envoi.';
    });
  }
  function status() {
    const { host, port, user, from } = cfg || {};
    return { enabled: !!cfg, source, encrypted, host, port, user, from, error };
  }
  async function configure(action, input) {
    await ready;
    if (file && source !== 'env' && action !== 'remove') await checkStorage();
    if (action === 'info') return status();
    if (source === 'env') throw Error('Ce serveur est configuré par des variables d’environnement.');
    if (action === 'remove') {
      if (file && fs.existsSync(file)) fs.unlinkSync(file);
      source = 'none';
      cfg = null;
      error = '';
      return status();
    }
    if (action !== 'save') throw Error('Action inconnue.');
    const next = settings(input);
    try {
      await makeTransport(next).verify();
    } catch {
      throw Error('Connexion SMTP impossible. Vérifie le serveur, le port et le mot de passe d’application.');
    }
    if (file && encrypted) {
      await store(next);
      source = 'vault';
    } else source = 'memory';
    cfg = next;
    error = '';
    return status();
  }
  async function send({ to, code, purpose }) {
    if (!cfg) throw Error('Envoi non configuré.');
    const reset = purpose === 'reset';
    const title = reset ? 'Réinitialise ton mot de passe' : 'Confirme ton adresse e-mail';
    const text =
      'Kumo\n\n' +
      title +
      '\n\nTon code à usage unique est ' +
      code +
      '. Il expire dans 10 minutes.\n\nNe partage ce code avec personne. Si tu n’as pas fait cette demande, ignore ce message.';
    const result = await makeTransport(cfg).sendMail({
      from: { name: 'Kumo', address: cfg.from },
      to: accounts.email(to),
      subject: 'Kumo · ' + title,
      text,
      html: `<div lang="fr" style="background:#0d1832;color:#f2f6ff;padding:32px;font:16px/1.55 Arial,sans-serif;border-radius:20px"><strong style="font-size:23px;color:#a6c5ff">Kumo</strong><h2>${title}</h2><p>Ton code est valable 10 minutes.</p><div style="background:#213560;border-radius:12px;padding:20px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:7px">${code}</div><p style="color:#c3d5f3">Ne partage ce code avec personne. Si tu n’as pas fait cette demande, ignore ce message.</p></div>`,
    });
    if (!result.accepted?.length) throw Error('Envoi impossible.');
  }
  return { ready, configure, enabled: () => !!cfg, send };
}

// Chaque code est lié à une action, à une adresse et à la version du mot de passe.
// Les codes et les mots de passe SMTP ne figurent jamais dans les données du chat.
function createChallenges(provider, clock = Date.now) {
  const codes = new Map(),
    cooldown = new Map(),
    requests = [],
    secret = randomBytes(32);
  const fingerprint = (key, value) =>
    createHmac('sha256', secret)
      .update(key + '|' + value)
      .digest();
  function ready() {
    return provider.enabled();
  }
  function purge() {
    const now = clock();
    for (const [key, c] of codes) if (c.expires <= now) codes.delete(key);
    for (const [key, time] of cooldown) if (time <= now) cooldown.delete(key);
    while (requests.length && requests[0] <= now - 3600000) requests.shift();
  }
  async function issue(purpose, to, binding, deliver = true) {
    if (!ready()) throw Error('L’envoi d’e-mails n’est pas configuré.');
    purge();
    const key = purpose + ':' + to;
    if (cooldown.has(key)) {
      if (purpose === 'reset') return;
      throw Error('Attends une minute avant de demander un autre code.');
    }
    if (requests.length >= 50) throw Error('Limite d’envoi atteinte. Réessaie plus tard.');
    requests.push(clock());
    cooldown.set(key, clock() + 60000);
    if (!deliver) return;
    const code = String(randomInt(1000000)).padStart(6, '0');
    const item = { binding, digest: fingerprint(key, code), expires: clock() + 600000, remaining: 5 };
    codes.set(key, item);
    try {
      await provider.send({ to, code, purpose });
    } catch {
      if (codes.get(key) === item) codes.delete(key);
      throw Error('Impossible d’envoyer le code. Vérifie la configuration SMTP puis réessaie.');
    }
  }
  function consume(purpose, to, binding, code) {
    purge();
    const key = purpose + ':' + to,
      item = codes.get(key);
    if (item && item.binding === binding) {
      item.remaining--;
      const match =
        typeof code === 'string' &&
        /^\d{6}$/.test(code) &&
        timingSafeEqual(item.digest, fingerprint(key, code));
      if (match || !item.remaining) codes.delete(key);
      if (match) return;
    }
    throw Error('Code incorrect ou expiré. Demande un nouveau code si nécessaire.');
  }
  return { ready, issue, consume };
}
module.exports = { mailer, createChallenges };
