'use strict';
// Du mot de passe aux deux secrets du compte, sur l'appareil du membre.
//   mot de passe + sel du compte -> PBKDF2 -> racine -> HKDF « connexion » -> preuve (envoyée)
//                                                    -> HKDF « coffre »    -> clé (jamais envoyée)
// Le serveur ne garde qu'une empreinte de la preuve. Connaître la preuve ne donne pas la clé du
// coffre. Ce fichier est partagé avec les tests et le service local.
const KumoKeys = (() => {
  const ITERATIONS = 600000,
    MOST = 5000000;
  const subtle = () => {
    if (globalThis.isSecureContext === false || !globalThis.crypto?.subtle)
      throw Error('La connexion nécessite HTTPS, localhost ou l’application installée.');
    return crypto.subtle;
  };
  const utf8 = (text) => new TextEncoder().encode(text);
  const list = (buffer) => Array.from(new Uint8Array(buffer));
  const random = (size) => list(crypto.getRandomValues(new Uint8Array(size)));
  const bytes = (value, size) =>
    Array.isArray(value) &&
    value.length === size &&
    value.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);
  // Le sel est préfixé : un serveur malveillant qui annoncerait un « ancien » compte ne peut pas
  // obtenir la racine dont dépend le coffre, car l'ancien calcul utilise 16 octets sans préfixe.
  const PREFIX = Array.from(utf8('Kumo compte v2|'));
  function parameters(value) {
    if (
      ![1, 2].includes(value?.scheme) ||
      !bytes(value.salt, 16) ||
      !Number.isInteger(value.iterations) ||
      value.iterations < ITERATIONS ||
      value.iterations > MOST
    )
      throw Error('Paramètres de connexion refusés. Vérifie l’adresse du serveur.');
    return value;
  }
  async function stretch(password, salt, iterations) {
    const key = await subtle().importKey('raw', utf8(password), 'PBKDF2', false, ['deriveBits']);
    return subtle().deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations },
      key,
      256,
    );
  }
  async function split(root, purpose) {
    const key = await subtle().importKey('raw', root, 'HKDF', false, ['deriveBits']);
    return subtle().deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: utf8('Kumo ' + purpose) },
      key,
      256,
    );
  }
  // Clé HKDF non exportable. e2ee.js en dérive la clé AES de chaque coffre avec un sel propre.
  async function secretKey(bits) {
    const key = await subtle().importKey('raw', bits, 'HKDF', false, ['deriveKey']);
    new Uint8Array(bits).fill(0);
    return key;
  }
  async function derive(password, given) {
    if (typeof password !== 'string' || !password || password.length > 256)
      throw Error('Mot de passe invalide.');
    const { scheme, salt, iterations } = parameters(given);
    // Ancien compte : la preuve est la racine elle-même. Aucun coffre ne doit en dépendre.
    if (scheme === 1) return { scheme, proof: list(await stretch(password, salt, iterations)), vaultKey: null };
    const root = await stretch(password, [...PREFIX, ...salt], iterations);
    const proof = list(await split(root, 'connexion'));
    const vaultKey = await secretKey(await split(root, 'coffre'));
    new Uint8Array(root).fill(0);
    return { scheme, proof, vaultKey };
  }
  // Nouveau mot de passe : toujours un sel neuf.
  async function fresh(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 256 || !password.trim())
      throw Error('Choisis un mot de passe de 8 à 256 caractères.');
    const salt = random(16);
    const { proof, vaultKey } = await derive(password, { scheme: 2, salt, iterations: ITERATIONS });
    return { auth: { salt, iterations: ITERATIONS, proof }, vaultKey };
  }
  function checkAuth(auth) {
    if (!bytes(auth?.proof, 32)) throw Error('Preuve de connexion invalide.');
    const { salt, iterations } = parameters({ ...auth, scheme: 2 });
    return { salt: [...salt], iterations, proof: [...auth.proof] };
  }
  const digest = async (value) => list(await subtle().digest('SHA-256', new Uint8Array(value)));
  // Ce que le serveur enregistre. La preuve sort de PBKDF2 : une empreinte simple suffit.
  const LABEL = Array.from(utf8('Kumo verification|'));
  const verifierInput = (proof) => [...LABEL, ...proof];
  const verifier = (proof) => digest(verifierInput(proof));

  // Clé de secours : 128 bits tirés sur l'appareil. Sa preuve ouvre le compte, son secret le coffre.
  const clean = (key) =>
    String(key ?? '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
  async function rescue(value) {
    const key = clean(value);
    if (!/^[0-9A-F]{32}$/.test(key)) throw Error('Identifiant ou clé de secours incorrect.');
    return { proof: await digest(utf8(key)), vaultKey: await secretKey(await split(utf8(key), 'secours')) };
  }
  async function newRescue() {
    const key = random(16)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
      .match(/.{4}/g)
      .join('-');
    return { key, ...(await rescue(key)) };
  }
  return { ITERATIONS, bytes, derive, fresh, checkAuth, verifier, verifierInput, rescue, newRescue };
})();
if (typeof module !== 'undefined') module.exports = KumoKeys;
