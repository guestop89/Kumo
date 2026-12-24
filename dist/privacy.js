'use strict';
function privacyButton() {
  const s = cryptoDM.status(cid);
  return button(
    'dm-info',
    s.plain || s.ask ? 'MessagesSquare' : s.ready ? 'ShieldCheck' : 'LockKeyhole',
    s.plain ? 'Mode sans chiffrement · Modifier' : s.ready ? 'Chiffrement de bout en bout' : s.reason,
    '',
    s.ready && !s.plain ? 'dm-protected' : '',
  );
}
function privacyBar(other) {
  const bar = $('#dm-lock'),
    form = $('#composer');
  const s = other && cryptoDM.status(cid);
  form.hidden = !!s && !s.ready;
  bar.hidden = !s || (s.ready && !s.plain && !s.requestId);
  bar.classList.toggle('dm-plain', !!s?.plain);
  if (bar.hidden) return bar.replaceChildren();
  const waiting = s.requestId && s.requestedBy === who;
  const title = s.requestId
    ? waiting
      ? 'Mode sans chiffrement proposé. En attente de ton ami.'
      : 'Ton ami propose de discuter sans chiffrement.'
    : s.plain && s.ready
      ? 'Sans chiffrement de bout en bout · Le serveur peut lire ce fil.'
      : s.reason;
  const label =
    s.requestId || s.ask
      ? 'Choisir'
      : s.plain
        ? 'Modifier'
        : s.setup
          ? 'Configurer'
          : s.locked
            ? 'Déverrouiller'
            : 'Détails';
  bar.innerHTML =
    icon(s.plain ? 'AlertCircle' : 'LockKeyhole', 20) +
    '<div>' +
    esc(title) +
    '</div><button class="primary compact" data-act="dm-info">' +
    label +
    '</button>';
}

// La décision porte sur les prochains envois. L’histoire du fil reste inchangée.
function conversationChoice(channel) {
  const { hint, item, page, box } = accountUi;
  const s = cryptoDM.status(channel);
  const ownRequest = s.requestId && s.requestedBy === who;
  const pending = s.requestId && !ownRequest;
  const encrypted = !s.ask && !s.plain;
  const choose = async (choice) => {
    if (channel !== cid) throw Error('Rouvre cette conversation.');
    if (choice === 'confirm') {
      cryptoDM.confirmPlain(channel, s.plainId);
    } else {
      if (!(await commit({ type: 'dm-choice', channel, choice, requestId: s.requestId }))) return;
      // Depuis un fil chiffré, confirmer une seconde fois après la réponse
      // pour ne jamais envoyer en clair un brouillon rédigé pendant l’attente.
      if (choice === 'request' && s.ask) cryptoDM.confirmPlain(channel, cryptoDM.status(channel).requestId);
      if (choice === 'agree') cryptoDM.confirmPlain(channel, s.requestId);
    }
    dialog.close();
    if (channel !== cid) return;
    render();
    if (choice === 'encrypted' && !cryptoDM.status(channel).ready) return privateSettings(channel, true);
    if (cryptoDM.status(channel).ready) draft.focus();
  };
  return page(
    'Chiffrement de bout en bout ?',
    box(
      encrypted ? 'ShieldCheck' : 'MessagesSquare',
      encrypted ? 'Mode chiffré' : s.plain ? 'Mode sans chiffrement' : 'À toi de choisir',
      'Chacun peut activer le chiffrement à tout moment. Les anciens messages gardent leur protection.',
      encrypted,
    ) +
      hint(
        'Avec le chiffrement, chacun utilise sa propre phrase secrète. Sans lui, Kumo peut lire les textes et images. Ce mode exige votre accord à tous les deux.',
      ) +
      (s.requestId
        ? hint(
            ownRequest
              ? 'Proposition envoyée. Ton ami doit aussi donner son accord.'
              : 'Ton ami propose de continuer sans chiffrement.',
          )
        : '') +
      '<div class="mail-menu">' +
      (encrypted && !s.requestId
        ? item('keys', 'ShieldCheck', s.locked ? 'Configurer mes clés' : 'Vérifier mes clés')
        : item('yes', 'ShieldCheck', encrypted ? 'Rester en mode chiffré' : 'Oui, chiffrer les messages')) +
      (ownRequest
        ? item('cancel', 'X', 'Annuler la proposition')
        : pending
          ? item('agree', 'MessagesSquare', 'Accepter le mode sans chiffrement')
          : !s.plain
            ? item('request', 'MessagesSquare', 'Non, proposer le mode sans chiffrement')
            : !s.ready
              ? item('confirm', 'MessagesSquare', 'Continuer sans chiffrement sur cet appareil')
              : '') +
      (s.plain && data.vault ? item('vault', 'LockKeyhole', 'Accéder aux anciens messages chiffrés') : '') +
      '</div>',
    {
      yes: () => choose('encrypted'),
      request: () => choose('request'),
      cancel: () => choose('cancel'),
      agree: () => choose('agree'),
      confirm: () => choose('confirm'),
      keys: () => privateSettings(channel, true),
      vault: () => privateSettings(),
    },
  );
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
function privateSettings(channel, keysOnly = false) {
  if (channel && !keysOnly) return conversationChoice(channel);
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
    'En mode chiffré, seuls les textes et images des nouveaux messages privés sont chiffrés de bout en bout. Le serveur voit les participants, les horaires et les réactions. Les groupes et salons restent lisibles par le serveur.',
  );
  const password = () =>
    input('Mot de passe du compte', 'password', 'password', '', 'autocomplete="current-password"');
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
        notify(vault ? 'Clés de chiffrement créées.' : 'Messages privés déverrouillés.');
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
