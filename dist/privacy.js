'use strict';
function privacyButton() {
  const s = cryptoDM.status(cid);
  return button(
    'dm-info',
    s.ready ? 'ShieldCheck' : 'LockKeyhole',
    s.ready ? 'Chiffrement de bout en bout' : s.reason,
    '',
    s.ready ? 'dm-protected' : '',
  );
}
function privacyBar(other) {
  const bar = $('#dm-lock'),
    form = $('#composer');
  const s = other && cryptoDM.status(cid);
  const blocked = !!s && !s.ready;
  bar.hidden = !blocked;
  form.hidden = blocked;
  if (!blocked) {
    bar.replaceChildren();
    return;
  }
  const label = s.insecure
    ? 'Détails'
    : s.setup
      ? 'Activer'
      : s.locked
        ? 'Déverrouiller'
        : s.changed
          ? 'Comparer'
          : 'Détails';
  bar.innerHTML =
    icon('LockKeyhole', 20) +
    '<div>' +
    esc(s.reason) +
    '</div><button class="primary compact" data-act="dm-info">' +
    label +
    '</button>';
}
function lockPrivate() {
  cryptoDM.lock();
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
  const phrase = (label, name = 'phrase', create = false) =>
    input(
      label,
      name,
      'password',
      '',
      'minlength="12" autocomplete="' +
        (create ? 'new-password' : 'off') +
        '" placeholder="12 caractères minimum"',
    );
  const confirm = () => phrase('Confirmation', 'confirm', true);
  const scope = hint(
    'Seuls les textes et images des nouveaux messages privés sont chiffrés de bout en bout. Le serveur voit les participants, les horaires et les réactions. Les groupes et salons restent lisibles par le serveur.',
  );
  const password = () =>
    KumoStore.online
      ? ''
      : input('Mot de passe du compte', 'password', 'password', '', 'autocomplete="current-password"');
  const manage = async (password, vault) => {
    await KumoStore.account('vault-change', { password, vault, expected: data.vault.wrapped });
    lockPrivate();
    data = await KumoStore.state();
    render();
    privateSettings(channel);
  };
  if (s.insecure) return page('Messages privés', hint(s.reason));
  if (s.locked) {
    const reset = () => {
      page(
        'Remplacer tes clés ?',
        box('AlertCircle', 'Accès aux anciens messages perdu', 'Cette action est irréversible.') +
          hint(
            'Les anciens messages chiffrés seront illisibles ici. Tes amis devront vérifier ta nouvelle empreinte avant de t’écrire. Utilise cette option uniquement si tu as perdu ta phrase secrète.',
          ) +
          password() +
          '<label class="risk"><input type="checkbox" required> Je comprends que je perdrai l’accès à mes anciens messages privés.</label>',
        {},
        (v) => manage(v.password, null),
        'Remplacer mes clés',
      );
    };
    return page(
      s.setup ? 'Protéger mes messages' : 'Déverrouiller mes messages',
      (s.setup
        ? box('ShieldCheck', 'Chiffrement de bout en bout', 'Chaque ami active sa propre clé.') +
          hint(
            'Choisis une phrase différente de ton mot de passe et garde-la en lieu sûr. Kumo ne la reçoit jamais. Un e-mail ne permet pas de la récupérer.',
          )
        : hint('Entre ta phrase secrète pour lire et écrire tes messages privés dans cette session.')) +
        phrase('Phrase secrète', 'phrase', s.setup) +
        (s.setup ? confirm() + scope : link('reset', 'Phrase secrète perdue ?')),
      { reset },
      async (v) => {
        if (s.setup && v.phrase !== v.confirm) throw Error('Les deux phrases doivent être identiques.');
        if (s.setup !== cryptoDM.status().setup) throw Error('Ta clé a changé. Rouvre cette fenêtre.');
        const vault = await cryptoDM.unlock(data, v.phrase);
        try {
          data = await KumoStore.state(who, vault ? { type: 'publish-keys', vault } : undefined);
          if (cryptoDM.status().locked) throw Error('Clé indisponible. Réessaie.');
        } catch (error) {
          cryptoDM.lock();
          throw error;
        }
        dialog.close();
        render(true);
        notify(vault ? 'Chiffrement des messages privés activé.' : 'Messages privés déverrouillés.');
        if (channel === cid && cryptoDM.status(channel).ready) draft.focus();
      },
      s.setup ? 'Activer' : 'Déverrouiller',
    );
  }
  const fingerprint = s.fingerprint ? '<code class="key" dir="ltr">' + esc(s.fingerprint) + '</code>' : '';
  if (channel) {
    const status = s.changed
      ? 'La clé de ton ami a changé'
      : s.ready
        ? 'Chiffrement de bout en bout'
        : 'Clé de contact indisponible';
    const trust = () => {
      cryptoDM.trust(channel, s.fingerprint);
      dialog.close();
      render();
    };
    return page(
      'Sécurité de la conversation',
      box(
        s.ready ? 'ShieldCheck' : 'LockKeyhole',
        status,
        s.ready ? 'Tes messages et tes images sont chiffrés.' : s.reason,
        s.ready,
      ) +
        (fingerprint
          ? hint(
              'Comparez cette empreinte de conversation en personne ou par un appel indépendant. Tous les groupes de chiffres et de lettres doivent correspondre.',
            ) + fingerprint
          : '') +
        (s.changed && fingerprint
          ? '<div class="mail-menu">' + item('trust', 'Check', 'Les empreintes correspondent') + '</div>'
          : '') +
        link('vault', 'Gérer mes clés'),
      { trust, vault: () => privateSettings() },
    );
  }
  const change = () =>
    page(
      'Changer de phrase secrète',
      hint(
        'Tes messages restent lisibles avec la nouvelle phrase. Les clés de la conversation ne changent pas.',
      ) +
        password() +
        phrase('Phrase actuelle', 'old') +
        phrase('Nouvelle phrase', 'phrase', true) +
        confirm(),
      {},
      async (v) => {
        if (v.phrase !== v.confirm) throw Error('Les deux phrases doivent être identiques.');
        if (v.phrase === v.password || v.phrase === v.old)
          throw Error('Choisis une nouvelle phrase différente du mot de passe.');
        const vault = await cryptoDM.rewrap(data, v.old, v.phrase);
        await manage(v.password, vault);
      },
      'Modifier',
    );
  page(
    'Messages privés',
    box('ShieldCheck', 'Clé déverrouillée', 'Ton empreinte personnelle', true) +
      fingerprint +
      scope +
      '<div class="mail-menu">' +
      item('change', 'KeyRound', 'Changer de phrase secrète') +
      item('lock', 'LockKeyhole', 'Verrouiller les messages privés') +
      '</div>',
    { change, lock: lockPrivate },
  );
}
