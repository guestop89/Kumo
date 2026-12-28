'use strict';
function privacyButton() {
  const s = cryptoDM.status(cid);
  return button(
    'dm-info',
    s.plain ? 'MessagesSquare' : s.ready ? 'ShieldCheck' : 'LockKeyhole',
    s.plain ? 'Mode sans chiffrement · Modifier' : s.ready ? 'Chiffrement de bout en bout' : s.reason,
    '',
    s.ready && !s.plain ? 'dm-protected' : '',
  );
}
// Tout est chiffré d'office, sans rien demander. Les anciens fils « sans chiffrement » repassent au
// chiffrement dès qu'on les ouvre, et une nouvelle clé d'ami est adoptée avec un simple avis.
const privacyMoved = new Set();
const privacyNotice = {
  key: 'kumo.cles-changees',
  all() {
    try {
      return JSON.parse(localStorage.getItem(this.key)) || {};
    } catch {
      return {};
    }
  },
  set(channel, on) {
    const list = this.all();
    if (on) list[profileKey(channel)] = 1;
    else delete list[profileKey(channel)];
    try {
      localStorage.setItem(this.key, JSON.stringify(list));
    } catch {
      /* L'avis ne sera pas gardé. */
    }
  },
  has: (channel) => !!privacyNotice.all()[profileKey(channel)],
};
function privacyAuto(channel) {
  const s = cryptoDM.status(channel);
  if (s.locked || s.waiting || s.insecure || !s.fingerprint) return;
  if (s.changed) {
    cryptoDM.trust(channel, s.fingerprint);
    privacyNotice.set(channel, true);
  }
  if (s.plain && !privacyMoved.has(channel)) {
    privacyMoved.add(channel);
    KumoStore.state(who, { type: 'dm-choice', channel, choice: 'encrypted', requestId: s.requestId })
      .then((next) => adopt(next))
      .catch(() => {});
  }
}
function privacyBar(other) {
  if (other) privacyAuto(cid);
  const bar = $('#dm-lock'),
    form = $('#composer');
  const s = other && cryptoDM.status(cid);
  form.hidden = !!s && !s.ready;
  const notice = !!s?.ready && !s.plain && privacyNotice.has(cid);
  bar.hidden = !s || (s.ready && !s.plain && !notice);
  bar.classList.toggle('dm-notice', notice);
  bar.classList.toggle('dm-plain', !!s?.plain);
  if (bar.hidden) return bar.replaceChildren();
  const title = notice
    ? 'La clé de sécurité de ton ami a changé. C’est normal après un mot de passe oublié.'
    : s.plain && s.ready
      ? 'Sans chiffrement de bout en bout · Le serveur peut lire ce fil.'
      : s.reason;
  const label = notice
    ? 'Vérifier'
    : s.plain
        ? 'Modifier'
        : s.setup
          ? 'Activer'
          : s.locked
            ? 'Déverrouiller'
            : s.changed
              ? 'Vérifier'
              : 'Détails';
  bar.innerHTML =
    icon(s.plain ? 'AlertCircle' : 'LockKeyhole', 20) +
    '<div>' +
    esc(KumoI18n.t(title)) +
    '</div><button class="primary compact" data-act="dm-info">' +
    esc(KumoI18n.t(label)) +
    '</button>';
}

// Le chiffrement est automatique. Ce choix ne concerne que les conversations où les deux amis
// avaient accepté le mode sans chiffrement dans une version précédente.
function conversationChoice(channel) {
  const { hint, item, page } = accountUi;
  const s = cryptoDM.status(channel);
  const choose = async (choice) => {
    if (channel !== cid) throw Error('Rouvre cette conversation.');
    if (choice === 'confirm') cryptoDM.confirmPlain(channel, s.plainId);
    else if (!(await commit({ type: 'dm-choice', channel, choice, requestId: s.requestId }))) return;
    dialog.close();
    if (channel !== cid) return;
    render();
    if (cryptoDM.status(channel).ready) draft.focus();
  };
  page(
    'Conversation sans chiffrement',
    hint('Vous aviez tous les deux accepté ce mode. Le serveur peut lire les nouveaux messages de ce fil.') +
      '<div class="mail-menu">' +
      item('yes', 'ShieldCheck', 'Réactiver le chiffrement') +
      (s.plain && !s.ready ? item('confirm', 'MessagesSquare', 'Continuer sans chiffrement sur cet appareil') : '') +
      '</div>',
    { yes: () => choose('encrypted'), confirm: () => choose('confirm') },
  );
}
function lockPrivate() {
  cryptoDM.lock();
  KumoCompte.forget();
  for (const key of Object.keys(drafts)) if (key.startsWith(profileKey('dm-'))) delete drafts[key];
  if (!home() && !sid) {
    clearContext();
    setTyping(false);
  }
  data.messages = data.messages.map((m) =>
    m.box ? { ...m, encrypted: true, locked: true, text: '🔒 Message verrouillé', image: null } : m,
  );
  dialog.close();
  render();
}
function privateSettings(channel) {
  const { input, link, hint, item, box, page } = accountUi;
  const s = cryptoDM.status(channel);
  if (channel && s.plain) return conversationChoice(channel);
  const t = (text) => esc(KumoI18n.t(text));
  const password = () =>
    input('Mot de passe du compte', 'password', 'password', '', 'autocomplete="current-password"');
  const done = (text) => {
    dialog.close();
    notify(KumoI18n.t(text));
    if (channel === cid && channel && cryptoDM.status(channel).ready) draft.focus();
  };
  if (s.insecure) return page('Messages privés', hint(s.reason));
  const replace = () =>
    page(
      'Remplacer mes clés ?',
      box(
        'AlertCircle',
        'Tes anciens messages privés seront illisibles',
        'Cette action est définitive. Tes amis verront que ta clé de sécurité a changé.',
      ) +
        password() +
        '<label class="risk"><input type="checkbox" required> <span>' +
        t('Je comprends que je perdrai l’accès à mes anciens messages privés.') +
        '</span></label>',
      {},
      async (v) => {
        await KumoCompte.replaceKeys(v.password);
        done('Nouvelles clés créées.');
      },
      'Remplacer mes clés',
    );
  if (s.locked && s.old) {
    // Ancienne phrase secrète : une seule et dernière saisie.
    const known = KumoCompte.waiting;
    return page(
      'Une dernière fois ta phrase secrète',
      hint(
        'Tes messages privés s’ouvriront désormais avec ton mot de passe. Saisis ton ancienne phrase pour les conserver.',
      ) +
        input('Ancienne phrase secrète', 'phrase', 'password', '', 'autocomplete="off"') +
        (known ? '' : password()) +
        link('replace', 'Phrase secrète perdue ?'),
      { replace },
      async (v) => {
        await KumoCompte.leavePhrase(v.phrase, known ? '' : v.password);
        done('C’est fait. Tu n’auras plus besoin de cette phrase.');
      },
      'Conserver mes messages',
    );
  }
  if (s.locked)
    return page(
      s.setup ? 'Activer mes messages privés' : 'Déverrouiller mes messages',
      hint('Ton mot de passe protège aussi tes messages privés. Kumo ne l’envoie jamais au serveur.') +
        password() +
        (s.setup ? '' : link('replace', 'Impossible de les ouvrir ?')),
      { replace },
      async (v) => {
        await KumoCompte.unlock(v.password);
        done('Messages privés déverrouillés.');
      },
      s.setup ? 'Activer' : 'Déverrouiller',
    );
  const fingerprint = (label) =>
    s.fingerprint
      ? '<details class="kc-print"><summary>' +
        t(label) +
        '</summary><code class="key" dir="ltr">' +
        esc(s.fingerprint) +
        '</code>' +
        hint('Comparez ces huit groupes en personne ou pendant un appel. Ils doivent être identiques.') +
        '</details>'
      : '';
  if (channel && s.changed)
    return page(
      'Sa clé de sécurité a changé',
      box(
        'AlertCircle',
        'À vérifier avec ton ami',
        'C’est normal après un mot de passe oublié. Sinon, quelqu’un pourrait se faire passer pour cette personne.',
      ) +
        fingerprint('Comparer le code de sécurité') +
        '<div class="mail-menu">' +
        item('trust', 'Check', 'C’est bien mon ami, continuer') +
        '</div>',
      {
        trust: () => {
          cryptoDM.trust(channel, s.fingerprint);
          dialog.close();
          render();
        },
      },
    );
  if (channel) {
    if (privacyNotice.has(channel)) {
      privacyNotice.set(channel, false);
      privacyBar(dmUser());
    }
    return page(
      'Conversation protégée',
      box(
        s.ready ? 'ShieldCheck' : 'LockKeyhole',
        s.ready ? 'Chiffrement de bout en bout' : 'En attente de ton ami',
        s.ready ? 'Seuls ton ami et toi pouvez lire vos messages et vos images.' : s.reason,
        s.ready,
      ) + fingerprint('Vérifier le code de sécurité'),
    );
  }
  page(
    'Messages privés',
    box(
      'ShieldCheck',
      'Protection active',
      'Tes messages privés sont chiffrés automatiquement avec une clé liée à ton mot de passe.',
      true,
    ) +
      hint('Le serveur voit avec qui et quand tu écris, pas le contenu. Les groupes et salons restent lisibles par le serveur.') +
      (data.account.rescue
        ? ''
        : hint('Si tu oublies ton mot de passe, seule une clé de secours récente permet de retrouver ces messages.')) +
      '<div class="mail-menu">' +
      (data.account.rescue ? '' : item('key', 'KeyRound', 'Créer une clé de secours')) +
      item('lock', 'LockKeyhole', 'Verrouiller les messages privés') +
      item('replace', 'RefreshCw', 'Remplacer mes clés') +
      '</div>' +
      fingerprint('Mon empreinte personnelle'),
    { key: () => emailFlow.createKey(), lock: lockPrivate, replace },
  );
}
