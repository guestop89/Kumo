'use strict';
// Dialogues de compte. Les secrets ne sont conservés que le temps de l'opération.
const accountUi = (() => {
  const hint = (text) => '<p class="hint">' + esc(text) + '</p>';
  const input = (label, name, type = 'text', value = '', opts = '') =>
    '<label class="field">' +
    esc(label) +
    '<input required type="' +
    type +
    '" name="' +
    name +
    '" value="' +
    esc(value) +
    '" maxlength="256" ' +
    opts +
    '></label>';
  const link = (name, label) =>
    '<button class="link" data-account="' + name + '" type="button">' + esc(label) + '</button>';
  const item = (name, glyph, label) =>
    '<button type="button" class="option" data-account="' +
    name +
    '">' +
    icon(glyph, 19) +
    esc(label) +
    '</button>';
  const box = (glyph, label, text, ok = false) =>
    '<div class="mail-banner ' +
    (ok ? 'confirmed' : '') +
    '">' +
    icon(glyph, 23) +
    '<div class="user-text"><strong class="cut">' +
    esc(label) +
    '</strong><small>' +
    esc(text) +
    '</small></div></div>';
  function page(title, body, actions = {}, submit = null, label = 'Continuer') {
    const form = submit ? '<form id="account-form" autocomplete="off">' : '';
    const buttons = submit
      ? '<div class="form-actions"><button type="button" class="secondary" data-act="close">Annuler</button><button type="submit" class="primary">' +
        esc(label) +
        '</button></div></form>'
      : '';
    modal(title, form + body + '<p class="error" id="form-error" role="alert"></p>' + buttons, 'mail-card');
    const error = $('#form-error');
    let busy = false;
    const run = async (target, fn) => {
      if (busy) return;
      busy = true;
      target.disabled = true;
      error.textContent = '';
      try {
        await fn();
      } catch (e) {
        error.textContent = e.message === 'Failed to fetch' ? 'Serveur inaccessible. Réessaie.' : e.message;
      } finally {
        target.disabled = false;
        busy = false;
      }
    };
    for (const node of dialog.querySelectorAll('[data-account]')) {
      node.onclick = () => run(node, actions[node.dataset.account]);
    }
    const f = $('#account-form');
    if (f)
      f.onsubmit = (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(f));
        run(f.querySelector('[type=submit]'), () => submit(values));
      };
  }
  return { hint, input, link, item, box, page };
})();

const emailFlow = (() => {
  const { hint, input, link, item, box, page } = accountUi;
  const call = KumoStore.account;
  const address = (value) =>
    input('Adresse e-mail', 'email', 'email', value, 'autocomplete="email" placeholder="toi@exemple.fr"');
  const current = () =>
    input('Mot de passe du compte', 'password', 'password', '', 'autocomplete="current-password"');
  const passwords = () =>
    input('Nouveau mot de passe', 'password', 'password', '', 'minlength="8" autocomplete="new-password"') +
    input('Confirmation', 'confirm', 'password', '', 'minlength="8" autocomplete="new-password"');
  const note = () =>
    hint(
      'Réinitialiser le mot de passe ferme tes sessions. La phrase secrète de tes messages privés reste la même.',
    );
  const check = (values) => {
    KumoAccounts.validatePassword(values.password);
    if (values.password !== values.confirm) throw Error('Les mots de passe ne correspondent pas.');
  };
  function challenge(email, send, submit, reset = false) {
    page(
      reset ? 'Nouveau mot de passe' : 'Vérifie ton adresse',
      box(
        'Inbox',
        email,
        reset
          ? 'Si cette adresse est vérifiée, tu recevras un code valable 10 minutes.'
          : 'Un code à six chiffres a été envoyé. Il expire dans 10 minutes.',
      ) +
        input(
          'Code de vérification',
          'code',
          'text',
          '',
          'pattern="[0-9]{6}" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" class="code"',
        ) +
        link('resend', 'Renvoyer le code') +
        (reset ? passwords() + note() : ''),
      {
        resend: async () => {
          await send();
          const n = $('[data-account=resend]');
          if (n) n.textContent = 'Nouvelle demande effectuée';
        },
      },
      submit,
      reset ? 'Réinitialiser' : 'Confirmer',
    );
  }
  async function register(input) {
    const { email, name } = input;
    const send = () => call('registration-code', { email, name });
    await send();
    challenge(email, send, async ({ code }) => {
      const next = await KumoStore.login('register', { ...input, code });
      dialog.close();
      auth.reset();
      enter(next);
      KumoAlpha.start(next);
    });
  }
  function recovered(identity) {
    auth.reset();
    handle.value = identity;
    page(
      'Mot de passe modifié',
      box('ShieldCheck', 'Compte récupéré', 'Connecte-toi avec ton nouveau mot de passe.', true) +
        hint('Ta clé de secours précédente est désactivée. Pense à en créer une nouvelle.') +
        '<button class="primary wide" data-act="close">Se connecter</button>',
    );
  }
  function backup(enabled) {
    page(
      'Utiliser une clé de secours',
      hint(
        enabled
          ? 'Utilise la clé créée dans les paramètres de ton compte.'
          : 'Ce serveur n’envoie pas encore d’e-mails. Utilise la clé de secours reçue à l’inscription ou créée dans tes paramètres. Sans clé, vérifie si une autre session est encore ouverte.',
      ) +
        input('E-mail ou pseudo', 'name', 'text', handle.value, 'autocomplete="username"') +
        input('Clé à usage unique', 'key', 'password', '', 'placeholder="8 groupes de 4 caractères"') +
        passwords() +
        note() +
        (enabled ? link('mail', 'Recevoir un code par e-mail') : ''),
      { mail: forgot },
      async (v) => {
        check(v);
        await call('reset-key', { name: v.name, key: v.key, password: v.password });
        recovered(v.name);
      },
      'Réinitialiser',
    );
  }
  async function forgot() {
    if (KumoStore.online) return KumoAlpha.forgot();
    if (!(await call('mail-status')).enabled) return backup(false);
    page(
      'Mot de passe oublié',
      hint('Entre l’adresse vérifiée de ton compte pour y recevoir un code.') +
        address(handle.value.includes('@') ? handle.value : '') +
        link('key', 'Utiliser une clé de secours'),
      { key: () => backup(true) },
      async (v) => {
        const email = KumoAccounts.email(v.email);
        const send = () => call('reset-request', { email });
        await send();
        challenge(
          email,
          send,
          async (values) => {
            check(values);
            await call('reset-confirm', { email, code: values.code, password: values.password });
            recovered(email);
          },
          true,
        );
      },
      'Envoyer un code',
    );
  }
  function change(enabled, required = false) {
    page(
      required ? 'Adresse e-mail obligatoire' : 'Adresse e-mail',
      hint(
        enabled
          ? 'Confirme ton mot de passe pour recevoir un code à cette adresse.'
          : 'Cette adresse servira à te connecter. La vérification nécessite un serveur d’envoi configuré.',
      ) +
        address(required ? '' : data.account.email) +
        current(),
      {},
      async (v) => {
        const email = KumoAccounts.email(v.email);
        const save = async ({ code } = {}) => {
          const res = await call('email-change', { ...v, email, code });
          if (required) {
            const next = await KumoStore.login('state');
            dialog.close();
            enter(next);
            KumoAlpha.start(next);
            return;
          }
          data.account = res.account;
          await settings();
        };
        if (!enabled) return save();
        const send = () => call('email-code', { ...v, email });
        await send();
        challenge(email, send, save);
      },
      enabled ? 'Envoyer un code' : 'Enregistrer',
    );
  }
  function createKey() {
    page(
      'Clé de secours',
      hint(
        'Cette clé à usage unique permet de changer ton mot de passe sans e-mail. Une nouvelle clé invalide la précédente. Elle ne déverrouille pas les messages privés.',
      ) + current(),
      {},
      async (v) => {
        const { key, account } = await call('recovery-key', v);
        data.account = account;
        page(
          'Garde cette clé en lieu sûr',
          hint(
            'Elle ne sera affichée qu’une fois. Conserve-la dans ton gestionnaire de mots de passe et ne la partage jamais.',
          ) +
            '<code class="key">' +
            esc(key) +
            '</code><div class="mail-menu">' +
            item('copy', 'Copy', 'Copier la clé') +
            '</div><button class="primary wide" data-act="close">J’ai sauvegardé ma clé</button>',
          {
            copy: async () => {
              try {
                await navigator.clipboard.writeText(key);
                $('[data-account=copy]').textContent = 'Clé copiée';
              } catch {
                throw Error('Sélectionne la clé pour la copier manuellement.');
              }
            },
          },
        );
      },
      'Créer la clé',
    );
  }
  async function smtp() {
    const config = await desktop.smtp('info');
    if (config.source === 'env')
      return page(
        'Serveur d’envoi',
        hint(config.error || 'L’envoi est configuré par les variables d’environnement de Kumo.'),
      );
    const remove = async () => {
      page(
        'Désactiver les e-mails ?',
        hint(
          'Cela supprime la configuration SMTP de cet ordinateur. Les codes par e-mail seront indisponibles pour tous les comptes.',
        ),
        {},
        async () => {
          const result = await desktop.smtp('remove');
          if (result.error) throw Error(result.error);
          await settings();
        },
        'Désactiver',
      );
    };
    page(
      'Serveur d’envoi',
      hint('Cette boîte enverra les codes de tous les utilisateurs de ton serveur Kumo.') +
        (config.error ? hint(config.error) : '') +
        '<div class="smtp-host">' +
        input('Serveur SMTP', 'host', 'text', config.host || 'smtp.gmail.com') +
        '<label class="field">Port<select name="port"><option>465</option><option ' +
        (config.port === 587 ? 'selected' : '') +
        '>587</option></select></label></div>' +
        input('Adresse d’envoi', 'from', 'email', config.from || data.account.email) +
        '<label class="field">Identifiant SMTP<input name="user" maxlength="256" value="' +
        esc(config.user || '') +
        '" placeholder="Par défaut, l’adresse d’envoi"></label>' +
        input('Mot de passe d’application', 'pass', 'password', '', 'autocomplete="off"') +
        '<p class="hint">Pour Gmail, utilise un <a href="https://support.google.com/accounts/answer/185833?hl=fr" target="_blank" rel="noopener noreferrer">mot de passe d’application</a>.</p>' +
        hint(
          config.encrypted
            ? 'Le trousseau du système protège le mot de passe enregistré.'
            : 'Trousseau sécurisé indisponible. Ce réglage sera perdu à la fermeture de Kumo.',
        ) +
        (config.enabled || config.error ? link('remove', 'Désactiver l’envoi') : ''),
      { remove },
      async (v) => {
        const result = await desktop.smtp('save', v);
        if (result.error) throw Error(result.error);
        await settings();
      },
      'Tester et activer',
    );
  }
  async function settings() {
    const { enabled } = await call('mail-status');
    const { email, verified, hasRecovery } = data.account;
    const owner = desktop && !KumoStore.online && !!data.moderation;
    page(
      'E-mail et sécurité',
      box(
        verified ? 'MailCheck' : 'Mail',
        email || 'Adresse non renseignée',
        verified ? 'Adresse vérifiée' : email ? 'Adresse non vérifiée' : 'Connexion par pseudo',
        verified,
      ) +
        hint(
          KumoStore.online
            ? 'Le lien de récupération est envoyé à cette adresse si le service d’envoi est actif.'
            : enabled
              ? 'Les codes par e-mail sont disponibles pour les adresses vérifiées.'
              : 'Envoi d’e-mails désactivé. Crée une clé de secours pour pouvoir récupérer ton compte.',
        ) +
        '<div class="mail-menu">' +
        (verified && !enabled
          ? ''
          : item(
              'change',
              'MailPlus',
              !email
                ? 'Ajouter une adresse'
                : enabled && !verified
                  ? 'Vérifier ou modifier l’adresse'
                  : 'Modifier l’adresse',
            )) +
        (KumoStore.online
          ? ''
          : item('key', 'KeyRound', (hasRecovery ? 'Renouveler' : 'Créer') + ' une clé de secours')) +
        (owner
          ? item('smtp', 'Settings', enabled ? 'Gérer le serveur d’envoi' : 'Configurer l’envoi d’e-mails')
          : '') +
        '</div>' +
        link('back', 'Retour au profil'),
      { change: () => change(enabled), key: createKey, smtp, back: editProfile },
    );
  }
  async function complete() {
    change((await call('mail-status')).enabled, true);
  }
  return { register, settings, forgot, complete };
})();
const registrationCode = emailFlow.register,
  emailSettings = emailFlow.settings;
$('#forgot').onclick = () =>
  emailFlow.forgot().catch((e) => {
    $('#auth-error').textContent = e.message;
  });
dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.replaceChildren();
});
