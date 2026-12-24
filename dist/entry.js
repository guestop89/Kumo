'use strict';
const currentRelease = '0.6.4';
const onLan = KumoStore.shared && !window.isSecureContext;
let registering = false;
const desktop = KumoStore.desktop;
const auth = $('#auth'),
  secret = $('#secret'),
  handle = $('#handle'),
  confirmation = $('#confirm');
if (onLan) {
  const hint = document.createElement('p');
  hint.className = 'hint caution';
  hint.textContent = 'Réseau local sans chiffrement. Utilise un mot de passe réservé à Kumo.';
  auth.before(hint);
}
$('#user-symbol').innerHTML = icon('Mail', 19);
$('#langue-symbol').innerHTML = icon('Compass', 19);
$('#langue').innerHTML =
  '<option value="" disabled selected>Choisis ta langue</option>' + KumoSettings.languages();
$('#email-icon').innerHTML = icon('Mail', 19);
$('#lock-symbol').innerHTML = $('#again-symbol').innerHTML = icon('LockKeyhole', 19);
$('#reveal').innerHTML = icon('Eye', 19);
$('#location').innerHTML =
  icon(desktop ? 'Monitor' : KumoStore.shared ? 'RadioTower' : 'ShieldCheck', 16) +
  (desktop
    ? 'Compte sur cet ordinateur'
    : KumoStore.shared
      ? 'Serveur Kumo'
      : 'Compte local à ce navigateur');
$('#update-start').innerHTML = icon('RefreshCw', 15) + 'Mises à jour';
$('#update-start').onclick = checkUpdate;
$('#mode').onclick = () => {
  registering = !registering;
  $('#owner-choice').hidden = !registering || !KumoStore.online;
  const mail = $('#email');
  if (registering && handle.value.includes('@')) {
    mail.value = handle.value;
    handle.value = '';
  }
  document.querySelector('label[for=handle]').textContent = registering ? 'Pseudo' : 'E-mail ou pseudo';
  handle.maxLength = registering ? 24 : 254;
  handle.placeholder = registering ? 'Ton pseudo' : 'ton@exemple.fr ou ton pseudo';
  $('#user-symbol').innerHTML = icon(registering ? 'AtSign' : 'Mail', 19);
  $('#new-email').hidden = !registering;
  $('#badge-choice').hidden = !registering;
  $('#langue').disabled = !registering;
  $('#langue').required = registering;
  mail.disabled = !registering;
  mail.required = registering;
  $('#forgot').hidden = registering;
  $('#gate').classList.toggle('registering', registering);
  $('#welcome').textContent = registering ? 'Créer un compte' : 'Connexion';
  $('#subtitle').textContent = registering
    ? 'Choisis un pseudo pour que tes amis te retrouvent.'
    : 'Retrouve tes amis et tes salons.';
  $('#ask').textContent = registering ? 'Déjà un compte ?' : 'Pas encore de compte ?';
  $('#mode').textContent = registering ? 'Se connecter' : 'Créer un compte';
  $('#submit-auth').textContent = registering ? 'Créer mon compte' : 'Se connecter';
  $('#confirm-wrap').hidden = !registering;
  confirmation.required = registering;
  confirmation.value = '';
  secret.value = '';
  secret.type = 'password';
  secret.autocomplete = registering ? 'new-password' : 'current-password';
  secret.placeholder = registering ? '8 caractères minimum' : 'Ton mot de passe';
  $('#reveal').innerHTML = icon('Eye', 19);
  $('#reveal').setAttribute('aria-label', 'Afficher le mot de passe');
  $('#auth-error').textContent = '';
  handle.focus();
};
$('#reveal').onclick = () => {
  const visible = secret.type === 'password';
  secret.type = visible ? 'text' : 'password';
  $('#reveal').innerHTML = icon(visible ? 'EyeOff' : 'Eye', 19);
  $('#reveal').setAttribute('aria-label', (visible ? 'Masquer' : 'Afficher') + ' le mot de passe');
  secret.focus();
};
handle.addEventListener('change', () => {
  if (!registering) handle.value = KumoAccounts.loginName(handle.value);
});
auth.onsubmit = async (e) => {
  e.preventDefault();
  const fail = $('#auth-error');
  fail.textContent = '';
  if (registering && secret.value !== confirmation.value) {
    fail.textContent = 'Les mots de passe ne correspondent pas.';
    confirmation.focus();
    return;
  }
  if ($('#submit-auth').disabled) return;
  $('#submit-auth').disabled = $('#mode').disabled = true;
  try {
    if (!registering) handle.value = KumoAccounts.loginName(handle.value);
    const input = { name: handle.value, password: secret.value };
    if (registering) {
      if (KumoStore.online) input.activation = $('#cloud-owner').value.trim();
      input.langue = KumoCommunity.language($('#langue').value);
      input.email = KumoAccounts.email($('#email').value);
      KumoModel.validName(KumoModel.normalize(input.name));
      KumoAccounts.validatePassword(input.password);
      if ((await KumoStore.account('mail-status')).enabled) {
        await registrationCode(input);
        return;
      }
    }
    const next = await KumoStore.login(registering ? 'register' : 'login', input);
    auth.reset();
    const key = next.recoveryKey;
    delete next.recoveryKey;
    enter(next);
    if (key) {
      modal(
        'Ta clé de secours',
        '<p class="hint">Enregistre cette clé dans ton gestionnaire de mots de passe. Elle ne sera affichée qu’une fois et permet de récupérer ton compte sans e-mail. Ne la partage jamais.</p>' +
          '<code class="key">' +
          esc(key) +
          '</code><button class="secondary wide" id="save-key">Copier la clé</button>' +
          '<button class="primary wide" data-act="close">J’ai enregistré ma clé</button>',
      );
      $('#save-key').onclick = async () => {
        try {
          await navigator.clipboard.writeText(key);
          $('#save-key').textContent = 'Clé copiée';
        } catch {
          window.getSelection().selectAllChildren(dialog.querySelector('code'));
        }
      };
      dialog.addEventListener('close', openInvite, { once: true });
    } else if (KumoStore.online) openInvite();
  } catch (err) {
    if (!registering && err.message === 'Identifiant ou mot de passe incorrect.') {
      const hint =
        desktop && !KumoStore.online
          ? 'Essaie ton pseudo et vérifie que le compte a été créé sur ce PC.'
          : KumoStore.shared
            ? 'Vérifie que tu es sur le bon serveur Kumo ou essaie ton pseudo.'
            : 'Cet aperçu utilise ses propres comptes. Pour ton compte de bureau, ouvre l’application installée.';
      fail.textContent = err.message + ' ' + hint;
      return;
    }
    fail.textContent =
      err.message === 'Failed to fetch' ? 'Serveur inaccessible. Vérifie ta connexion.' : err.message;
  } finally {
    $('#submit-auth').disabled = $('#mode').disabled = false;
  }
};
async function logout() {
  try {
    KumoActivity.end();
    Voice.stop();
    setTyping(false);
    await KumoStore.logout();
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('kumo.')) sessionStorage.removeItem(k);
    location.reload();
  } catch {
    showError('Impossible de fermer la session. Réessaie.');
  }
}
function addFriend(name = '') {
  form(
    'Ajouter un ami',
    'request',
    field('Pseudo', 'name', 'Pseudo exact de ton ami', name, 24) +
      '<p class="hint">Ton ami doit avoir un compte sur le même serveur Kumo.</p>',
    'Envoyer la demande',
  );
}
function friendButtons(p) {
  return KumoFriends.buttons(p);
}
function drawFriends() {
  KumoFriends.draw();
}
async function sharing(action = 'status') {
  const result = await desktop.network(action);
  modal(
    'Partage sur le réseau local',
    (result.error ? '<p class="error">' + esc(result.error) + '</p>' : '') +
      (result.url
        ? `<p class="hint">Envoie ce lien à un ami sur le même réseau. Garde Kumo ouvert. Le lien expire au plus tard dans 24 h.</p>
     <div class="filter share-link"><input id="address" readonly aria-label="Adresse d’invitation" value="${esc(result.url)}">${button('copy-url', 'Copy', 'Copier le lien')}</div>
     <strong>Empreinte SHA-256 du certificat</strong>
     <code style="display:block;overflow-wrap:anywhere;user-select:all;line-height:1.55;margin:8px 0">${esc(result.fingerprint)}</code>
     <p class="hint caution">Le navigateur peut signaler un certificat autosigné. Avant de vous connecter, ouvrez les détails du certificat et comparez toute l’empreinte à voix haute ou en personne. Si elle diffère ou reste inaccessible, fermez la page.</p>
     <button class="secondary danger wide" data-act="stop-network">Arrêter le partage</button>`
        : `<p class="hint">Crée un lien HTTPS valable 24 h sur ton réseau privé. Les personnes qui ont le lien peuvent créer un compte dans leur navigateur.</p>
      <p class="hint caution">Chaque partage crée un certificat local. Compare son empreinte avec tes amis avant leur première connexion au lien.</p>
      <button class="primary wide" data-act="start-network">${icon('RadioTower', 18)}Activer le partage</button>`),
  );
}
async function checkUpdate() {
  modal('Mises à jour', '<p class="hint">Recherche de la dernière version…</p>');
  try {
    const release = desktop
      ? await desktop.update(false)
      : await (await fetch('version.json', { cache: 'no-store' })).json();
    if (release.error) throw Error(release.error);
    const available = desktop ? release.available : KumoRelease.ahead(release.version);
    if (available) return KumoRelease.requireUpdate(release);
    if (!dialog.open) return;
    modal(
      'Mises à jour',
      `<div class="release">${icon('CircleCheck', 30)}
    <strong>${release.unconfigured ? 'Version installée' : 'Kumo est à jour'}</strong>
    <p class="hint">Version ${esc(release.version)}</p></div>
    <p class="hint">${esc(release.notes)}</p>${release.unconfigured ? '<p class="hint">Aucune publication connectée. Configure un canal de mise à jour signé sur cet ordinateur.</p>' : ''}
    ${desktop ? '<p class="hint profile-help">' + ('Canal de mises à jour signées · ' + (release.remote ? 'En ligne' : 'Local')) + '</p>' : ''}
    <button class="primary wide" data-release="done">Terminé</button>`,
    );
  } catch (err) {
    if (dialog.open)
      modal(
        'Mises à jour',
        '<p class="hint">' +
          esc(
            location.protocol === 'file:' && !desktop
              ? 'Ouvre la version installée ou le serveur Kumo pour vérifier les mises à jour.'
              : err.message,
          ) +
          '</p><button class="secondary wide" data-release="retry">Réessayer</button>',
      );
  }
}
dialog.addEventListener('click', async (e) => {
  const target = e.target.closest('button');
  if (!target) return;
  const { act, release } = target.dataset;
  if (act === 'close') dialog.close();
  if (act === 'start-network' || act === 'stop-network')
    await sharing(act === 'start-network' ? 'start' : 'stop');
  if (act === 'copy-url') {
    try {
      await navigator.clipboard.writeText($('#address').value);
      target.innerHTML = icon('Check');
    } catch {
      $('#address').select();
    }
  }
  if (release === 'done') dialog.close();
  if (release === 'retry') checkUpdate();
});
document.addEventListener('DOMContentLoaded', KumoRelease.start);

// Les données locales ne sont jamais soumises au service distant.
const modeButton = $('#gate [data-switch-mode]');
modeButton.hidden = !desktop;
if (KumoStore.online) {
  $('#location').innerHTML = icon('RadioTower', 16) + 'En ligne';
  $('#subtitle').textContent = 'Retrouve tes amis et tes salons sur tous tes appareils.';
  const invitedName = new URLSearchParams(location.search).get('ami');
  if (invitedName && /^[\p{L}\p{N}_.-]{2,24}$/u.test(invitedName))
    sessionStorage.setItem('cloud.friend', invitedName);
} else if (desktop) {
  modeButton.textContent = 'Se connecter en ligne';
  $('#welcome').textContent = 'Mode local';
  $('#subtitle').textContent = 'Utilise un compte enregistré sur ce PC.';
}
document.addEventListener('click', async (e) => {
  if (desktop && e.target.closest('[data-switch-mode]')) return desktop.switchMode();
  if (!KumoStore.online || !e.target.closest('[data-copy-friend]')) return;
  const url = 'https://kumo-entre-amis.topsiren2.chatgpt.site/?ami=' + encodeURIComponent(me().name);
  try {
    await navigator.clipboard.writeText(url);
    notify('Lien copié · partage-le avec tes amis');
  } catch {
    modal('Mon lien d’ami', '<input class="wide" readonly value="' + esc(url) + '">');
    dialog.querySelector('input').select();
  }
});
function openInvite() {
  const name = sessionStorage.getItem('cloud.friend');
  if (!name) return;
  sessionStorage.removeItem('cloud.friend');
  if (!desktop) history.replaceState(null, '', '/');
  if (me().name !== name) addFriend(name);
}
