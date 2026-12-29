'use strict';
const KumoSettings = (() => {
  const pane = $('#settings'),
    lang = KumoCommunity.languages;
  const languages = (active) =>
    Object.entries(lang)
      .map(
        ([v, n]) =>
          `<option value="${v}" ${v === active ? 'selected' : ''}>${esc(n)} · ${v.toUpperCase()}</option>`,
      )
      .join('');
  const tag = (id) => 'K-' + String(id).padStart(6, '0');
  const pages = [
    ['general', 'House', 'Général', 'Compte'],
    ['personnaliser', 'UserRoundPen', 'Profil'],
    ['security', 'LockKeyhole', 'Sécurité'],
    ['privacy', 'ShieldCheck', 'Confidentialité'],
    ['look', 'Palette', 'Apparence', 'Application'],
    ['messages', 'MessagesSquare', 'Messagerie'],
    ['alerts', 'Bell', 'Notifications'],
    ['sound', 'AudioLines', 'Voix et son'],
    ['access', 'Eye', 'Accessibilité'],
    ['keys', 'PanelLeft', 'Raccourcis'],
    ['special', 'PawPrint', 'Spécial'],
    ['release', 'RefreshCw', 'Mises à jour'],
  ];
  let section = 'general',
    draftMedia = {},
    dirty = false,
    photoIds = new Map(),
    seq = 0;
  const tone = () => KumoSounds.play('message');
  function sync() {
    if (!data?.settings) return;
    const gallery = document.querySelector('.pf-gallery[open]');
    if (gallery && !pane.open && !dialog.open) gallery.close();
    if (data.badgeClock && data.badgeClock !== lastBadgeClock) {
      lastBadgeClock = data.badgeClock;
      clockOrigin = performance.now();
    }
    const cfg = data.settings;
    for (const k of ['compact', 'contrast', 'largeText', 'reducedMotion'])
      document.body.classList.toggle('opt-' + k, cfg[k]);
    Voice.config = cfg;
    KumoLayout.sync();
    KumoProfile.sync();
    $('.send').title = cfg.enterSend ? 'Envoyer (Entrée)' : 'Envoyer (Ctrl + Entrée)';
    Voice.setVolume(cfg.volume);
    const next = new Map(data.people.filter((p) => p.photo).map((p) => [p.id, p.photo]));
    for (const [id, url] of next)
      if (photoIds.get(id) !== url)
        document.documentElement.style.setProperty('--photo-' + id, 'url("' + url + '")');
    for (const id of photoIds.keys())
      if (!next.has(id)) document.documentElement.style.removeProperty('--photo-' + id);
    photoIds = next;
  }
  const ageInfo = KumoBadges.ageInfo;
  let lastBadgeClock = 0,
    clockOrigin = 0;
  const hostNow = () => (lastBadgeClock ? lastBadgeClock + performance.now() - clockOrigin : Date.now());
  const collection = (p) => KumoBadges.catalog(p, data?.ogStart, lang, hostNow());
  const hearts = (p) =>
    p.hearts > 0
      ? '<sup class="pf-hearts" title="' + esc(T('Soutien à Kumo')) + '" aria-label="' + esc(T('Soutien à Kumo')) + '">' +
        '♥'.repeat(Math.min(p.hearts, 3)) +
        '</sup>'
      : '';
  const statusOptions = (p) =>
    Object.entries(statuses)
      .filter(([v]) => v !== 'work' || p.admin)
      .map(([v, n]) => [v, v === 'offline' ? 'Invisible' : n]);
  const obtained = (b) =>
    b.at
      ? KumoBadges.t('Obtenu le {date}', { date: KumoBadges.stamp(b.at) })
      : KumoBadges.t(b.owned ? 'Obtenu' : 'À débloquer');
  // Les badges mis en avant d'abord, puis du plus rare au plus courant.
  const rarities = ['Commun', 'Rare', 'Épique', 'Légendaire', 'Unique'];
  function ranked(p) {
    const first = KumoPrestige.starred(p),
      place = (b) => (first.includes(b.id) ? first.indexOf(b.id) - 100 : -KumoArt.rarity(b.id));
    return collection(p)
      .filter((b) => b.owned)
      .sort((a, b) => place(a) - place(b));
  }
  function badges(p) {
    return (
      '<div class="pr-badges">' +
      ranked(p)
        .map((b) => KumoProgress.round(b, p.id))
        .join('') +
      '</div>'
    );
  }
  function gallery(p, first) {
    const list = collection(p).sort((a, b) => b.owned - a.owned || KumoArt.rarity(b.id) - KumoArt.rarity(a.id)),
      unlocked = list.filter((b) => b.owned).length;
    const modal = document.createElement('dialog');
    modal.className = 'pf-gallery';
    modal.dataset.langue = p.langue || '';
    modal.setAttribute('aria-labelledby', 'pf-gallery-title');
    modal.innerHTML = `<div class="modal-head"><div><small class="st-caption">${esc(p.name)} · ${unlocked} / ${list.length}</small>
      <h2 id="pf-gallery-title">${KumoBadges.t('Collection de badges')}</h2></div>
      <button type="button" class="icon" aria-label="${esc(T('Fermer'))}">${icon('X', 20)}</button></div>
      <progress value="${unlocked}" max="${list.length}" aria-label="${esc(KumoBadges.t('Badges obtenus'))}"></progress>
      <div class="pf-timer" role="timer"></div>
      <div class="pf-showcase">
        <div class="pf-award" aria-live="polite"></div>
        <div class="pf-shelf">${list
          .map(
            (b, i) =>
              `<button type="button" data-achievement="${b.id}" style="--delay:${Math.min(i, 9) * 28}ms" class="pf-r${KumoArt.rarity(b.id)} ${b.owned ? '' : 'locked'}">
            <span>${KumoArt.badge(b, 40)}</span>${esc(b.name)}
            ${b.owned ? '' : '<i aria-label="' + esc(KumoBadges.t('À débloquer')) + '">' + icon('LockKeyhole', 13) + '</i>'}</button>`,
          )
          .join('')}</div>
      </div>`;
    function select(id) {
      const badge = list.find((b) => b.id === id) || list[0];
      for (const button of modal.querySelectorAll('[data-achievement]'))
        button.setAttribute('aria-pressed', String(button.dataset.achievement === badge.id));
      modal.querySelector('.pf-award').innerHTML = `<article class="${badge.owned ? '' : 'locked'}">
        <div class="pf-medal">${KumoArt.badge(badge, 96)}</div>
        <h3>${esc(badge.name)}</h3><span class="pf-rarete pf-r${KumoArt.rarity(badge.id)}">${esc(T(rarities[KumoArt.rarity(badge.id) - 1]))}</span>
        <p>${esc(badge.text)}</p>
        ${badge.owned || !badge.how ? '' : `<p>${esc(badge.how)}</p>`}
        ${badge.progress == null ? '' : `<progress value="${badge.progress}" max="1" aria-label="${esc(T('Progression'))}"></progress><p>${esc(badge.detail)}</p>`}
        ${badge.owned && p.id === who ? `<button type="button" class="secondary" data-star="${badge.id}" aria-pressed="${KumoPrestige.starred(me()).includes(badge.id)}">${icon('Star', 16)}${esc(T(KumoPrestige.starred(me()).includes(badge.id) ? 'Ne plus mettre en avant' : 'Mettre en avant'))}</button>` : ''}
        <strong>${icon(badge.owned ? 'CircleCheck' : 'LockKeyhole', 16)}${esc(obtained(badge))}</strong>
      </article>`;
    }
    modal.onclick = (event) => {
      const star = event.target.closest('[data-star]');
      if (star) {
        star.disabled = true;
        KumoPrestige.star(star.dataset.star)
          .then(() => select(star.dataset.star))
          .catch((error) => {
            star.disabled = false;
            notify(KumoI18n.message(error.message));
          });
        return;
      }
      const item = event.target.closest('[data-achievement]');
      if (item) {
        select(item.dataset.achievement);
        if (matchMedia('(max-width: 670px)').matches) modal.scrollTop = 0;
      }
      if (event.target.closest('.modal-head button')) modal.close();
      if (event.target === modal) {
        const r = modal.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          modal.close();
      }
    };
    const timer = modal.querySelector('.pf-timer');
    const tick = () => {
      timer.textContent = KumoBadges.windowOG(data?.ogStart, hostNow()).text;
    };
    tick();
    const update = setInterval(tick, 1000);
    modal.onclose = () => {
      clearInterval(update);
      modal.remove();
    };
    document.body.append(modal);
    select(first);
    modal.showModal();
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery]');
    if (!button || !data) return;
    const p = person(Number(button.dataset.owner));
    if (p) gallery(p, button.dataset.gallery);
  });
  const action = (key, title, glyph, cls = 'secondary', more = '') =>
    `<button type="button" class="${cls}" data-pref="${key}" ${more}>${glyph ? icon(glyph, 17) : ''}${esc(title)}</button>`;
  function banner(p) {
    const x = p.bannerX ?? 50,
      y = p.bannerY ?? 50;
    return `<div class="pf-wall" style="--tint:${p.tint || p.color};--second:${p.accent || p.color}">${p.banner ? '<img alt="" src="' + esc(p.banner) + '" style="object-position:' + x + '% ' + y + '%;transform-origin:' + x + '% ' + y + '%;transform:scale(' + (p.bannerZoom || 100) / 100 + ')">' : ''}</div>`;
  }
  async function copy(el) {
    const value = tag(el.dataset.user);
    try {
      await navigator.clipboard.writeText(value);
      el.innerHTML = icon('Check', 14) + ' ' + esc(T('Copié'));
      setTimeout(() => {
        el.innerHTML = value + ' ' + icon('Copy', 13);
      }, 1600);
    } catch {
      window.getSelection().selectAllChildren(el);
    }
  }
  // Outils réutilisés par la page de profil (profile.js).
  const kit = {
    banner,
    badges,
    hearts,
    tag,
    statusOptions,
    copy: (id) =>
      navigator.clipboard.writeText(tag(id)).then(
        () => true,
        () => false,
      ),
    manage(id) {
      pane.close();
      KumoFounder.member(id);
    },
  };
  const card = (p) => KumoProfile.open(p);
  const intro = (t) => `<p class="st-intro">${esc(t)}</p>`;
  const group = (title, body) =>
    `<section class="st-section">${title ? '<h3>' + esc(title) + '</h3>' : ''}<div class="st-set">${body}</div></section>`;
  const description = (title, desc) =>
    `<span class="st-desc"><strong>${esc(title)}</strong>${desc ? '<small>' + esc(desc) + '</small>' : ''}</span>`;
  const link = (key, title, desc, glyph) =>
    `<button class="st-row st-link" data-pref="${key}" type="button">${glyph ? icon(glyph, 20) : ''}${description(title, desc)}${icon('ChevronRight', 18)}</button>`;
  const toggle = (key, title, desc) =>
    `<label class="st-row">${description(title, desc)}<input type="checkbox" role="switch" data-switch="${key}" ${data.settings[key] ? 'checked' : ''}></label>`;
  function navigation() {
    return (
      '<button type="button" data-pref="donate" class="pf-support"><span aria-hidden="true">♥</span>Soutenir Kumo</button>' +
      pages
        .map(
          ([id, g, n, cat]) =>
            (cat ? '<small>' + cat + '</small>' : '') +
            `<button type="button" data-page="${id}" aria-current="${section === id ? 'page' : 'false'}">${icon(g, 18)}${n}</button>`,
        )
        .join('')
    );
  }
  function open(id = 'general') {
    if (!data?.settings) return;
    if (!pane.open) {
      pane.innerHTML = `<aside class="st-side"><div class="st-brand"><img src="${esc(document.querySelector('link[rel=icon]').getAttribute('href'))}" alt="">Paramètres</div><nav></nav>
      <button type="button" data-act="logout" class="st-logout">${icon('LogOut', 17)}Se déconnecter</button></aside>
      <div class="st-body"><header><h2></h2><span id="st-feedback" role="status"></span>${action('close', '', 'X', 'icon', 'aria-label="' + esc(T('Fermer')) + '"')}</header><div class="st-inner scroll"></div></div>`;
      pane.showModal();
    }
    goPage(id);
  }
  function goPage(id) {
    section = id;
    seq++;
    dirty = false;
    pane.querySelector('nav').innerHTML = navigation();
    pane.querySelector('[aria-current=page]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    pane.querySelector('header h2').textContent = pages.find((p) => p[0] === id)[2];
    const el = pane.querySelector('.st-inner');
    el.innerHTML = content(id);
    el.scrollTop = 0;
    feedback('');
    if (id === 'personnaliser') profileEditor();
    if (id === 'sound') KumoVoiceQuality.bind(pane);
    if (id === 'special') KumoSpecial.bind(pane);
  }
  let feedbackTimer;
  function feedback(t, error = false) {
    const n = $('#st-feedback');
    if (!n) return;
    n.textContent = T(t);
    n.classList.toggle('st-error', error);
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      if (n.isConnected) n.textContent = '';
    }, 4000);
  }
  function content(id) {
    const p = me(),
      a = data.account;
    switch (id) {
      case 'general':
        return (
          `<div class="st-summary">${banner(p)}
        <div>${face(p, 66, true)}<div class="st-desc"><strong>${esc(p.name)}${hearts(p)}</strong><button class="pf-copy" data-pref="copy" data-user="${p.id}">${tag(p.id)} ${icon('Copy', 14)}</button></div>
        ${action('edit', 'Modifier le profil', 'Pencil', 'secondary compact')}</div>${badges(p)}</div>` +
          (typeof KumoAlpha !== 'undefined' && KumoAlpha.languageSettings
            ? KumoAlpha.languageSettings()
            : '') +
          KumoBureau.setting(group) +
          group(
            'Mon compte',
            link(
              'mail',
              'Adresse e-mail',
              TR(a.verified ? '{email} · vérifiée' : '{email} · non vérifiée', { email: a.email }),
              'Mail',
            ) +
              link('privacy', 'Confidentialité', 'Demandes, activité et comptes bloqués', 'Shield') +
              link(
                'security',
                'Sécurité',
                a.hasRecovery ? 'Clé de secours créée' : 'Créer une clé de secours',
                'LockKeyhole',
              ),
          ) +
          group(
            'Ce serveur',
            link('spaces', 'Mes serveurs', 'Créer ou rejoindre un espace avec tes amis', 'Compass') +
              (desktop && !KumoStore.online && !!data.moderation
                ? link(
                    'network',
                    'Partage sur le réseau local',
                    'Inviter une personne sur le même réseau',
                    'RadioTower',
                  )
                : '') +
              (KumoFounder.allowed()
                ? link(
                    'admin',
                    data.moderation ? 'Panneau du fondateur' : 'Modération',
                    '',
                    data.moderation ? 'Crown' : 'ShieldCheck',
                  )
                : ''),
          ) +
          `<button type="button" data-act="logout" class="st-disconnect">${icon('LogOut', 16)} Se déconnecter</button>`
        );
      case 'personnaliser':
        return editorForm(p);
      case 'security':
        return (
          intro('Ton mot de passe protège ton compte et tes messages privés. Il ne quitte jamais cet appareil.') +
          group(
            'Connexion',
            link(
              'mail',
              'E-mail et clé de secours',
              a.email,
              'MailCheck',
            ) +
              link(
                'password',
                'Changer le mot de passe',
                'Ferme les autres sessions et invalide la clé de secours',
                'KeyRound',
              ) +
              link(
                'sessions',
                'Fermer les autres sessions',
                'Conserver uniquement cette connexion',
                'Monitor',
              ),
          ) +
          group(
            'Messages privés',
            link(
              'vault',
              'Chiffrement de bout en bout',
              cryptoDM.status().setup
                ? 'Activer avec mon mot de passe'
                : cryptoDM.status().locked
                  ? 'Déverrouiller mes messages'
                  : 'Actif · rien à gérer',
              'ShieldCheck',
            ),
          )
        );
      case 'privacy':
        return (
          KumoDehors.accounts(group) +
          group(
            'Qui peut me contacter ?',
            toggle(
              'friendRequests',
              'Recevoir des demandes d’amis',
              'Tes amis actuels peuvent toujours t’écrire.',
            ) +
              link(
                'blocked',
                'Comptes bloqués',
                TR('{n} compte(s) · Gérer la liste', { n: data.settings.blocked.length }),
                'UserRoundMinus',
              ),
          ) +
          group(
            'Visibilité',
            toggle('showOnline', 'Afficher ma présence', 'Désactive pour apparaître hors ligne.') +
              toggle(
                'shareActivity',
                'Afficher mon activité',
                data.activityAllowed === false
                  ? 'Le partage est actuellement bloqué par l’administration.'
                  : 'Afficher mon statut et autoriser le partage en direct avec mes amis depuis Activité.',
              ) +
              toggle(
                'typing',
                'Afficher quand j’écris',
                'Envoyer un indicateur de saisie pendant la rédaction.',
              ),
          )
        );
      case 'look':
        return (
          `<button type="button" data-pref="themes" class="st-scene"><span>${icon('Palette', 21)} Choisir un thème</span></button>` +
          group('Navigation sur cet appareil', KumoLayout.choices()) +
          group('Fond des discussions', KumoLayout.wallpaper()) +
          group(
            'Interface',
            toggle('compact', 'Messages compacts', 'Rapprocher les messages et réduire les avatars.') +
              toggle('clock24', 'Format 24 heures', 'Exemple · 16:30'),
          )
        );
      case 'messages':
        return (
          group(
            'Écriture',
            toggle(
              'enterSend',
              'Envoyer avec Entrée',
              'Désactive pour utiliser Ctrl + Entrée. Maj + Entrée ajoute une ligne.',
            ),
          ) +
          group(
            'Contenu',
            toggle('showPictures', 'Afficher les images', 'Sinon, un clic ouvre la pièce jointe.') +
              toggle('showReactions', 'Afficher les réactions', 'Masquer les compteurs sous les messages.'),
          )
        );
      case 'alerts':
        return (
          group(
            'Notifications système',
            KumoAlerts.setting(description) +
              KumoDehors.alertSetting() +
              toggle(
                'systemContent',
                'Afficher le contenu',
                'Sinon, seul l’expéditeur apparaît. Dans le petit message de Kumo, le texte se cache pendant un partage d’écran.',
              ),
          ) +
          group(
            'Dans Kumo',
            toggle('notifications', 'Nouveaux messages', 'Bannière dans Kumo pour les autres discussions.') +
              toggle(
                'previews',
                'Aperçus des salons',
                'Le contenu des messages privés chiffrés reste masqué.',
              ) +
              toggle('friendAlerts', 'Demandes d’amis', 'Afficher les nouvelles demandes.') +
              toggle('sounds', 'Son des messages', 'Jouer une tonalité à chaque notification de message.') +
              link('tone', 'Écouter le son', '', 'Volume2'),
          ) +
          KumoNotif.setting(group) +
          intro(
            'Le statut Ne pas déranger et les conversations mises en sourdine coupent les alertes de message.',
          )
        );
      case 'sound':
        return (
          group(
            'Écoute',
            `<label class="st-row">${description('Volume des participants', 'Le réglage s’applique aussi à l’appel en cours.')}<input type="range" min="0" max="100" value="${data.settings.volume}" id="st-volume"><output>${data.settings.volume}%</output></label>`,
          ) +
          KumoVoiceQuality.view() +
          group(
            'Pendant un appel',
            toggle('callSounds', 'Sons d’appel', 'Micro, sourdine, arrivées et départs.') +
              toggle('callEffects', 'Effets visuels', 'Une onde brève sur les boutons et une bannière d’arrivée.') +
              KumoSounds.setting(description) +
              KumoBureau.shareSetting(),
          ) +
          KumoDehors.gameSetting(group) +
          group(
            'Au prochain appel',
            toggle('muteJoin', 'Rejoindre avec le micro coupé') +
              toggle('echo', 'Annulation de l’écho') +
              toggle('gain', 'Ajustement automatique du micro'),
          ) +
          intro('Le traitement audio dépend des fonctions prises en charge par ton appareil.')
        );
      case 'access':
        return group(
          'Lecture et mouvement',
          toggle('largeText', 'Texte plus grand', 'Agrandir les textes de l’interface et du chat.') +
            toggle(
              'contrast',
              'Contraste renforcé',
              'Accentuer les textes secondaires et retirer les fonds du chat.',
            ) +
            toggle(
              'reducedMotion',
              'Réduire les animations',
              'Désactiver les transitions et le défilement animé.',
            ) +
            KumoVivant.setting(description),
        );
      case 'keys':
        return KumoShortcuts.settings(description) + KumoBureau.keySetting(group) + group(
          'Touches fixes',
          [
            ['Échap', 'Fermer ou annuler'],
            ['↑', 'Modifier mon dernier message'],
            ['Maj + Entrée', 'Insérer une ligne'],
            ['Ctrl + Entrée', 'Envoyer un message'],
            ...(desktop
              ? [
                  ['Ctrl + N', 'Nouvelle fenêtre'],
                  ['Ctrl + W', 'Fermer la fenêtre'],
                  ['Ctrl + Q', 'Quitter Kumo'],
                ]
              : []),
          ]
            .map(([k, t]) => `<div class="st-row">${description(t)}<kbd>${esc(T(k))}</kbd></div>`)
            .join(''),
        );
      case 'special':
        return KumoSpecial.page();
      case 'release':
        return (
          group(
            'Kumo ' + currentRelease,
            link(
              'update',
              'Vérifier les mises à jour',
              desktop ? 'Canal de mises à jour signées' : 'Version du site',
              'RefreshCw',
            ),
          ) +
          intro('Kumo installe les nouvelles versions au lancement. Pendant que tu l’utilises, un bouton vert les propose.')
        );
    }
  }
  const control = (name, label, body) => `<label class="field" for="pf-${name}">${label}${body}</label>`;
  function editorForm(p) {
    const options = statusOptions(p)
      .map(([v, n]) => `<option value="${v}" ${p.status === v ? 'selected' : ''}>${n}</option>`)
      .join('');
    return `<form id="profile-form">
      <div class="pf-layout"><div class="pf-fields">
      ${control('name', 'Nom d’utilisateur', `<input name="name" required id="pf-name" minlength="2" maxlength="24" value="${esc(p.name)}">`)}
      <div class="pf-fixed">${esc(TR('Identifiant fixe · {code}', { code: tag(p.id) }))}</div>
      ${control('pronouns', 'Pronoms', `<input id="pf-pronouns" name="pronouns" placeholder="Par exemple, elle / she" maxlength="32" value="${esc(p.pronouns || '')}">`)}
      ${control('bio', 'Bio', `<textarea id="pf-bio" name="bio" rows="4" maxlength="320" placeholder="Quelques mots sur toi…">${esc(p.bio)}</textarea>`)}
      ${control('activity', 'Activité', `<input id="pf-activity" name="activity" maxlength="60" placeholder="Ce que tu fais en ce moment" value="${esc(p.activity)}">`)}
      ${control('status', 'Statut', `<select id="pf-status" name="status">${options}</select>`)}
      ${control('langue', 'Badge de langue', `<select id="pf-langue" name="langue">${languages(p.langue)}</select>`)}
      <div class="st-colors">${KumoModel.palette.map((color, id) => `<label style="--ink:${color}"><input type="radio" name="avatar" value="${id}" aria-label="${esc(TR('Couleur {n}', { n: id + 1 }))}" ${p.avatar === id ? 'checked' : ''}><i></i></label>`).join('')}</div>
      </div><div class="pf-side"><span class="st-caption">Aperçu du profil</span><div id="pf-preview"></div>
      ${['photo', 'banner'].map((key) => `<div class="pf-media"><label class="secondary compact">${icon('Image', 16)}${key === 'photo' ? 'Photo de profil' : 'Bannière'}<input type="file" data-picture="${key}" accept="image/png,image/jpeg,image/webp,image/gif"></label>${action('clear-' + key, '', 'Trash2', 'icon', 'title="' + esc(T('Retirer')) + '" aria-label="' + esc(T(key === 'photo' ? 'Retirer la photo' : 'Retirer la bannière')) + '"')}</div>`).join('')}
      <label class="pf-tint">Couleur de fond<input name="tint" type="color" value="${esc(p.tint)}"></label>
      <label class="pf-tint">Deuxième couleur<input name="accent" type="color" value="${esc(p.accent || p.color)}"></label>
      ${control(
        'shape',
        'Contour du portrait',
        `<select id="pf-shape" name="shape">${[
          ['round', 'Cercle'],
          ['soft', 'Arrondi'],
          ['square', 'Carré'],
        ]
          .map(
            ([value, label]) =>
              `<option value="${value}" ${value === p.shape ? 'selected' : ''}>${label}</option>`,
          )
          .join('')}</select>`,
      )}
      <fieldset class="pf-crop"><legend>Recadrer la bannière</legend>
      ${[
        ['bannerX', 'Horizontal'],
        ['bannerY', 'Vertical'],
        ['bannerZoom', 'Zoom'],
      ]
        .map(
          ([key, title]) =>
            `<label>${title}<input type="range" min="${key === 'bannerZoom' ? 100 : 0}" max="${key === 'bannerZoom' ? 250 : 100}" name="${key}" value="${p[key] ?? (key === 'bannerZoom' ? 100 : 50)}"></label>`,
        )
        .join('')}
      </fieldset>
      </div></div>
      <div class="st-save"><span role="status"></span>${action('revert', 'Annuler', null, 'secondary compact')}<button class="primary compact" type="submit">${icon('Check', 17)}Enregistrer</button></div></form>`;
  }
  function profileEditor() {
    const form = $('#profile-form'),
      owner = me(),
      revision = seq;
    draftMedia = { photo: owner.photo, banner: owner.banner };
    const values = () => {
      const v = Object.fromEntries(new FormData(form));
      for (const key of ['bannerX', 'bannerY', 'bannerZoom', 'avatar']) v[key] = Number(v[key]);
      return { ...v, ...draftMedia };
    };
    const preview = () => {
      const v = values();
      $('#pf-preview').innerHTML = KumoProfile.card(
        { ...owner, ...v, name: v.name.trim() || owner.name, color: KumoModel.palette[v.avatar] },
        true,
      );
      form.querySelector('.pf-crop').hidden = !draftMedia.banner;
      for (const key of ['photo', 'banner'])
        form.querySelector('[data-pref=clear-' + key + ']').disabled = !draftMedia[key];
      form.querySelector('.st-save span').textContent = dirty ? T('Modifications en attente') : '';
    };
    preview();
    form.oninput = (e) => {
      if (e.target.type !== 'file') {
        dirty = true;
        preview();
      }
    };
    form.querySelectorAll('[data-picture]').forEach((input) => {
      input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;
        form.querySelector('[type=submit]').disabled = true;
        try {
          const key = input.dataset.picture;
          const url = await crop(file, key === 'banner');
          if (seq !== revision) return;
          if (key === 'banner') {
            form.elements.bannerX.value = form.elements.bannerY.value = 50;
            form.elements.bannerZoom.value = 100;
          }
          draftMedia[key] = url;
          dirty = true;
          preview();
        } catch (e) {
          feedback(e.message, true);
        } finally {
          input.value = '';
          form.querySelector('[type=submit]').disabled = false;
        }
      };
    });
    for (const key of ['photo', 'banner'])
      form.querySelector('[data-pref=clear-' + key + ']').onclick = () => {
        draftMedia[key] = '';
        dirty = true;
        preview();
      };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const save = form.querySelector('button[type=submit]');
      save.disabled = true;
      try {
        const next = await KumoStore.state(who, { type: 'profile', ...values(), banner: KumoPrestige.write(draftMedia.banner, me().extra, me()) });
        if (next.revision >= data.revision) data = next;
        dirty = false;
        render();
        if (pane.open && section === 'personnaliser') {
          goPage(section);
          feedback('Profil enregistré');
        }
      } catch (err) {
        feedback(err.message, true);
      } finally {
        save.disabled = false;
      }
    };
  }
  async function crop(file, wide) {
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) ||
      file.size > 12 * 1024 * 1024
    )
      throw Error('Choisis une image de 12 Mo maximum.');
    const pic = await createImageBitmap(file).catch(() => null);
    if (!pic) throw Error('Image illisible.');
    try {
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d');
      const fit = Math.min(1, 1200 / pic.width, 1000 / pic.height);
      c.width = wide ? Math.max(1, Math.round(pic.width * fit)) : 320;
      c.height = wide ? Math.max(1, Math.round(pic.height * fit)) : 320;
      const scale = Math.max(c.width / pic.width, c.height / pic.height);
      const w = pic.width * scale,
        h = pic.height * scale;
      ctx.drawImage(pic, (c.width - w) / 2, (c.height - h) / 2, w, h);
      for (const q of [0.9, 0.78, 0.62, 0.48]) {
        const url = c.toDataURL('image/webp', q);
        if (url.length < (wide ? 360000 : 150000)) return url;
      }
      throw Error('Image trop détaillée. Essaie une image plus petite.');
    } finally {
      pic.close();
    }
  }
  function confirmAction(title, text, label, fn, cancel) {
    modal(
      title,
      `<p class="hint">${esc(text)}</p><p id="form-error" role="alert"></p><div class="form-actions"><button type="button" data-act="close" class="secondary">Annuler</button><button type="button" id="confirm-action" class="primary">${esc(label)}</button></div>`,
    );
    let ok = false;
    if (cancel)
      dialog.addEventListener(
        'close',
        () => {
          if (!ok) cancel();
        },
        { once: true },
      );
    $('#confirm-action').onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await fn();
        ok = true;
        if (btn.isConnected) dialog.close();
      } catch (error) {
        showError(error.message);
        btn.disabled = false;
      }
    };
  }
  async function save(op) {
    const next = await KumoStore.state(who, op);
    if (next.revision >= data.revision) data = next;
    render(atEnd());
    feedback('Enregistré');
  }
  function password() {
    const { page, input, hint } = accountUi;
    page(
      'Changer de mot de passe',
      hint('Les autres sessions se fermeront. Tes messages privés restent lisibles. Crée ensuite une nouvelle clé de secours.') +
        input('Mot de passe actuel', 'current', 'password', '', 'autocomplete="current-password"') +
        input(
          'Nouveau mot de passe',
          'password',
          'password',
          '',
          'minlength="8" autocomplete="new-password"',
        ) +
        input('Confirmation', 'confirm', 'password', '', 'minlength="8" autocomplete="new-password"'),
      {},
      async (v) => {
        if (v.confirm !== v.password || v.password === v.current)
          throw Error('Choisis un nouveau mot de passe et confirme-le à l’identique.');
        await KumoCompte.changePassword(v.current, v.password);
        dialog.close();
        feedback('Mot de passe modifié');
      },
      'Modifier',
    );
  }
  function leave(fn) {
    const done = () => {
      dirty = false;
      fn();
    };
    if (!dirty) return done();
    confirmAction(
      'Quitter la modification ?',
      'Tes changements de profil ne seront pas enregistrés.',
      'Abandonner',
      done,
    );
  }
  pane.addEventListener('input', (e) => {
    if (e.target.id === 'st-volume') {
      pane.querySelector('output').textContent = e.target.value + '%';
      Voice.setVolume(Number(e.target.value));
    }
  });
  pane.addEventListener('change', async (e) => {
    const input = e.target,
      key = input.dataset.switch;
    if (!key && input.id !== 'st-volume') return;
    input.disabled = true;
    try {
      if (key === 'typing' && !input.checked) setTyping(false);
      await save({
        type: 'preferences',
        values: key ? { [key]: input.checked } : { volume: Number(input.value) },
      });
    } catch (error) {
      if (key) input.checked = !input.checked;
      feedback(error.message, true);
    } finally {
      input.disabled = false;
    }
  });
  pane.addEventListener('click', async (e) => {
    if (e.target === pane) {
      const r = pane.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        leave(() => pane.close());
    }
    const b = e.target.closest('button');
    if (!b) return;
    const k = b.dataset.pref;
    if (b.dataset.page) return leave(() => goPage(b.dataset.page));
    if (!k) return;
    try {
      if (k === 'donate') return KumoAlpha.donate();
      if (k === 'close') return leave(() => pane.close());
      if (k === 'copy') return copy(b);
      if (k === 'edit' || k === 'revert') return goPage('personnaliser');
      if (k === 'themes') return KumoThemes.open();
      if (k === 'mail') return await emailSettings();
      if (k === 'password') return password();
      if (k === 'vault') return privateSettings();
      if (k === 'sessions')
        return confirmAction(
          'Fermer les autres sessions ?',
          'Les autres fenêtres et appareils connectés à ton compte seront déconnectés.',
          'Fermer les sessions',
          async () => {
            await KumoStore.account('sessions-close');
            feedback('Sessions fermées');
          },
        );
      if (k === 'spaces') {
        pane.close();
        return browse();
      }
      if (k === 'blocked') {
        pane.close();
        friendTab = 'blocked';
        return go('', 'friends');
      }
      if (k === 'tone') return tone();
      if (k === 'network') return await sharing();
      if (k === 'update') return await checkUpdate();
      if (pages.some((row) => row[0] === k)) return goPage(k);
      if (k === 'admin') {
        pane.close();
        return KumoFounder.open();
      }
    } catch (error) {
      feedback(error.message, true);
    }
  });
  pane.addEventListener('cancel', (e) => {
    e.preventDefault();
    leave(() => pane.close());
  });
  pane.addEventListener('close', () => {
    if (!pane.open) {
      KumoMouvements.vider(pane);
      dirty = false;
      seq++;
      draftMedia = {};
    }
  });
  dialog.addEventListener('close', () => {
    if (pane.open && !dirty && ['general', 'security'].includes(section) && !dialog.open) goPage(section);
  });
  document.addEventListener('keydown', (e) => {
    if (data && !document.querySelector('dialog[open]') && KumoShortcuts.is('settings', e)) {
      e.preventDefault();
      open();
    }
  });
  return { open, card, kit, sync, tone, languages, ageInfo, hearts };
})();
// La date complète reste accessible au survol, au clavier et au toucher.
(() => {
  let tip, active;
  function hide() {
    tip?.remove();
    active = null;
  }
  function show(e) {
    const target = e.target.closest?.('[data-tooltip]');
    if (!target || target === active) return;
    hide();
    active = target;
    const rect = target.getBoundingClientRect();
    tip = document.createElement('span');
    tip.className = 'pf-badge-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = target.dataset.tooltip;
    target.closest('dialog').append(tip);
    const pos = tip.getBoundingClientRect();
    tip.style.left =
      Math.max(8, Math.min(innerWidth - pos.width - 8, rect.left + rect.width / 2 - pos.width / 2)) + 'px';
    tip.style.top = (rect.top > pos.height + 14 ? rect.top - pos.height - 8 : rect.bottom + 8) + 'px';
  }
  for (const name of ['pointerover', 'focusin']) document.addEventListener(name, show);
  for (const name of ['pointerout', 'focusout'])
    document.addEventListener(name, (e) => {
      if (
        active &&
        active.contains(e.target) &&
        (!(e.relatedTarget instanceof Node) || !active.contains(e.relatedTarget))
      )
        hide();
    });
  for (const name of ['scroll', 'close']) document.addEventListener(name, hide, true);
})();
