'use strict';
// Les informations d'accès restent à part du profil visible par les autres membres.
const KumoAccounts = (() => {
  const model = typeof module === 'undefined' ? KumoModel : require('./model.js');
  const bytes = (s) => new TextEncoder().encode(s);
  const boxes = typeof module === 'undefined' ? KumoDM : require('./e2ee.js');
  async function changeVault(db, id, input) {
    await checkPassword(db.credentials[id], input.password);
    const old = db.state.dmKeys?.[id];
    if (!old || old.wrapped !== input.expected) throw Error('La clé a changé. Actualise Kumo.');
    if (input.vault === null) boxes.drop(db.state, id);
    else boxes.replace(db.state, id, input.vault, old.pub);
    db.state.revision++;
  }
  function fresh() {
    return { state: model.initialState(), credentials: [] };
  }
  function email(value) {
    const address = typeof value === 'string' ? value.trim().toLowerCase() : '';
    const [local, domain, ...extra] = address.split('@');
    if (
      !local ||
      !domain ||
      extra.length ||
      address.length > 254 ||
      local.length > 64 ||
      !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) ||
      local.startsWith('.') ||
      local.endsWith('.') ||
      local.includes('..') ||
      !domain.includes('.') ||
      !/\.[a-z]{2,63}$/.test(domain) ||
      domain.split('.').some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    )
      throw Error('Saisis une adresse e-mail valide.');
    return address;
  }
  // Un point-virgule à la place du dernier point est une faute de frappe
  // courante sur un clavier AZERTY. Ne jamais modifier les adresses à l’inscription.
  function loginName(value) {
    const name = model.normalize(value);
    return /^[^@;\s]+@[a-z0-9.-]+;[a-z]{2,63}$/i.test(name) ? name.replace(';', '.') : name;
  }
  function owner(db, address) {
    return db.credentials.findIndex((c) => c?.email === address);
  }
  function available(db, value, except = -1) {
    const address = email(value),
      id = owner(db, address);
    if (id !== -1 && id !== except) throw Error('Cette adresse e-mail est déjà associée à un compte.');
    return address;
  }
  function privateInfo(db, who) {
    const c = db.credentials[who];
    return { email: c.email || '', verified: !!c.verified, hasRecovery: !!c.recovery };
  }
  function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 256 || !password.trim())
      throw Error('Choisis un mot de passe de 8 à 256 caractères.');
  }
  async function derive(password, salt, iterations) {
    const key = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations },
      key,
      256,
    );
    return Array.from(new Uint8Array(bits));
  }
  function equal(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    let difference = 0;
    for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
    return difference === 0;
  }
  async function checkPassword(record, password) {
    if (typeof password !== 'string' || !password.length || password.length > 256)
      throw Error('Mot de passe invalide.');
    const salt = record?.salt || Array.from(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await derive(password, salt, record?.iterations || 600000);
    if (!equal(hash, record?.hash)) throw Error('Identifiant ou mot de passe incorrect.');
  }
  async function passwordRecord(password) {
    validatePassword(password);
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
    const iterations = 600000;
    return { salt, iterations, hash: await derive(password, salt, iterations) };
  }
  function migrate(db) {
    let changed = false;
    if (!db.state.alpha7) {
      db.state.alpha7 = true;
      for (const p of db.state.people) if (p.name) p.betaTester = true;
      changed = true;
    }
    for (const p of db.state.people)
      if (!p.createdAt && !p.trackedAt) {
        const first = db.state.messages.find((m) => m.author === p.id)?.time;
        p.trackedAt = first || Date.now();
        changed = true;
      }
    return changed;
  }
  function allowed(db, id) {
    if (!model.community.active(db.state, id)) throw Error('Ce compte est banni de ce serveur Kumo.');
  }
  function registration(db, input) {
    model.community.registration(db.state);
    const name = model.normalize(input.name);
    model.validName(name);
    if (db.state.people.some((p) => model.key(p.name) === model.key(name)))
      throw Error('Ce pseudo est déjà utilisé.');
    return { name, address: available(db, input.email) };
  }
  async function authenticate(db, action, input, verified = false) {
    if (action === 'register') {
      const { name, address } = registration(db, input);
      const langue = model.community.language(input.langue);
      const record = await passwordRecord(input.password);
      const id = model.addUser(db.state, name, langue);
      db.credentials[id] = { ...record, email: address, verified };
      return id;
    }
    if (action !== 'login') throw Error('Action inconnue.');
    const identity = loginName(input.name ?? input.email);
    const id = identity.includes('@')
      ? owner(db, identity.toLowerCase())
      : db.state.people.findIndex((p) => model.key(p.name) === model.key(identity));
    await checkPassword(db.credentials[id], input.password);
    allowed(db, id);
    return id;
  }
  async function changeEmail(db, id, input, verified = false) {
    const record = db.credentials[id];
    await checkPassword(record, input.password);
    const address = available(db, input.email, id);
    if (record.verified && !verified) throw Error('Vérifie la nouvelle adresse pour remplacer l’ancienne.');
    delete record.resetAt;
    delete record.resetDigest;
    Object.assign(record, { email: address, verified });
    db.state.revision++;
  }
  async function reset(db, id, password) {
    const record = db.credentials[id];
    Object.assign(record, await passwordRecord(password));
    delete record.recovery;
    delete record.resetAt;
    delete record.resetDigest;
    db.state.revision++;
  }
  function cleanKey(value) {
    return String(value ?? '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
  }
  async function keyHash(key) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(cleanKey(key)))));
  }
  async function makeRecovery(db, id, input) {
    const record = db.credentials[id];
    await checkPassword(record, input.password);
    return issueRecovery(db, id);
  }
  async function issueRecovery(db, id) {
    const record = db.credentials[id];
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    record.recovery = await keyHash(raw);
    db.state.revision++;
    return raw.match(/.{4}/g).join('-');
  }
  async function recover(db, input) {
    const name = model.normalize(input.name);
    const id = name.includes('@')
      ? owner(db, name.toLowerCase())
      : db.state.people.findIndex((p) => model.key(p.name) === model.key(name));
    if (!equal(await keyHash(input.key), db.credentials[id]?.recovery))
      throw Error('Identifiant ou clé de secours incorrect.');
    await reset(db, id, input.password);
    return id;
  }
  return {
    allowed,
    migrate,
    changeVault,
    fresh,
    loginName,
    email,
    owner,
    available,
    privateInfo,
    validatePassword,
    checkPassword,
    registration,
    authenticate,
    changeEmail,
    makeRecovery,
    issueRecovery,
    recover,
    reset,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoAccounts;
