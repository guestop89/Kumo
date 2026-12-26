'use strict';
// Les informations d'accès restent à part du profil visible par les autres membres.
const KumoAccounts = (() => {
  const model = typeof module === 'undefined' ? KumoModel : require('./model.js');
  const boxes = typeof module === 'undefined' ? KumoDM : require('./e2ee.js');
  const keys = typeof module === 'undefined' ? KumoKeys : require('./keys.js');
  async function changeVault(db, id, input) {
    await checkPassword(db.credentials[id], input);
    const old = db.state.dmKeys?.[id];
    if (!old || old.wrapped !== input.expected) throw Error('La clé a changé. Actualise Kumo.');
    if (input.vault === null) boxes.drop(db.state, id);
    else if (input.reset === true) boxes.renew(db.state, id, input.vault);
    else boxes.replace(db.state, id, input.vault, old.pub);
    // Une copie de secours d'anciennes clés ne doit pas pouvoir les rétablir.
    if (db.state.dmKeys?.[id]?.pub !== old.pub) delete db.credentials[id].rescue;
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
    return {
      email: c.email || '',
      verified: !!c.verified,
      hasRecovery: !!c.recovery,
      ...(c.recovery && c.rescue ? { rescue: true } : {}),
    };
  }
  function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 256 || !password.trim())
      throw Error('Choisis un mot de passe de 8 à 256 caractères.');
  }
  function equal(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    let difference = 0;
    for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
    return difference === 0;
  }
  // Paramètres publics d'un compte. Une identité inconnue reçoit des valeurs stables et plausibles.
  function parameters(db, id, decoy) {
    const record = db.credentials[id];
    if (!record) return { scheme: 2, salt: decoy, iterations: keys.ITERATIONS };
    return {
      scheme: record.scheme === 2 ? 2 : 1,
      salt: record.salt,
      iterations: record.iterations || keys.ITERATIONS,
    };
  }
  // Un appel interne (tests, outils) peut fournir le mot de passe : la preuve est alors calculée
  // ici, comme le fait le client. Le serveur HTTP refuse cette forme, voir server.cjs.
  async function proofOf(db, id, input) {
    if (input.proof !== undefined || typeof input.password !== 'string') return input.proof;
    return (await keys.derive(input.password, parameters(db, id, Array(16).fill(0)))).proof;
  }
  async function checkPassword(record, input) {
    const proof = await proofOf({ credentials: [record] }, 0, input);
    if (!keys.bytes(proof, 32)) throw Error('Mot de passe invalide.');
    // Sans « scheme », l'ancienne empreinte est encore enregistrée telle quelle (aperçu local).
    const sent = record?.scheme ? await keys.verifier(proof) : proof;
    if (!equal(sent, record?.hash)) throw Error('Identifiant ou mot de passe incorrect.');
  }
  async function passwordRecord(input) {
    const auth = input.auth ? input.auth : (await keys.fresh(input.password)).auth;
    const { salt, iterations, proof } = keys.checkAuth(auth);
    return { scheme: 2, salt, iterations, hash: await keys.verifier(proof) };
  }
  // Protège les anciennes empreintes : connaître la base ne suffit plus à ouvrir un compte, et le
  // propriétaire n'a rien à faire. Appelé une fois au chargement par le service.
  function seal(db, sha256) {
    let changed = false;
    for (const record of db.credentials) {
      if (!record || record.scheme || !record.hash) continue;
      record.hash = sha256(keys.verifierInput(record.hash));
      if (record.recovery) record.recovery = sha256(keys.verifierInput(record.recovery));
      record.scheme = 1;
      changed = true;
    }
    return changed;
  }
  // Première connexion d'un ancien compte : nouveau sel et preuve séparée du coffre.
  async function upgrade(db, id, input) {
    const record = db.credentials[id];
    await checkPassword(record, input);
    if (record.scheme === 2) throw Error('Ce compte est déjà à jour.');
    Object.assign(record, await passwordRecord({ auth: input.auth }));
  }
  function find(db, value) {
    const identity = loginName(value);
    return identity.includes('@')
      ? owner(db, identity.toLowerCase())
      : db.state.people.findIndex((p) => model.key(p.name) === model.key(identity));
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
      const record = await passwordRecord(input);
      const id = model.addUser(db.state, name, langue);
      db.credentials[id] = { ...record, email: address, verified };
      return id;
    }
    if (action !== 'login') throw Error('Action inconnue.');
    const id = find(db, input.name ?? input.email);
    await checkPassword(db.credentials[id], input);
    allowed(db, id);
    return id;
  }
  async function changeEmail(db, id, input, verified = false) {
    const record = db.credentials[id];
    await checkPassword(record, input);
    const address = available(db, input.email, id);
    if (record.verified && !verified) throw Error('Vérifie la nouvelle adresse pour remplacer l’ancienne.');
    delete record.resetAt;
    delete record.resetDigest;
    Object.assign(record, { email: address, verified });
    db.state.revision++;
  }
  // Nouveau mot de passe. « vault » est le même coffre réemballé, vérifié par l'appelant.
  async function reset(db, id, input) {
    const record = db.credentials[id];
    Object.assign(record, await passwordRecord(typeof input === 'string' ? { password: input } : input));
    delete record.recovery;
    delete record.rescue;
    delete record.resetAt;
    delete record.resetDigest;
    db.state.revision++;
  }
  // Coffre v2 : il dépend du mot de passe et doit changer avec lui, dans la même écriture.
  async function changePassword(db, id, input) {
    await checkPassword(db.credentials[id], { proof: input.proof, password: input.current });
    const old = db.state.dmKeys?.[id];
    if (old?.v === 2) {
      if (!input.vault || input.expected !== old.wrapped)
        throw Error('Tes messages privés ont changé de protection. Réessaie.');
      if (input.vault.v !== 2) throw Error('Coffre invalide.');
      boxes.replace(db.state, id, input.vault, old.pub);
    }
    await reset(db, id, input);
  }
  // Mot de passe oublié. Le coffre v2 ne peut plus être ouvert : le client créera de nouvelles clés.
  // Un ancien coffre v1 reste, car sa phrase est indépendante du mot de passe.
  async function forget(db, id, input) {
    if (db.state.dmKeys?.[id]?.v === 2) boxes.drop(db.state, id);
    await reset(db, id, input);
  }
  async function makeRecovery(db, id, input) {
    const record = db.credentials[id];
    await checkPassword(record, input);
    let { recovery } = input,
      key;
    if (!recovery && typeof input.password === 'string') {
      const made = await keys.newRescue();
      key = made.key;
      recovery = { proof: made.proof };
    }
    if (!keys.bytes(recovery?.proof, 32)) throw Error('Clé de secours invalide.');
    record.recovery = await keys.verifier(recovery.proof);
    delete record.rescue;
    if (recovery.vault) {
      const copy = boxes.checkVault(recovery.vault);
      if (copy.v !== 2 || copy.pub !== db.state.dmKeys?.[id]?.pub)
        throw Error('La clé a changé. Actualise Kumo.');
      record.rescue = copy;
    }
    db.state.revision++;
    return key;
  }
  async function checkRecovery(db, input) {
    const id = find(db, input.name),
      record = db.credentials[id];
    const proof = input.proof ?? (typeof input.key === 'string' ? (await keys.rescue(input.key)).proof : null);
    const sent = keys.bytes(proof, 32) && (record?.scheme ? await keys.verifier(proof) : proof);
    if (!sent || !equal(sent, record?.recovery)) throw Error('Identifiant ou clé de secours incorrect.');
    return id;
  }
  // Ce que le client doit savoir avant de remplacer le mot de passe. La clé n'est pas consommée.
  async function openRecovery(db, input) {
    const id = await checkRecovery(db, input),
      current = db.state.dmKeys?.[id];
    return {
      who: id,
      vault: db.credentials[id].rescue || null,
      lost: current?.v === 2 && !db.credentials[id].rescue,
    };
  }
  async function recover(db, input) {
    const id = await checkRecovery(db, input),
      { rescue } = db.credentials[id];
    if (rescue && input.vault) {
      if (input.vault.v !== 2 || db.state.dmKeys?.[id]?.pub !== rescue.pub) throw Error('Coffre invalide.');
      boxes.replace(db.state, id, input.vault, rescue.pub);
      await reset(db, id, input);
    } else await forget(db, id, input);
    return id;
  }
  return {
    allowed,
    migrate,
    changeVault,
    changePassword,
    parameters,
    seal,
    upgrade,
    find,
    forget,
    openRecovery,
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
    recover,
    reset,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoAccounts;
