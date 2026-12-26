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
    tab();
    if (data) {
      render();
      KumoSettings.open('general');
    }
  });
  const tab = () => {
    if (!data) document.title = t('Kumo · Connexion');
  };
  tab();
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
  const donate = () => KumoDonate.open();
  // Un serveur neuf attend son propriétaire : afficher le champ du code et l'inscription.
  function setup(waiting) {
    $('#owner-choice').hidden = !waiting;
    $('#owner-choice').open = waiting;
    $('#cloud-owner').required = waiting;
    $('#owner-choice summary').textContent = 'Code du propriétaire';
    $('#cloud-owner').placeholder = 'Affiché par le serveur';
    if (waiting && !registering) $('#mode').click();
  }
  function chooseServer(current = '') {
    const { page, input, hint } = accountUi;
    page(
      'Serveur Kumo',
      hint('Indique l’adresse du serveur que tu partages avec tes amis.') +
        input('Adresse', 'url', 'text', current, 'autocomplete="url" spellcheck="false" placeholder="kumo.exemple.fr"'),
      {},
      async ({ url }) => {
        const result = await desktop.server(url);
        if (result.error) throw Error(result.error);
        dialog.close();
        await connect();
      },
      'Se connecter',
    );
  }
  async function connect() {
    if (desktop) {
      const { url } = await desktop.server();
      const button = $('#choose-server');
      button.hidden = false;
      button.textContent = url ? 'Changer de serveur' : 'Choisir le serveur';
      button.onclick = () => chooseServer(url);
      if (!url) {
        $('#location').textContent = 'Aucun serveur choisi';
        if (!document.querySelector('dialog[open]')) chooseServer();
        return;
      }
      $('#location').textContent = new URL(url).host;
    }
    try {
      const status = await KumoStore.account('mail-status');
      gate(status.maintenance === true);
      if (!status.maintenance) setup(status.setup === true);
    } catch {
      $('#location').textContent = 'Serveur injoignable';
    }
  }
  if (KumoStore.online) connect();
  return { start, donate, languageSettings };
})();
