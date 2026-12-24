'use strict';
const KumoAlpha = (() => {
  const t = KumoI18n.t;
  const languages = { fr: 'Français', en: 'English', es: 'Español', ru: 'Русский', zh: '中文', ja: '日本語' };
  const choices = () =>
    Object.entries(languages)
      .map(
        ([k, v]) =>
          '<option value="' + k + '" ' + (KumoI18n.code === k ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('');
  const languageSettings = () =>
    '<label class="alpha-locale"><span>' +
    t('Langue') +
    '</span><select data-alpha-locale>' +
    choices() +
    '</select></label>';
  const profile = (fields) => {
    const p = me();
    return {
      type: 'profile',
      name: p.name,
      avatar: p.avatar,
      status: p.status,
      activity: p.activity,
      ...fields,
    };
  };
  document.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-alpha-locale]')) return;
    const code = e.target.value;
    if (data && !(await commit(profile({ locale: code })))) return;
    KumoI18n.set(code);
    if (data) {
      render();
      KumoSettings.open('general');
    }
  });
  const brand = $('#gate .brand');
  brand.insertAdjacentHTML('beforeend', languageSettings());
  const maintenance = $('#alpha-pause');
  function gate(closed) {
    $('#gate').classList.toggle('alpha-closed', closed);
    maintenance.hidden = !closed;
    $('#owner-choice').hidden = !closed;
    $('#owner-choice').open = closed;
    $('#cloud-owner').required = closed;
    $('.access .signup').hidden = closed;
    $('#gate').classList.remove('alpha-access');
    $('#private-back').hidden = !closed;
  }
  $('#alpha-private').onclick = () => {
    $('#gate').classList.add('alpha-access');
    handle.focus();
  };
  auth.insertAdjacentHTML('afterend', '<button id="private-back" class="link" hidden>Retour</button>');
  $('#private-back').onclick = () => {
    auth.reset();
    $('#auth-error').textContent = '';
    $('#gate').classList.remove('alpha-access');
  };
  const welcomeLogo =
    '<div class="alpha-wink" aria-hidden="true"><img src="assets/kumo.svg" alt=""><i></i></div>';
  const nextButton = (label) => '<button class="primary wide" id="alpha-next">' + t(label) + '</button>';
  function wizard(step, lang = KumoI18n.code, pronouns = '') {
    const heading = ['Langue', 'Pronoms', 'Bienvenue sur Kumo'][step];
    const content = [
      '<div class="alpha-picks">' +
        Object.entries(languages)
          .map(
            ([code, text]) =>
              '<button data-locale="' +
              code +
              '" aria-pressed="' +
              (code === lang) +
              '">' +
              text +
              '</button>',
          )
          .join('') +
        '</div>',
      '<label class="alpha-pronouns">' +
        t('Facultatif') +
        '<input autocomplete="off" id="alpha-pro" maxlength="32" placeholder="elle / she / they" value="' +
        esc(pronouns) +
        '"></label>',
      '<p>' +
        t('Application créée par') +
        ' <a href="https://github.com/guestop89/Kumo" target="_blank" rel="noopener noreferrer">AzuRT ↗</a></p><p>' +
        t('Ajoute tes amis depuis l’onglet Amis. Ton serveur personnel est déjà prêt.') +
        '</p>',
    ][step];
    modal(
      'Kumo',
      '<section class="alpha-sheet" data-i18n>' +
        welcomeLogo +
        '<div class="alpha-progress">' +
        [0, 1, 2].map((n) => '<i class="' + (step >= n ? 'done' : '') + '"></i>').join('') +
        '</div><h2>' +
        t(heading) +
        '</h2>' +
        content +
        '<p class="error" id="form-error"></p>' +
        nextButton(step === 2 ? 'Commencer' : 'Continuer') +
        '</section>',
      'alpha-dialog',
    );
    dialog.querySelectorAll('[data-locale]').forEach(
      (btn) =>
        (btn.onclick = () => {
          lang = btn.dataset.locale;
          KumoI18n.set(lang);
          dialog
            .querySelectorAll('[data-locale]')
            .forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          $('#alpha-next').textContent = t('Continuer');
          $('.alpha-sheet h2').textContent = t(heading);
        }),
    );
    $('#alpha-next').onclick = async (e) => {
      if (step === 0) return wizard(1, lang, pronouns);
      if (step === 1) return wizard(2, lang, $('#alpha-pro').value.trim());
      e.target.disabled = true;
      if (!(await commit(profile({ langue: lang, locale: lang, pronouns, welcomed: true })))) {
        e.target.disabled = false;
        return;
      }
      dialog.close();
      render();
      if (KumoStore.online) openInvite();
    };
  }
  function start(state) {
    if (!state.people || state.needsEmail) return;
    if (languages[state.locale]) KumoI18n.set(state.locale);
    if (!state.welcomed) return wizard(0, KumoI18n.code, me().pronouns || '');
    if (KumoStore.online) openInvite();
  }
  async function forgot() {
    const { page, input, hint } = accountUi;
    const status = await KumoStore.account('mail-status');
    if (!status.links)
      return page(
        'Mot de passe oublié ?',
        hint('L’envoi de liens de récupération n’est pas encore disponible. Aucun e-mail n’a été envoyé.'),
      );
    page(
      'Mot de passe oublié ?',
      hint('Demande un lien de réinitialisation valable 15 minutes.') +
        input('Adresse e-mail', 'email', 'email', handle.value.includes('@') ? handle.value : ''),
      {},
      async (v) => {
        await KumoStore.account('reset-request', { email: KumoAccounts.email(v.email) });
        page(
          'Vérifie ta messagerie',
          hint('Si ce compte peut être récupéré, tu recevras un lien à usage unique.'),
        );
      },
      'Envoyer le lien',
    );
  }
  function reset(token) {
    const { page, input, hint } = accountUi;
    page(
      'Nouveau mot de passe',
      hint('Toutes les sessions seront fermées. La phrase secrète de tes messages privés reste la même.') +
        input('Mot de passe', 'password', 'password', '', 'autocomplete="new-password"') +
        input('Confirmation', 'confirm', 'password', '', 'autocomplete="new-password"'),
      {},
      async (v) => {
        if (v.confirm !== v.password) throw Error('Les mots de passe ne correspondent pas.');
        KumoAccounts.validatePassword(v.password);
        await KumoStore.account('reset-confirm', { token, password: v.password });
        page('Mot de passe modifié', hint('Tu peux te reconnecter avec ton nouveau mot de passe.'));
      },
      'Réinitialiser',
    );
  }
  function donate() {
    const { page, hint } = accountUi;
    const enabled = data.donationsEnabled;
    const balance =
      data.moderation && Number.isSafeInteger(data.donatedCents)
        ? '<p>Collecte brute · ' +
          (data.donatedCents / 100).toFixed(2) +
          ' €</p><a href="https://dashboard.stripe.com/balance" target="_blank" rel="noopener noreferrer">Solde et virements Stripe ↗</a>'
        : '';
    page(
      'Soutenir Kumo',
      '<section class="alpha-support"><b>♥</b><p>Un coup de pouce pour l’hébergement et le développement de Kumo.</p><div>' +
        ['1 €', '10 €', '50 €']
          .map((m, i) => '<span><strong>' + '♥'.repeat(i + 1) + '</strong>' + m + '</span>')
          .join('') +
        '</div>' +
        hint('Les cœurs apparaissent près de ton pseudo selon le total de tes dons en euros.') +
        balance +
        '</section>' +
        (enabled
          ? '<label class="field">Montant en euros<input name="amount" type="number" min="1" max="500" step="1" value="5" required></label>'
          : hint('Les dons ne sont pas ouverts pour le moment.')),
      {},
      enabled
        ? async (v) => {
            const { url } = await KumoStore.account('donate', { amount: Number(v.amount) * 100 });
            if (new URL(url).origin !== 'https://checkout.stripe.com') throw Error('Lien indisponible.');
            page(
              'Soutenir Kumo',
              '<a class="primary wide" rel="noopener noreferrer" target="_blank" href="' +
                esc(url) +
                '">Continuer sur Stripe ↗</a>',
            );
          }
        : null,
      'Préparer le don',
    );
  }
  if (KumoStore.online) {
    gate(true);
    const token = new URLSearchParams(location.hash.slice(1)).get('reset');
    if (token && !desktop) {
      history.replaceState(null, '', '/app');
      reset(token);
    }
    KumoStore.account('mail-status')
      .then((v) => {
        if (v.maintenance === false) gate(false);
      })
      .catch(() => {
        $('#location').textContent = 'Connexion indisponible';
      });
  }
  return { start, donate, languageSettings, forgot };
})();
