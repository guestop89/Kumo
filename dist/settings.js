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
    subsection = 'members',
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
    const cfg = data.settings;
    for (const k of ['compact', 'contrast', 'largeText', 'reducedMotion'])
      document.body.classList.toggle('opt-' + k, cfg[k]);
    Voice.config = cfg;
    KumoLayout.sync();
    $('.send').title = cfg.enterSend ? 'Envoyer (Entrée)' : 'Envoyer (Ctrl + Entrée)';
    for (const peer of Voice.peers.values()) peer.audio.volume = cfg.volume / 100;
    const next = new Map(data.people.filter((p) => p.photo).map((p) => [p.id, p.photo]));
    for (const [id, url] of next)
      if (photoIds.get(id) !== url)
        document.documentElement.style.setProperty('--photo-' + id, 'url("' + url + '")');
    for (const id of photoIds.keys())
      if (!next.has(id)) document.documentElement.style.removeProperty('--photo-' + id);
    photoIds = next;
    if (pane.open && section === 'admin' && !data.moderation) open('general');
  }
  function ageInfo(p) {
    const stamp = p.createdAt || p.trackedAt;
    if (!stamp) return { years: '—', tooltip: 'Date d’inscription non enregistrée' };
    const date = new Date(stamp),
      now = new Date();
    const anniversary = new Date(stamp);
    anniversary.setFullYear(now.getFullYear());
    const years = Math.max(0, now.getFullYear() - date.getFullYear() - (anniversary > now ? 1 : 0));
    const label = years + ' an' + (years > 1 ? 's' : '');
    const exact = date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
    return {
      years,
      tooltip: p.createdAt
        ? 'Membre depuis ' + label + ' · Inscription le ' + exact
        : 'Au moins ' + label + ' · Ancien compte, suivi depuis le ' + exact,
    };
  }
  function badges(p) {
    const b = ageInfo(p);
    const chip = (text, title, cls = '', attrs = '') =>
      `<span tabindex="0" role="img" aria-label="${esc(title)}" data-tooltip="${esc(title)}" class="pf-badge ${cls}" ${attrs}>${text}</span>`;
    return `<div class="pf-badges">${chip(icon('Orbit', 15) + b.years, b.tooltip, 'age')}
    ${p.admin ? chip(icon('ShieldCheck', 14) + 'ADMIN', 'Administrateur de Kumo', 'admin') : ''}
    ${chip(icon('Compass', 14) + p.langue.toUpperCase(), lang[p.langue], 'lang')}
    ${data.badgeCatalog
      .filter((b) => p.badges.includes(b.id))
      .map((b) =>
        chip(icon('Sparkles', 14) + esc(b.name), b.name, 'extra', 'style="--badge:' + b.color + '"'),
      )
      .join('')}</div>`;
  }
  const action = (key, title, glyph, cls = 'secondary', more = '') =>
    `<button type="button" class="${cls}" data-pref="${key}" ${more}>${glyph ? icon(glyph, 17) : ''}${esc(title)}</button>`;
  function banner(p) {
    return `<div class="pf-wall" style="--tint:${p.tint || p.color}">${p.banner ? '<img alt="" src="' + esc(p.banner) + '">' : ''}</div>`;
  }
  function identity(p, preview = false) {
    return `<div class="pf-id">${banner(p)}
      <div class="pf-content">
        <div class="pf-line">${preview && p.photo ? '<span class="avatar" style="--d:76px"><img width="76" height="76" alt="" src="' + esc(p.photo) + '"></span>' : face(p, preview ? 76 : 56, true)}
        <div class="pf-acts">${preview ? '' : p.id === who ? action('edit', 'Modifier', 'Pencil', 'secondary compact') : friendButtons(p)}</div></div>
        <h2>${esc(p.name)}</h2>
        <div class="pf-meta">${statuses[p.status]}<span>·</span><button type="button" data-pref="copy" data-user="${p.id}" title="Copier l’identifiant">${tag(p.id)} ${icon('Copy', 13)}</button></div>
        ${badges(p)}
        ${preview ? '' : KumoSpaces.badges(p.id)}
        <p class="pf-activity" ${preview ? '' : 'data-now-playing="' + p.id + '"'}>${esc(preview ? p.activity : KumoActivity.label(p))}</p>
        ${p.bio ? '<p class="pf-bio">' + esc(p.bio) + '</p>' : ''}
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
      'Profil',
      identity(p) +
        `<form id="personal-note" class="pf-note">
      <label for="p-note">${icon('LockKeyhole', 15)}Note personnelle <small>Visible par toi uniquement</small></label>
      <textarea id="p-note" maxlength="800" rows="2" placeholder="Écris une note…">${esc(note)}</textarea>
      <div class="pf-actions"><span role="status" id="form-error"></span>
      ${data.moderation && p.id !== who ? action('manage', 'Gérer', 'Shield', 'secondary compact') : ''}
      <button class="primary compact" type="submit" disabled>Enregistrer la note</button></div>
      </form>`,
      'pf-modal',
    );
    $('#modal [data-pref=copy]').onclick = (e) => copy(e.currentTarget);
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
    return pages
      .filter(([id]) => id !== 'admin' || data.moderation)
      .map(
        ([id, g, n, cat]) =>
          (cat ? '<small>' + cat + '</small>' : '') +
          `<button type="button" data-page="${id}" aria-current="${section === id ? 'page' : 'false'}">${icon(g, 18)}${n}</button>`,
      )
      .join('');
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
                a.hasRecovery ? 'Clé de secours créée' : 'Créer une clé de secours',
                'LockKeyhole',
              ),
          ) +
          group(
            'Ce serveur',
            link('spaces', 'Mes serveurs', 'Créer ou rejoindre un espace avec tes amis', 'Compass') +
              (desktop && who === 0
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
            link('mail', 'E-mail et clé de secours', a.email, 'MailCheck') +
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
                'Afficher mon statut et autoriser le partage en direct avec mes amis depuis Activité.',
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
            link('themes', 'Thèmes et fonds', 'Six ambiances et un réglage d’intensité du décor', 'Palette') +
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
    const options = Object.entries(statuses)
      .map(([v, n]) => `<option value="${v}" ${p.status === v ? 'selected' : ''}>${n}</option>`)
      .join('');
    return `<form id="profile-form">
      <div class="pf-layout"><div class="pf-fields">
      ${control('name', 'Nom d’utilisateur', `<input name="name" required id="pf-name" minlength="2" maxlength="24" value="${esc(p.name)}">`)}
      <div class="pf-fixed">Identifiant fixe · ${tag(p.id)}</div>
      ${control('bio', 'Bio', `<textarea id="pf-bio" name="bio" rows="4" maxlength="320" placeholder="Quelques mots sur toi…">${esc(p.bio)}</textarea>`)}
      ${control('activity', 'Activité', `<input id="pf-activity" name="activity" maxlength="60" placeholder="Ce que tu fais en ce moment" value="${esc(p.activity)}">`)}
      ${control('status', 'Statut', `<select id="pf-status" name="status">${options}</select>`)}
      ${control('langue', 'Badge de langue', `<select id="pf-langue" name="langue">${languages(p.langue)}</select>`)}
      <div class="st-colors">${KumoModel.palette.map((color, id) => `<label style="--ink:${color}"><input type="radio" name="avatar" value="${id}" aria-label="Couleur ${id + 1}" ${p.avatar === id ? 'checked' : ''}><i></i></label>`).join('')}</div>
      </div><div class="pf-side"><span class="st-caption">Aperçu du profil</span><div id="pf-preview"></div>
      ${['photo', 'banner'].map((key) => `<div class="pf-media"><label class="secondary compact">${icon('Image', 16)}${key === 'photo' ? 'Photo de profil' : 'Bannière'}<input type="file" data-picture="${key}" accept="image/png,image/jpeg,image/webp,image/gif"></label>${action('clear-' + key, '', 'Trash2', 'icon', 'title="Retirer" aria-label="Retirer ' + (key === 'photo' ? 'la photo' : 'la bannière') + '"')}</div>`).join('')}
      <label class="pf-tint">Couleur de bannière<input name="tint" type="color" value="${esc(p.tint)}"></label>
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
      return { ...v, avatar: Number(v.avatar), ...draftMedia };
    };
    const preview = () => {
      const v = values();
      $('#pf-preview').innerHTML = identity(
        { ...owner, ...v, name: v.name.trim() || owner.name, color: KumoModel.palette[v.avatar] },
        true,
      );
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
      c.width = wide ? 960 : 320;
      c.height = 320;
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
  const canModerate = (p) => p.id !== 0 && p.id !== who && (!p.admin || who === 0);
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
          option('groups'),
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
          option('reactions'),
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
    return (
      `<div class="st-directory">${adminSearch('admin-space-search', 'Espace ou propriétaire')}
        <select id="admin-space" aria-label="Espace à gérer">${spaceOptions(m.spaces)}</select></div>
      <div id="admin-selection"><div class="st-person"><div>${icon(space.group ? 'UsersRound' : 'Hash', 20)}
        <strong>${esc(space.name)}</strong>${summary}</div>
        <b>${esc(owner?.name || 'Propriétaire absent')}</b></div>` +
      group(
        'Modération de l’espace',
        `<label class="st-row">${description('Lecture seule', 'Bloquer les publications, votes et réactions des membres dans cet espace.')}
          <input type="checkbox" role="switch" id="admin-lock" ${space.readOnly ? 'checked' : ''}></label>` +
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
  function adminView() {
    const m = data.moderation;
    if (!m) return '';
    const tabs = `<div class="st-tabs ad-tabs" role="group" aria-label="Administration">${[
      ['members', 'Comptes'],
      ['spaces', 'Espaces'],
      ['policy', 'Règles'],
      ['badges', 'Badges'],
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
    if (subsection === 'policy') return tabs + adminRules(m.policy);
    if (subsection === 'spaces') return tabs + adminSpace(m);
    if (subsection === 'history') {
      return (
        tabs +
        adminSearch('admin-history', 'Action, membre ou date') +
        group(
          '100 dernières actions',
          m.history
            .map((event) => {
              const author = m.members.find((p) => p.id === event.by),
                user = m.members.find((p) => p.id === event.target);
              return `<div class="st-row ad-event">${description(event.description + (user ? ' · ' + user.name + ' ' + tag(user.id) : ''), author.name + ' · ' + new Date(event.time).toLocaleString('fr-FR'))}</div>`;
            })
            .join('') +
            '<p class="st-intro" id="ad-empty" ' +
            (m.history.length ? 'hidden' : '') +
            '>Aucune action trouvée.</p>',
        )
      );
    }
    if (subsection === 'badges') {
      return (
        tabs +
        intro(
          'Les badges personnalisés sont décoratifs. Seul le rôle ADMIN donne accès aux outils de modération.',
        ) +
        group('Nouveau badge', badgeForm()) +
        group(
          'Badges personnalisés',
          data.badgeCatalog.map(badgeForm).join('') || intro('Aucun badge personnalisé pour le moment.'),
        )
      );
    }
    const p = m.members.find((x) => x.id === actor) || m.members.find(canModerate) || m.members[who];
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
    const badges = data.badgeCatalog
      .map(
        (b) =>
          `<label class="st-row">${description(b.name)}<input role="switch" type="checkbox" data-assign="${b.id}" ${protectedAccount ? 'disabled' : ''} ${p.badges.includes(b.id) ? 'checked' : ''}></label>`,
      )
      .join('');
    const rooms = m.spaces.filter((s) => s.members.includes(p.id) && s.owner !== p.id);
    return (
      tabs +
      `<div class="st-directory ad-users">${adminSearch('admin-search', 'Nom ou identifiant')}
      <select id="admin-filter" aria-label="Filtrer les comptes">
        <option value="">Tous</option><option value="admin">Admin</option>
        <option value="timeout">Suspendus</option><option value="banned">Bannis</option>
      </select>
      <select id="admin-user" aria-label="Compte à gérer">${memberOptions(m.members)}</select></div>
      <div id="admin-selection"><div class="st-person"><div>${icon(p.admin ? 'Crown' : 'UserRound', 22)}<strong>${esc(p.name)}</strong>${tag(p.id)}
      ${p.createdAt ? ' · ' + new Date(p.createdAt).toLocaleDateString('fr-FR') : ''}</div><b>${p.banned ? 'Banni' : p.id === 0 ? 'Fondateur' : p.admin ? 'ADMIN' : timedOut ? 'Écriture suspendue' : 'Membre'}</b></div>` +
      group(
        'Rôle et badges',
        `<label class="st-row">${description('ADMIN', p.id === 0 ? 'Le fondateur conserve ce rôle.' : 'Accès aux paramètres de modération.')}<input type="checkbox" role="switch" id="admin-role" ${p.admin ? 'checked' : ''} ${who === 0 && p.id !== 0 && !p.banned ? '' : 'disabled'}></label>
      <label class="st-row">${description('Langue')}<select id="admin-lang" ${protectedAccount ? 'disabled' : ''}>${languages(p.langue)}</select></label>` +
          badges +
          link('tab-badges', 'Gérer les badges personnalisés', '', 'Sparkles'),
      ) +
      timeout +
      (canManage
        ? group(
            'Modération',
            p.banned
              ? link('unban', 'Lever le bannissement', 'Autoriser à nouveau les connexions', 'UserRoundCheck')
              : link('kick', 'Déconnecter', 'Fermer toutes les sessions de ce compte', 'LogOut') +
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
  function badgeForm(b) {
    return `<form class="st-row badge-form" data-id="${b?.id || ''}">
      <input type="color" name="color" value="${b?.color || '#94a9ff'}" aria-label="Couleur du badge">
      <input type="text" name="name" maxlength="20" required value="${esc(b?.name || '')}" placeholder="Nom du badge" aria-label="Nom du badge">
      <button type="submit" class="secondary compact">${b ? 'Modifier' : 'Créer'}</button>
      ${b ? action('delete-badge', '', 'Trash2', 'icon', 'aria-label="Supprimer le badge"') : ''}</form>`;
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
      space.onchange = () => {
        selectedSpace = space.value;
        goPage('admin');
      };
      $('#admin-space-search').oninput = (e) => {
        const term = e.target.value.trim().toLowerCase();
        const m = data.moderation;
        const list = m.spaces.filter((s) =>
          (s.name + ' ' + m.members[s.owner]?.name).toLowerCase().includes(term),
        );
        narrowAdminList(space, list, spaceOptions);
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
      $('#admin-role').onchange = (e) => {
        const value = e.target.checked;
        const member = actor,
          p = data.moderation.members.find((u) => u.id === member);
        e.target.checked = !value;
        confirmAction(
          value ? 'Donner le rôle ADMIN ?' : 'Retirer le rôle ADMIN ?',
          value
            ? p.name + ' pourra changer les règles de l’hôte, gérer les espaces et bannir des comptes.'
            : p.name + ' perdra son accès à la modération.',
          'Confirmer',
          () => moderate('role', { member, value }),
        );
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
      $('#admin-lang').onchange = (e) =>
        moderate('language', { member: actor, langue: e.target.value }).catch((error) =>
          feedback(error.message, true),
        );
      for (const check of pane.querySelectorAll('[data-assign]'))
        check.onchange = () =>
          moderate('assign', { member: actor, badge: check.dataset.assign, value: check.checked }).catch(
            (error) => {
              check.checked = !check.checked;
              feedback(error.message, true);
            },
          );
    }
    for (const f of pane.querySelectorAll('.badge-form'))
      f.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await moderate(f.dataset.id ? 'badge-edit' : 'badge-create', {
            badge: f.dataset.id,
            ...Object.fromEntries(new FormData(f)),
          });
        } catch (e) {
          feedback(e.message, true);
        }
      };
  }
  function password() {
    const { page, input, hint } = accountUi;
    page(
      'Changer de mot de passe',
      hint(
        'La clé de secours actuelle sera invalidée et les autres sessions se fermeront. La phrase de tes messages privés reste la même.',
      ) +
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
      for (const peer of Voice.peers.values()) peer.audio.volume = Number(e.target.value) / 100;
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
      if (k === 'delete-badge') {
        const badge = b.closest('form').dataset.id;
        return confirmAction(
          'Supprimer ce badge ?',
          'Ce badge sera retiré de tous les profils.',
          'Supprimer',
          () => moderate('badge-delete', { badge }),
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
  return { open, card, sync, tone, languages, ageInfo };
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
