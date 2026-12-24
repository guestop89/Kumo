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
    ['release', 'RefreshCw', 'Mises à jour'],
    ['admin', 'Crown', 'Administration', 'Gestion'],
  ];
  let section = 'general',
    actor = null,
    subsection = 'terminal',
    draftMedia = {},
    dirty = false,
    photoIds = new Map(),
    seq = 0;
  let audio;
  function tone() {
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.setValueAtTime(880, t + 0.08);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    } catch {}
  }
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
    $('.send').title = cfg.enterSend ? 'Envoyer (Entrée)' : 'Envoyer (Ctrl + Entrée)';
    Voice.setVolume(cfg.volume);
    const next = new Map(data.people.filter((p) => p.photo).map((p) => [p.id, p.photo]));
    for (const [id, url] of next)
      if (photoIds.get(id) !== url)
        document.documentElement.style.setProperty('--photo-' + id, 'url("' + url + '")');
    for (const id of photoIds.keys())
      if (!next.has(id)) document.documentElement.style.removeProperty('--photo-' + id);
    photoIds = next;
    if (pane.open && section === 'admin' && !data.moderation) {
      if (dialog.open && $('#confirm-action')) dialog.close();
      open('general');
    } else if (pane.open && !!pane.querySelector('[data-page=admin]') !== !!data.moderation) {
      pane.querySelector('nav').innerHTML = navigation();
      if (section === 'general') goPage(section);
    }
  }
  const ageInfo = KumoBadges.ageInfo;
  let lastBadgeClock = 0,
    clockOrigin = 0;
  const hostNow = () => (lastBadgeClock ? lastBadgeClock + performance.now() - clockOrigin : Date.now());
  const collection = (p) => KumoBadges.catalog(p, [], lang, hostNow());
  const hearts = (p) =>
    p.hearts > 0
      ? '<sup class="pf-hearts" title="Soutien à Kumo" aria-label="Soutien à Kumo">' +
        '♥'.repeat(Math.min(p.hearts, 3)) +
        '</sup>'
      : '';
  const statusOptions = (p) =>
    Object.entries(statuses)
      .filter(([v]) => v !== 'work' || p.admin)
      .map(([v, n]) => [v, v === 'offline' ? 'Invisible' : n]);
  const obtained = (b) =>
    b.at
      ? 'Obtenu le ' + new Date(b.at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
      : b.owned
        ? 'Date d’obtention non enregistrée'
        : 'À débloquer';
  function badges(p) {
    return (
      '<div class="pf-badges">' +
      collection(p)
        .filter((b) => b.owned)
        .map(
          (b) =>
            `<button type="button" class="pf-badge" data-gallery="${b.id}" data-owner="${p.id}" style="--badge:${b.color}"
       aria-haspopup="dialog" data-tooltip="${esc(b.text + ' · ' + obtained(b))}">${icon(b.icon, 16)}${esc(b.label || b.name)}</button>`,
        )
        .join('') +
      '</div>'
    );
  }
  function gallery(p, first) {
    const list = collection(p),
      unlocked = list.filter((b) => b.owned).length;
    const modal = document.createElement('dialog');
    modal.className = 'pf-gallery';
    modal.setAttribute('aria-labelledby', 'pf-gallery-title');
    modal.innerHTML = `<div class="modal-head"><div><small class="st-caption">${esc(p.name)} · ${unlocked} / ${list.length} obtenus</small>
      <h2 id="pf-gallery-title">Collection de badges</h2></div>
      <button type="button" class="icon" aria-label="Fermer">${icon('X', 20)}</button></div>
      <progress value="${unlocked}" max="${list.length}" aria-label="Badges obtenus"></progress>
      <div class="pf-timer" role="timer"></div>
      <div class="pf-showcase">
        <div class="pf-award" aria-live="polite"></div>
        <div class="pf-shelf">${list
          .map(
            (b, i) =>
              `<button type="button" data-achievement="${b.id}" style="--badge:${b.color};--delay:${Math.min(i, 9) * 28}ms" class="${b.owned ? '' : 'locked'}">
            <span>${icon(b.icon, 26)}</span>${esc(b.name)}
            ${b.owned ? '' : '<i aria-label="Verrouillé">' + icon('LockKeyhole', 13) + '</i>'}</button>`,
          )
          .join('')}</div>
      </div>`;
    function select(id) {
      const badge = list.find((b) => b.id === id) || list[0];
      for (const button of modal.querySelectorAll('[data-achievement]'))
        button.setAttribute('aria-pressed', String(button.dataset.achievement === badge.id));
      modal.querySelector('.pf-award').innerHTML = `<article style="--badge:${badge.color}">
        <div class="pf-medal">${icon(badge.owned ? badge.icon : 'LockKeyhole', 54)}</div>
        <h3>${esc(badge.name)}</h3>
        <p>${esc(badge.text)}</p>
        ${badge.progress == null ? '' : `<progress value="${badge.progress}" max="1" aria-label="Progression"></progress><p>${esc(badge.detail)}</p>`}
        <strong>${icon(badge.owned ? 'CircleCheck' : 'LockKeyhole', 16)}${esc(obtained(badge))}</strong>
      </article>`;
    }
    modal.onclick = (event) => {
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
  function portrait(p, preview) {
    const image =
      preview && p.photo
        ? '<span class="avatar" style="--d:76px"><img width="76" height="76" alt="" src="' +
          esc(p.photo) +
          '"></span>'
        : face(p, 76, true);
    if (preview || p.id !== who) return image;
    return `<details class="pf-status-menu">
      <summary title="Changer de statut" aria-label="Changer de statut">${image}</summary>
      <div>${statusOptions(p)
        .map(
          ([v, n]) =>
            `<button type="button" data-presence="${v}" aria-pressed="${v === p.status}"><span class="dot ${v}"></span>${esc(n)}${p.status === v ? icon('Check', 14) : ''}</button>`,
        )
        .join('')}</div>
    </details>`;
  }
  function identity(p, preview = false) {
    const age = ageInfo(p, hostNow()),
      list = collection(p);
    const joined = p.createdAt || p.trackedAt;
    const date = joined ? new Date(joined).toLocaleDateString('fr-FR', { dateStyle: 'long' }) : 'Inconnue';
    const bio = p.bio ? '<p class="pf-bio">' + esc(p.bio) + '</p>' : '';
    return `<div class="pf-id" data-shape="${esc(p.shape || 'round')}" style="--first:${p.tint || p.color};--second:${p.accent || p.color}">${banner(p)}
      <div class="pf-content">
        <div class="pf-line">${portrait(p, preview)}
        <div class="pf-acts">${preview ? '' : p.id === who ? action('edit', 'Modifier', 'Pencil', 'secondary compact') : friendButtons(p)}
        ${!preview && data.moderation && p.id !== who ? action('manage', 'Modérer', 'Shield', 'secondary compact') : ''}</div></div>
        <h2>${esc(p.name)}${hearts(p)}${p.pronouns ? '<span class="pf-pronouns">' + esc(p.pronouns) + '</span>' : ''}</h2>
        <div class="pf-meta">${p.id === who && p.status === 'offline' ? 'Invisible' : statuses[p.status]}<span>·</span><button type="button" data-pref="copy" data-user="${p.id}" title="Copier l’identifiant">${tag(p.id)} ${icon('Copy', 13)}</button></div>
        ${
          preview
            ? badges(p) + '<p class="pf-activity">' + esc(p.activity) + '</p>' + bio
            : `<div class="pf-columns">
            <div class="pf-main">
              <div class="pf-presence" data-detail-id="${p.id}">${KumoActivity.detail(p)}</div>
              <h3 class="st-caption">À propos</h3>
              ${bio || '<p class="st-intro">Aucune bio.</p>'}
              <div class="pf-local-roles">${KumoSpaces.badges(p.id)}</div>
            </div>
            <div class="pf-collection">
              <h3 class="st-caption">${p.createdAt ? 'Inscription' : 'Début du suivi'}</h3>
              <div class="pf-since">${icon('Orbit', 21)}<div><strong>${esc(date)}</strong><small>${esc(age.duration)}</small></div></div>
              <button type="button" class="pf-all" data-gallery="age" data-owner="${p.id}" aria-haspopup="dialog">
                Badges · ${list.filter((b) => b.owned).length} / ${list.length} ${icon('ChevronRight', 17)}</button>
              ${badges(p)}
            </div>
          </div>`
        }
      </div></div>`;
  }
  async function copy(el) {
    const value = tag(el.dataset.user);
    try {
      await navigator.clipboard.writeText(value);
      el.innerHTML = icon('Check', 14) + ' Copié';
      setTimeout(() => {
        el.innerHTML = value + ' ' + icon('Copy', 13);
      }, 1600);
    } catch {
      window.getSelection().selectAllChildren(el);
    }
  }
  function card(p) {
    const note = data.settings.notes[p.id] || '';
    dialog.dataset.person = p.id;
    modal(
      'Profil de ' + p.name,
      identity(p) +
        `<form id="personal-note" class="pf-note">
      <label for="p-note">${icon('LockKeyhole', 15)}Note personnelle <small>Visible par toi uniquement</small></label>
      <textarea id="p-note" maxlength="800" rows="2" placeholder="Écris une note…">${esc(note)}</textarea>
      <div class="pf-actions"><span role="status" id="form-error"></span>
      <button class="primary compact" type="submit" disabled>Enregistrer la note</button></div>
      </form>`,
      'pf-modal',
    );
    $('#modal [data-pref=copy]').onclick = (e) => copy(e.currentTarget);
    const menu = dialog.querySelector('.pf-status-menu');
    if (menu) {
      menu.addEventListener('focusout', (e) => {
        if (!menu.contains(e.relatedTarget)) menu.open = false;
      });
      for (const option of menu.querySelectorAll('button'))
        option.onclick = async () => {
          const { name, avatar, activity } = me();
          menu.open = false;
          if (await commit({ type: 'profile', name, avatar, activity, status: option.dataset.presence })) {
            render();
            if (menu.isConnected && dialog.open) {
              const oldNote = $('#p-note').value;
              card(me());
              $('#p-note').value = oldNote;
              $('#p-note').oninput();
            }
          }
        };
    }
    const edit = $('#modal [data-pref=edit]'),
      manage = $('#modal [data-pref=manage]');
    if (edit)
      edit.onclick = () => {
        dialog.close();
        open('personnaliser');
      };
    if (manage)
      manage.onclick = () => {
        actor = p.id;
        subsection = 'members';
        dialog.close();
        open('admin');
      };
    const n = $('#p-note'),
      save = $('#personal-note [type=submit]');
    n.oninput = () => {
      save.disabled = n.value.trim() === (data.settings.notes[p.id] || '');
      $('#form-error').textContent = '';
    };
    $('#personal-note').onsubmit = async (e) => {
      e.preventDefault();
      save.disabled = true;
      if (await commit({ type: 'note', member: p.id, text: n.value })) {
        if (n.isConnected) $('#form-error').textContent = 'Note enregistrée.';
      } else save.disabled = false;
    };
    dialog.querySelector('.modal-head button').focus({ preventScroll: true });
  }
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
        .filter(([id]) => id !== 'admin' || data.moderation)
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
      <div class="st-body"><header><h2></h2><span id="st-feedback" role="status"></span>${action('close', '', 'X', 'icon', 'aria-label="Fermer"')}</header><div class="st-inner scroll"></div></div>`;
      pane.showModal();
    }
    goPage(id);
  }
  function goPage(id) {
    if (id === 'admin' && !data.moderation) id = 'general';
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
    if (id === 'admin') adminEvents();
  }
  let feedbackTimer;
  function feedback(t, error = false) {
    const n = $('#st-feedback');
    if (!n) return;
    n.textContent = t;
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
        <div>${face(p, 66, true)}<div class="st-desc"><strong>${esc(p.name)}</strong><button class="pf-copy" data-pref="copy" data-user="${p.id}">${tag(p.id)} ${icon('Copy', 14)}</button></div>
        ${action('edit', 'Modifier le profil', 'Pencil', 'secondary compact')}</div>${badges(p)}</div>` +
          (typeof KumoAlpha !== 'undefined' && KumoAlpha.languageSettings
            ? KumoAlpha.languageSettings()
            : '') +
          group(
            'Mon compte',
            link(
              'mail',
              'Adresse e-mail',
              a.email + (a.verified ? ' · vérifiée' : ' · non vérifiée'),
              'Mail',
            ) +
              link('privacy', 'Confidentialité', 'Demandes, activité et comptes bloqués', 'Shield') +
              link(
                'security',
                'Sécurité',
                KumoStore.online
                  ? 'Récupération par e-mail'
                  : a.hasRecovery
                    ? 'Clé de secours créée'
                    : 'Créer une clé de secours',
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
              (data.moderation
                ? link(
                    'admin',
                    'Administration',
                    data.moderation.members.length + ' compte(s) sur ce serveur Kumo',
                    'Crown',
                  )
                : ''),
          ) +
          `<button type="button" data-act="logout" class="st-disconnect">${icon('LogOut', 16)} Se déconnecter</button>`
        );
      case 'personnaliser':
        return editorForm(p);
      case 'security':
        return (
          intro('Les réglages du compte et ceux des messages privés sont indépendants.') +
          group(
            'Connexion',
            link(
              'mail',
              KumoStore.online ? 'E-mail et récupération' : 'E-mail et clé de secours',
              a.email,
              'MailCheck',
            ) +
              link(
                'password',
                'Changer le mot de passe',
                KumoStore.online
                  ? 'Ferme les autres sessions'
                  : 'Ferme les autres sessions et invalide la clé de secours',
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
                ? 'Activer mes clés'
                : cryptoDM.status().locked
                  ? 'Déverrouiller mes messages'
                  : 'Gérer mes clés ou verrouiller les messages',
              'ShieldCheck',
            ),
          )
        );
      case 'privacy':
        return (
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
                data.settings.blocked.length + ' compte(s) · Gérer la liste',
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
            link('themes', 'Thèmes et fonds', 'Sept thèmes, dont un personnalisable', 'Palette') +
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
          group(
            'Au prochain appel',
            toggle('muteJoin', 'Rejoindre avec le micro coupé') +
              toggle('echo', 'Annulation de l’écho') +
              toggle('noise', 'Suppression du bruit') +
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
            ),
        );
      case 'keys':
        return group(
          'Navigation',
          [
            ['Ctrl + ,', 'Ouvrir les paramètres'],
            ['Ctrl + K', 'Chercher un ami ou un message'],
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
            .map(([k, t]) => `<div class="st-row">${description(t)}<kbd>${k}</kbd></div>`)
            .join(''),
        );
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
          intro('Dès qu’une version plus récente est détectée, installe-la pour continuer à utiliser Kumo.')
        );
      case 'admin':
        return adminView();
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
      <div class="pf-fixed">Identifiant fixe · ${tag(p.id)}</div>
      ${control('pronouns', 'Pronoms', `<input id="pf-pronouns" name="pronouns" placeholder="Par exemple, elle / she" maxlength="32" value="${esc(p.pronouns || '')}">`)}
      ${control('bio', 'Bio', `<textarea id="pf-bio" name="bio" rows="4" maxlength="320" placeholder="Quelques mots sur toi…">${esc(p.bio)}</textarea>`)}
      ${control('activity', 'Activité', `<input id="pf-activity" name="activity" maxlength="60" placeholder="Ce que tu fais en ce moment" value="${esc(p.activity)}">`)}
      ${control('status', 'Statut', `<select id="pf-status" name="status">${options}</select>`)}
      ${control('langue', 'Badge de langue', `<select id="pf-langue" name="langue">${languages(p.langue)}</select>`)}
      <div class="st-colors">${KumoModel.palette.map((color, id) => `<label style="--ink:${color}"><input type="radio" name="avatar" value="${id}" aria-label="Couleur ${id + 1}" ${p.avatar === id ? 'checked' : ''}><i></i></label>`).join('')}</div>
      </div><div class="pf-side"><span class="st-caption">Aperçu du profil</span><div id="pf-preview"></div>
      ${['photo', 'banner'].map((key) => `<div class="pf-media"><label class="secondary compact">${icon('Image', 16)}${key === 'photo' ? 'Photo de profil' : 'Bannière'}<input type="file" data-picture="${key}" accept="image/png,image/jpeg,image/webp,image/gif"></label>${action('clear-' + key, '', 'Trash2', 'icon', 'title="Retirer" aria-label="Retirer ' + (key === 'photo' ? 'la photo' : 'la bannière') + '"')}</div>`).join('')}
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
      $('#pf-preview').innerHTML = identity(
        { ...owner, ...v, name: v.name.trim() || owner.name, color: KumoModel.palette[v.avatar] },
        true,
      );
      form.querySelector('.pf-crop').hidden = !draftMedia.banner;
      for (const key of ['photo', 'banner'])
        form.querySelector('[data-pref=clear-' + key + ']').disabled = !draftMedia[key];
      form.querySelector('.st-save span').textContent = dirty ? 'Modifications en attente' : '';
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
        const next = await KumoStore.state(who, { type: 'profile', ...values() });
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
  let selectedSpace = null;
  const adminSearch = (id, label) =>
    `<div class="st-search">${icon('Search', 17)}<input type="search" id="${id}" placeholder="${label}" aria-label="${label}"></div>`;
  const canModerate = (p) => p.id !== who && !p.admin;
  function adminRules(cfg) {
    const option = (key, hint = '') =>
      `<label class="st-row">${description(KumoCommunity.rules[key], hint)}
      <input type="checkbox" role="switch" data-policy="${key}" ${cfg[key] ? 'checked' : ''}></label>`;
    return (
      intro(
        'Ces règles s’appliquent aux membres de tous les espaces de cet hôte. Les administrateurs Kumo en sont exemptés.',
      ) +
      group(
        'Accès',
        option('registrations', 'La fermeture ne déconnecte aucun compte existant.') +
          option('requests', 'Les demandes en attente restent valides.') +
          option('invitations', 'Ajout de membres, création et utilisation des codes.') +
          option('servers') +
          option('groups') +
          option('channels') +
          option('sounds') +
          option('profiles', 'Les membres peuvent toujours masquer leur présence.') +
          option('activity') +
          option('direct', 'Envoi et modification des messages privés, sans aucun accès au contenu.'),
      ) +
      group(
        'Discussions collectives',
        option(
          'posting',
          'Désactive pour passer tous les espaces en lecture seule. Les messages privés restent disponibles.',
        ) +
          `<label class="st-row">${description('Mode lent', 'Délai entre deux publications par compte, tous salons et groupes confondus.')}
          <select data-policy="slow">${KumoCommunity.slowValues
            .map(
              (n) =>
                `<option value="${n}" ${n === cfg.slow ? 'selected' : ''}>${n ? (n >= 60 ? n / 60 + ' min' : n + ' s') : 'Désactivé'}</option>`,
            )
            .join('')}</select></label>` +
          option('images') +
          option('polls') +
          option('reactions') +
          option('pins'),
      )
    );
  }
  function adminSpace(m) {
    const space = m.spaces.find((s) => s.id === selectedSpace) || m.spaces[0];
    if (!space) return intro('Aucun groupe ou serveur à gérer.');
    selectedSpace = space.id;
    const people = m.members.filter((p) => space.members.includes(p.id));
    const summary = [
      space.group ? 'Groupe' : 'Serveur',
      people.length + (people.length === 1 ? ' membre' : ' membres'),
      space.channels + (space.channels === 1 ? ' salon' : ' salons'),
    ].join(' · ');
    const owner = people.find((p) => p.id === space.owner);
    const editable = !space.group;
    const available = people.filter((p) => !p.banned && p.id !== space.owner && p.id !== who);
    const identity = editable
      ? group(
          'Identité du serveur',
          `<form id="ad-identity" class="st-row">
        <input type="color" name="color" aria-label="Couleur du serveur" value="${space.color}">
        <input type="text" name="name" aria-label="Nom du serveur" value="${esc(space.name)}" required maxlength="32">
        <button type="submit" class="secondary compact">Modifier</button>
      </form>` +
            (!space.id.startsWith('home-') && available.length
              ? `<label class="st-row">${description('Transférer la propriété', 'À un autre membre actif du serveur.')}
          <select id="ad-transfer"><option value="" selected disabled>Choisir</option>
            ${available.map((p) => `<option value="${p.id}">${esc(p.name)} · ${tag(p.id)}</option>`).join('')}
          </select></label>`
              : ''),
        )
      : '';
    return (
      `<div class="st-directory">${adminSearch('admin-space-search', 'Espace ou propriétaire')}
        <select id="admin-space" aria-label="Espace à gérer">${spaceOptions(m.spaces)}</select></div>
      <div id="admin-selection"><div class="st-person"><div>${icon(space.group ? 'UsersRound' : 'Hash', 20)}
        <strong>${esc(space.name)}</strong>${summary}</div>
        <b>${esc(owner?.name || 'Propriétaire absent')}</b></div>` +
      identity +
      group(
        'Modération de l’espace',
        `<label class="st-row">${description('Lecture seule', 'Bloquer les publications, votes et réactions des membres dans cet espace.')}
          <input type="checkbox" role="switch" id="admin-lock" ${space.readOnly ? 'checked' : ''}></label>` +
          `<label class="st-row">${description('Mode lent de cet espace', 'Le délai global reste applicable en parallèle.')}
            <select id="admin-space-slow">${KumoCommunity.slowValues
              .map(
                (n) =>
                  `<option value="${n}" ${n === space.slow ? 'selected' : ''}>${n ? n + ' s' : 'Désactivé'}</option>`,
              )
              .join('')}</select></label>` +
          (m.policy.posting
            ? ''
            : '<div class="st-row">' +
              description('Lecture seule globale', 'L’écriture reste désactivée par les règles de l’hôte.') +
              '</div>') +
          (space.invite
            ? link(
                'revoke-invites',
                'Révoquer le code',
                'Le code actuel cessera de fonctionner immédiatement.',
                'KeyRound',
              )
            : ''),
      ) +
      group(
        'Membres',
        people
          .map((p) => {
            const title =
              p.id === space.owner ? 'Propriétaire' : p.banned ? 'Banni' : p.admin ? 'ADMIN' : 'Membre';
            return `<div class="st-row">
            <button type="button" class="ad-member" data-manage="${p.id}">${description(p.name, title + ' · ' + tag(p.id))}${icon('ChevronRight', 16)}</button>
            ${canModerate(p) && p.id !== space.owner ? action('remove-space', 'Retirer', 'UserRoundMinus', 'secondary compact', 'data-user="' + p.id + '"') : ''}</div>`;
          })
          .join(''),
      ) +
      '</div>'
    );
  }
  function spaceOptions(list) {
    return list
      .map(
        (s) =>
          `<option value="${esc(s.id)}" ${selectedSpace === s.id ? 'selected' : ''}>${esc(s.name)} · ${s.group ? 'Groupe' : 'Serveur'}${s.readOnly ? ' · Verrouillé' : ''}</option>`,
      )
      .join('');
  }
  function terminal() {
    if (!data?.moderation) return;
    if (dialog.open) dialog.close();
    subsection = 'terminal';
    open('admin');
  }
  const commands = [
    ['comptes', '', 'Tous les comptes de cet hôte'],
    ['compte', '@pseudo', 'Gérer le compte et ses droits'],
    ['suspendre', '@pseudo 10', 'Suspendre l’écriture en minutes · 0 pour lever'],
    ['deconnecter', '@pseudo', 'Fermer toutes les sessions'],
    ['effacer', '@pseudo', 'Retirer la photo, la bannière, la bio et l’activité'],
    ['bannir', '@pseudo', 'Bannir et supprimer les amitiés du compte'],
    ['debannir', '@pseudo', 'Lever le bannissement sans rétablir les amitiés'],
    ['regle', 'posting off', 'Désactiver une règle globale · on pour réactiver'],
    ['lent', '15', 'Délai global en secondes · 0 pour désactiver'],
    ['interdire', '@pseudo images', 'Restreindre un droit individuel'],
    ['autoriser', '@pseudo images', 'Lever une restriction individuelle'],
    ['langue', '@pseudo fr', 'Changer le badge de langue'],
  ];
  function terminalView(m) {
    const current = m.members.find((u) => u.id === who);
    const last = m.history[0];
    return `<div class="ad-terminal">
      <div class="ad-terminal-top"><strong>&gt;_ KUMO</strong><span>FONDATEUR</span></div>
      <p>${esc(current.name)} · ${tag(who)}</p>
      <p>${last ? esc(last.description + ' · ' + new Date(last.time).toLocaleString('fr-FR')) : 'Aucune action enregistrée'}</p>
      <form id="ad-command" autocomplete="off"><span aria-hidden="true">&gt;</span>
        <input id="ad-input" type="text" spellcheck="false" maxlength="120" placeholder="/aide" aria-label="Commande d’administration">
        <button type="submit" aria-label="Exécuter la commande">${icon('SendHorizontal', 19)}</button>
      </form><div id="ad-response" role="status">Entrée pour valider · Chaque modification demande confirmation.</div>
      </div>
      <h3 class="st-caption ad-guide-title">Guide des commandes</h3>
      <div class="ad-guide">${commands
        .map(
          ([cmd, args, label]) =>
            `<button type="button" data-command="${cmd}"><code>/${cmd} <span>${args}</span></code><small>${label}</small></button>`,
        )
        .join('')}</div>
      <details class="ad-rights"><summary>Clés des règles globales</summary>
      ${Object.entries(KumoCommunity.rules)
        .map(
          ([key, title]) =>
            `<button type="button" class="st-row st-link" data-rule-command="${key}"><code>${key}</code>${description(title)}${m.policy[key] ? 'on' : 'off'}</button>`,
        )
        .join('')}</details>`;
  }
  function commandEvents() {
    const input = $('#ad-input'),
      output = $('#ad-response');
    function suggest() {
      const term = input.value.trim().split(/\s+/)[0].replace(/^\//, '').toLowerCase();
      for (const item of pane.querySelectorAll('[data-command]'))
        item.hidden = !item.dataset.command.startsWith(term);
    }
    input.oninput = suggest;
    input.focus({ preventScroll: true });
    for (const item of pane.querySelectorAll('[data-command],[data-rule-command]')) {
      item.onclick = () => {
        const key = item.dataset.ruleCommand;
        const [cmd, args] = commands.find(([id]) => id === item.dataset.command) || [];
        input.value = key
          ? '/regle ' + key + (data.moderation.policy[key] ? ' off' : ' on')
          : '/' + cmd + ' ' + args;
        input.focus();
        const pos = input.value.indexOf('@pseudo');
        if (pos >= 0) input.setSelectionRange(pos + 1, pos + 7);
        suggest();
      };
    }
    $('#ad-command').onsubmit = (e) => {
      e.preventDefault();
      if (!data?.moderation) return;
      if (input.value.trim().toLowerCase() === '/comptes') {
        subsection = 'members';
        return goPage('admin');
      }
      if (input.value.trim() === '/aide') {
        input.value = '';
        suggest();
        output.textContent =
          'Sélectionne un exemple puis remplace @pseudo par un nom ou un identifiant K-000000.';
        return;
      }
      try {
        const { summary, action, ...values } = KumoCommunity.command(data.moderation, input.value, who);
        if (action === 'members') {
          actor = values.member;
          subsection = 'members';
          return goPage('admin');
        }
        const label = commands.find(
          ([key]) => key === input.value.trim().toLowerCase().replace(/^\//, '').split(/\s+/)[0],
        )[2];
        const intent =
          action === 'role'
            ? values.value
              ? 'Donner le rôle ADMIN ?'
              : 'Retirer le rôle ADMIN ?'
            : action === 'timeout'
              ? values.minutes
                ? 'Suspendre pendant ' + values.minutes + ' min ?'
                : 'Rétablir l’écriture ?'
              : 'Confirmer la commande ?';
        const message =
          action === 'role'
            ? values.value
              ? 'Cet accès permet de modifier les règles, de gérer les serveurs et de bannir des comptes.'
              : 'Le compte perdra ses droits de modération globale.'
            : action === 'timeout' || action === 'policy'
              ? ''
              : label;
        confirmAction(intent, summary + (message ? ' · ' + message : ''), 'Confirmer', () =>
          moderate(action, values),
        );
      } catch (error) {
        output.textContent = error.message;
        input.focus();
      }
    };
  }
  function adminView() {
    const m = data.moderation;
    if (!m) return '';
    const tabs = `<div class="st-tabs ad-tabs" role="group" aria-label="Administration">${[
      ['terminal', '>_ Console'],
      ['members', 'Comptes'],
      ['spaces', 'Espaces'],
      ['policy', 'Règles'],
      ['history', 'Journal'],
    ]
      .map(([key, title]) =>
        action(
          'tab-' + key,
          title,
          null,
          subsection === key ? 'active' : '',
          'aria-pressed="' + (subsection === key) + '"',
        ),
      )
      .join('')}</div>
      <div class="ad-metrics">
        <span>${icon('UsersRound', 15)} ${m.members.length} compte${m.members.length === 1 ? '' : 's'}</span>
        <span>${icon('Shield', 15)} ${m.members.filter((p) => p.admin).length} admin.</span>
        <span>${icon('UserRoundMinus', 15)} Bannis · ${m.members.filter((p) => p.banned).length}</span>
        <span>${icon('Hash', 15)} ${m.spaces.length} espace${m.spaces.length === 1 ? '' : 's'}</span>
        ${action('admin-refresh', '', 'RefreshCw', 'icon', 'aria-label="Actualiser les données" title="Actualiser les données"')}
      </div>`;
    if (subsection === 'terminal') return tabs + terminalView(m);
    if (subsection === 'policy') return tabs + adminRules(m.policy);
    if (subsection === 'spaces') return tabs + adminSpace(m);
    if (subsection === 'history') {
      const timeline = [...m.history, ...(m.serverEvents || [])]
        .sort((a, b) => b.time - a.time)
        .slice(0, 100);
      return (
        tabs +
        adminSearch('admin-history', 'Action, membre ou date') +
        group(
          'Kumo et serveurs · 100 dernières actions',
          timeline
            .map((event) => {
              const author = m.members.find((p) => p.id === event.by),
                user = m.members.find((p) => p.id === event.target);
              return `<div class="st-row ad-event">${description(event.description + (user ? ' · ' + user.name + ' ' + tag(user.id) : ''), (author?.name || 'Ancien membre') + ' · ' + new Date(event.time).toLocaleString('fr-FR'))}</div>`;
            })
            .join('') +
            '<p class="st-intro" id="ad-empty" ' +
            (timeline.length ? 'hidden' : '') +
            '>Aucune action trouvée.</p>',
        )
      );
    }
    const p =
      m.members.find((x) => x.id === actor) ||
      m.members.find(canModerate) ||
      m.members.find((u) => u.id === who);
    actor = p.id;
    const canManage = canModerate(p);
    const protectedAccount = !canManage && p.id !== who;
    const timedOut = p.until > Date.now();
    const timeout =
      !p.admin && !p.banned && canManage
        ? group(
            'Écriture',
            `<label class="st-row">${description(
              'Suspension temporaire',
              timedOut
                ? 'Jusqu’au ' + new Date(p.until).toLocaleString('fr-FR')
                : 'Messages privés, publications, modifications, votes et réactions.',
            )}<select id="admin-timeout" aria-label="Durée de suspension">
        <option value="" selected disabled>${timedOut ? 'Modifier' : 'Choisir'}</option>
        ${timedOut ? '<option value="0">Lever</option>' : ''}
        <option value="10">10 min</option><option value="60">1 heure</option>
        <option value="1440">1 jour</option><option value="10080">7 jours</option>
      </select></label>`,
          )
        : '';
    const rooms = m.spaces.filter((s) => s.members.includes(p.id) && s.owner !== p.id);
    return (
      tabs +
      `<div class="st-directory ad-users">${adminSearch('admin-search', 'Nom ou identifiant')}
      <select id="admin-filter" aria-label="Filtrer les comptes">
        <option value="">Tous</option><option value="admin">Admin</option>
        <option value="timeout">Suspendus</option><option value="banned">Bannis</option>
      </select>
      <select id="admin-user" size="${Math.max(2, Math.min(m.members.length, 6))}" aria-label="Compte à gérer">${memberOptions(m.members)}</select></div>
      <div id="admin-selection"><div class="st-person"><div>${icon(p.admin ? 'Crown' : 'UserRound', 22)}<strong>${esc(p.name)}</strong>${tag(p.id)}
      ${p.createdAt ? ' · ' + new Date(p.createdAt).toLocaleDateString('fr-FR') : ''}</div><b>${p.banned ? 'Banni' : p.admin ? 'Fondateur' : timedOut ? 'Écriture suspendue' : 'Membre'}</b></div>` +
      group(
        'Serveurs et responsabilités',
        m.spaces
          .filter((space) => !space.group && space.members.includes(p.id))
          .map((space) => {
            const roles = (space.roles || []).filter((r) => r.members.includes(p.id));
            const rank =
              space.owner === p.id
                ? 'Propriétaire'
                : roles.some((r) => r.admin)
                  ? 'Admin du serveur'
                  : 'Membre';
            return `<div class="st-row">${description(space.name, [rank, ...roles.map((r) => r.name)].join(' · '))}</div>`;
          })
          .join('') || '<p class="hint">Aucun serveur.</p>',
      ) +
      group(
        'Rôle et badges',
        `<p class="hint">Le rôle ADMIN est réservé au fondateur.</p>
      <label class="st-row">${description('Langue')}<select id="admin-lang" ${protectedAccount ? 'disabled' : ''}>${languages(p.langue)}</select></label>` +
          intro(
            [p.betaTester && 'Bêta-testeur', p.ogAt && 'OG'].filter(Boolean).join(' · ') ||
              'Aucun badge de lancement',
          ),
      ) +
      timeout +
      (canManage && !p.banned && !p.admin
        ? `<details class="ad-rights"><summary>Autorisations individuelles · ${p.denied.length} restriction(s)</summary>
        <p class="st-intro">Une règle globale désactivée reste prioritaire.</p>
        <div class="st-set">${Object.entries(KumoCommunity.rules)
          .filter(([k]) => k !== 'registrations')
          .map(
            ([k, title]) =>
              `<label class="st-row">${description(title, m.policy[k] ? '' : 'Désactivé sur tout l’hôte')}<input type="checkbox" role="switch" data-permission="${k}" ${p.denied.includes(k) ? '' : 'checked'}></label>`,
          )
          .join('')}</div></details>`
        : '') +
      (canManage
        ? group(
            'Modération',
            p.banned
              ? link('unban', 'Lever le bannissement', 'Autoriser à nouveau les connexions', 'UserRoundCheck')
              : link('kick', 'Déconnecter', 'Fermer toutes les sessions de ce compte', 'LogOut') +
                  `<label class="st-row">${description('Retirer un élément du profil')}
                    <select id="clear-field"><option selected disabled value="">Choisir</option>
                    <option value="photo">Photo</option><option value="banner">Bannière</option>
                    <option value="bio">Bio</option><option value="pronouns">Pronoms</option><option value="activity">Activité</option></select></label>` +
                  link(
                    'clear-profile',
                    'Modérer le profil',
                    'Retirer la photo, la bannière, l’activité et la bio',
                    'Image',
                  ) +
                  link(
                    'ban',
                    'Bannir définitivement',
                    'Bloquer ce compte et retirer ses amitiés',
                    'UserRoundMinus',
                  ),
          )
        : '') +
      (canManage && rooms.length
        ? group(
            'Retirer d’un espace',
            rooms
              .map(
                (s) =>
                  `<button type="button" class="st-row st-link" data-pref="remove" data-space="${esc(s.id)}">${description(s.name, s.group ? 'Groupe' : 'Serveur')}${icon('UserRoundMinus', 18)}</button>`,
              )
              .join(''),
          )
        : '') +
      '</div>'
    );
  }
  function memberOptions(list) {
    return list
      .map(
        (u) =>
          `<option value="${u.id}" ${actor === u.id ? 'selected' : ''}>${esc(u.name)} · ${tag(u.id)}${u.banned ? ' · banni' : ''}</option>`,
      )
      .join('');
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
  async function moderate(action, values = {}) {
    await save({ type: 'moderate', action, ...values });
    redrawAdmin();
    feedback('Action enregistrée');
  }
  function redrawAdmin() {
    if (section !== 'admin' || !pane.open) return;
    const scroll = pane.querySelector('.st-inner');
    const y = scroll.scrollTop;
    goPage('admin');
    scroll.scrollTop = y;
  }
  function narrowAdminList(select, list, options) {
    select.innerHTML =
      '<option disabled selected value="">' +
      (list.length ? 'Choisir dans la liste (' + list.length + ')' : 'Aucun résultat') +
      '</option>' +
      options(list);
    select.value = '';
    $('#admin-selection').hidden = true;
  }
  function adminEvents() {
    if (!data.moderation) return;
    if ($('#ad-command')) commandEvents();
    const history = $('#admin-history');
    if (history)
      history.oninput = () => {
        const term = history.value.trim().toLowerCase();
        let found = false;
        for (const row of pane.querySelectorAll('.ad-event')) {
          row.hidden = !row.textContent.toLowerCase().includes(term);
          if (!row.hidden) found = true;
        }
        $('#ad-empty').hidden = found;
      };
    for (const input of pane.querySelectorAll('[data-policy]')) {
      input.onchange = () => {
        const key = input.dataset.policy;
        const value = key === 'slow' ? Number(input.value) : input.checked;
        const change = () => moderate('policy', { key, value });
        if (!value && (key === 'registrations' || key === 'posting')) {
          input.checked = true;
          return confirmAction(
            key === 'posting' ? 'Placer tous les espaces en lecture seule ?' : 'Fermer les inscriptions ?',
            key === 'posting'
              ? 'Les membres pourront encore lire les salons et discuter en privé.'
              : 'Aucun nouveau compte ne pourra être créé sur cet hôte avant la réouverture.',
            'Confirmer',
            change,
          );
        }
        input.disabled = true;
        change().catch((error) => {
          redrawAdmin();
          feedback(error.message, true);
        });
      };
    }
    const space = $('#admin-space');
    if (space) {
      const identity = $('#ad-identity'),
        transfer = $('#ad-transfer');
      const room = data.moderation.spaces.find((s) => s.id === selectedSpace);
      if (identity)
        identity.onsubmit = (e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(identity));
          confirmAction(
            'Modifier le serveur ?',
            room.name + ' → ' + fields.name + ' · ' + fields.color,
            'Modifier',
            () => moderate('space-identity', { server: room.id, owner: room.owner, ...fields }),
          );
        };
      if (transfer)
        transfer.onchange = () => {
          const member = Number(transfer.value);
          const name = transfer.selectedOptions[0].textContent;
          transfer.value = '';
          confirmAction(
            'Transférer la propriété de ' + room.name + ' ?',
            name +
              ' aura accès à tous les salons et aux réglages de ce serveur. Ses restrictions vocales seront levées et le code d’invitation sera révoqué. Les autres rôles seront conservés.',
            'Transférer',
            () => moderate('space-transfer', { server: room.id, owner: room.owner, member }),
          );
        };
      space.onchange = () => {
        selectedSpace = space.value;
        goPage('admin');
      };
      $('#admin-space-search').oninput = (e) => {
        const term = e.target.value.trim().toLowerCase();
        const m = data.moderation;
        const list = m.spaces.filter((s) =>
          (s.name + ' ' + m.members.find((u) => u.id === s.owner)?.name).toLowerCase().includes(term),
        );
        narrowAdminList(space, list, spaceOptions);
      };
      $('#admin-space-slow').onchange = (e) => {
        const value = Number(e.target.value);
        const server = selectedSpace;
        e.target.value = data.moderation.spaces.find((room) => room.id === server).slow;
        confirmAction(
          'Modifier le mode lent ?',
          value
            ? 'Délai entre deux publications dans cet espace · ' + value + ' s.'
            : 'Lever le délai propre à cet espace.',
          'Confirmer',
          () => moderate('space-slow', { server, value }),
        );
      };
      $('#admin-lock').onchange = (e) => {
        const server = selectedSpace;
        const value = e.target.checked;
        e.target.checked = !value;
        confirmAction(
          value ? 'Activer la lecture seule ?' : 'Lever la lecture seule ?',
          'Cette modification concerne uniquement ' +
            data.moderation.spaces.find((s) => s.id === server)?.name +
            '.',
          'Confirmer',
          () => moderate('read-only', { server, value }),
        );
      };
      for (const btn of pane.querySelectorAll('[data-manage]'))
        btn.onclick = () => {
          actor = Number(btn.dataset.manage);
          subsection = 'members';
          goPage('admin');
        };
    }
    const filter = $('#admin-search');
    if (filter) {
      const choose = $('#admin-user');
      const role = $('#admin-filter');
      filter.oninput = role.onchange = () => {
        const term = filter.value.trim().toLowerCase();
        const list = data.moderation.members.filter(
          (p) =>
            (p.name + ' ' + tag(p.id)).toLowerCase().includes(term) &&
            (!role.value || (role.value === 'timeout' ? p.until > Date.now() : p[role.value])),
        );
        narrowAdminList(choose, list, memberOptions);
      };
      choose.onchange = () => {
        actor = Number(choose.value);
        goPage('admin');
      };
      const timeout = $('#admin-timeout');
      if (timeout)
        timeout.onchange = () => {
          const minutes = Number(timeout.value);
          const member = actor;
          const p = data.moderation.members.find((u) => u.id === member);
          const delay = timeout.selectedOptions[0].textContent;
          timeout.value = '';
          confirmAction(
            minutes ? 'Suspendre l’écriture ?' : 'Rétablir l’écriture ?',
            minutes
              ? p.name + ' ne pourra plus participer aux échanges écrits pendant ' + delay + '.'
              : p.name + ' pourra à nouveau participer aux échanges écrits.',
            'Confirmer',
            () => moderate('timeout', { member, minutes }),
          );
        };
      const field = $('#clear-field');
      if (field)
        field.onchange = () => {
          const member = actor,
            key = field.value;
          const summary =
            field.selectedOptions[0].textContent +
            ' · ' +
            data.moderation.members.find((u) => u.id === member).name;
          field.value = '';
          confirmAction('Retirer cet élément ?', summary, 'Retirer', () =>
            moderate('clear-field', { member, key }),
          );
        };
      for (const input of pane.querySelectorAll('[data-permission]')) {
        input.onchange = () => {
          const key = input.dataset.permission,
            member = actor,
            value = input.checked;
          input.checked = !value;
          confirmAction(
            value ? 'Lever cette restriction ?' : 'Restreindre ce compte ?',
            data.moderation.members.find((u) => u.id === member).name + ' · ' + KumoCommunity.rules[key],
            'Confirmer',
            () => moderate('permission', { member, key, value }),
          );
        };
      }
      $('#admin-lang').onchange = (e) =>
        moderate('language', { member: actor, langue: e.target.value }).catch((error) =>
          feedback(error.message, true),
        );
    }
  }
  function password() {
    const { page, input, hint } = accountUi;
    page(
      'Changer de mot de passe',
      hint('Les autres sessions se fermeront. La phrase de tes messages privés reste la même.') +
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
        data.account = (
          await KumoStore.account('password-change', { current: v.current, password: v.password })
        ).account;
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
      if (k.startsWith('tab-')) {
        subsection = k.slice(4);
        return goPage('admin');
      }
      if (k === 'admin-refresh') {
        await save();
        redrawAdmin();
        return feedback('Données actualisées');
      }
      if (k === 'revoke-invites' || k === 'remove-space') {
        const server = selectedSpace;
        const m = data.moderation;
        const space = m.spaces.find((s) => s.id === server);
        if (!space) throw Error('Cet espace a été supprimé.');
        if (k === 'revoke-invites')
          return confirmAction(
            'Révoquer le code de ' + space.name + ' ?',
            'Le code actuel ne permettra plus de rejoindre cet espace.',
            'Révoquer',
            () => moderate('revoke-invites', { server }),
          );
        const member = Number(b.dataset.user);
        const p = m.members.find((p) => p.id === member);
        return confirmAction(
          'Retirer ' + p.name + ' ?',
          'Le compte perdra l’accès à ' + space.name + '.',
          'Retirer',
          () => moderate('remove', { server, member }),
        );
      }
      if (['kick', 'ban', 'unban', 'clear-profile', 'remove'].includes(k)) {
        const member = actor,
          p = data.moderation.members.find((p) => p.id === member);
        return confirmAction(
          b.querySelector('strong').textContent + ' ?',
          p.name +
            ' · ' +
            b.querySelector('small').textContent +
            (k === 'ban'
              ? '. Le compte ne pourra plus se connecter. Lever le bannissement ne rétablit pas les amitiés.'
              : ''),
          'Confirmer',
          () => moderate(k, { member, server: b.dataset.space }),
        );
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
      pane.replaceChildren();
      dirty = false;
      seq++;
      draftMedia = {};
    }
  });
  dialog.addEventListener('close', () => {
    if (pane.open && !dirty && ['general', 'security'].includes(section) && !dialog.open) goPage(section);
  });
  document.addEventListener('keydown', (e) => {
    if (data && !document.querySelector('dialog[open]') && (e.ctrlKey || e.metaKey) && e.key === ',') {
      e.preventDefault();
      open();
    }
  });
  return { open, terminal, card, sync, tone, languages, ageInfo, hearts };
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
