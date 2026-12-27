'use strict';
// Préparer et publier une version signée, sans service tiers.
//   node release.cjs                          signe et publie pour cet ordinateur
//   node release.cjs --sortie kumo.json       signe et écrit le paquet à envoyer au serveur
//   node release.cjs --serveur ./donnees      signe et publie dans les données d'un serveur local
//   node release.cjs recevoir < kumo.json     sur le serveur : vérifie la signature puis publie
//   node release.cjs --github                 signe et écrit mises-a-jour/ dans ce dépôt, à pousser sur GitHub
//   node release.cjs --pont074 fichier.json   signe un paquet que Kumo 0.7.4 sait installer
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { pack, feed, verified, version, PUBLIC, LIMIT, bridge074 } = require('./update.cjs');
const pub = path.join(__dirname, 'release.pub');
const served = (data) => path.join(path.resolve(data), PUBLIC);

function sign(change = (r) => r) {
  const dir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'kumo-release');
  const key = path.join(dir, 'signing.pem');
  if (!fs.existsSync(key)) {
    if (fs.existsSync(pub)) throw Error('Clé de signature absente de ce poste.');
    const keys = crypto.generateKeyPairSync('ed25519');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(key, keys.privateKey.export({ format: 'pem', type: 'pkcs8' }), {
      mode: 0o600,
      flag: 'wx',
    });
    fs.writeFileSync(pub, keys.publicKey.export({ format: 'pem', type: 'spki' }), { flag: 'wx' });
  }
  const secret = fs.readFileSync(key);
  const bundle = pack(__dirname, secret);
  const release = change(JSON.parse(bundle.payload));
  const payload = JSON.stringify(release);
  return JSON.stringify({ payload, signature: crypto.sign(null, Buffer.from(payload), secret).toString('base64') });
}
// Aucune publication sans signature valable, ni retour à une version antérieure.
function publish(raw, dest, key = fs.readFileSync(pub)) {
  if (Buffer.byteLength(raw) > LIMIT) throw Error('Paquet trop lourd.');
  const release = verified(JSON.parse(raw), key);
  if (fs.existsSync(dest)) {
    let old = null;
    try {
      old = verified(JSON.parse(fs.readFileSync(dest, 'utf8')), key);
    } catch {
      /* Un fichier abîmé ou non signé n'est installable par personne : il est remplacé. */
    }
    if (old && version(old.version) > version(release.version))
      throw Error('La version ' + old.version + ' est déjà publiée. Prépare une version plus récente.');
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  fs.writeFileSync(dest + '.tmp', raw, { mode: 0o600 });
  fs.renameSync(dest + '.tmp', dest);
  return release.version;
}
function run(args, env = process.env) {
  if (args[0] === 'recevoir') {
    const dest = served(args[1] || env.KUMO_DATA || path.join(__dirname, 'donnees'));
    return 'Version ' + publish(fs.readFileSync(0, 'utf8'), dest) + ' publiée sur ce serveur.';
  }
  const [option, target] = args;
  if (option === '--github') {
    const raw = sign();
    const dest = path.join(__dirname, 'mises-a-jour', 'latest.json');
    const done = publish(raw, dest);
    fs.writeFileSync(path.join(path.dirname(dest), 'version.json'), JSON.stringify({ version: done }) + '\n');
    return 'Version ' + done + ' prête dans mises-a-jour/ : pousse ce dossier sur GitHub.';
  }
  if (option === '--pont074' && target) return 'Version ' + publish(sign(bridge074), path.resolve(target)) + ' pour Kumo 0.7.4 : ' + target;
  if (option && (!['--sortie', '--serveur'].includes(option) || !target))
    throw Error('Utilisation : node release.cjs [--sortie fichier | --serveur dossier] ou node release.cjs recevoir');
  const dest = option === '--sortie' ? path.resolve(target) : option ? served(target) : feed;
  return 'Version ' + publish(sign(), dest) + ' signée : ' + dest;
}
module.exports = { publish, served, run };
if (require.main === module)
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
