'use strict';
// Page de profil : carte à gauche, onglets à droite, et volet de personnalisation chez soi.
const KumoProfile = (() => {
  const t = KumoI18n.t;
  const kit = () => KumoSettings.kit;
  const limits = KumoProfileModel.limits;
  const quick = ['☕', '🎧', '🎮', '📚', '💤', '✨', '🔥', '🌧️', '🏃', '🎬'];
  const duos = [
    ['#5b8cff', '#8b5cf6'],
    ['#ff8a5c', '#d6409f'],
    ['#22b8a6', '#2563eb'],
    ['#f2b84b', '#d9534f'],
    ['#7bc86c', '#1f8a70'],
    ['#8f9bb3', '#3b4260'],
  ];
  let shown = null,
    tab = 'board',
    shared = null,
    ideas = [],
    ideaPhoto = null,
    signature = '',
    turn = 0,
    timer;

  const isLight = () => getComputedStyle(document.documentElement).colorScheme.includes('light');
  // Une couleur unique donne un aplat triste : sa voisine violette complète le dégradé.
  const second = (p) => (p.accent && p.accent !== p.tint ? p.accent : KumoColors.mix(p.tint || p.color, '#4b2fa8', 0.45));
  const day = (at) => new Date(at).toLocaleDateString(KumoI18n.code, { dateStyle: 'long' });
  const cloudDots =
    '<svg viewBox="0 0 24 18" width="15" height="11" aria-hidden="true"><path fill="currentColor" d="M6 17a5 5 0 0 1-.6-9.900A7 7 0 0 1 18.600 6 5.600 5.600 0 0 1 18 17Z"/></svg>';

  // Petite marque sur l'avatar des listes, présente uniquement si une bulle est visible.
  function mini(p) {
    if (!p.bubble) return '';
    const text = [p.bubble.emoji, p.bubble.text].filter(Boolean).join(' ');
    return `<span class="pc-mini" title="${esc(text)}">${p.bubble.emoji ? esc(p.bubble.emoji) : cloudDots}</span>`;
  }
  function pill(p) {
    if (!p.bubble) return '';
    return `<span class="pc-pill">${p.bubble.emoji ? '<span>' + esc(p.bubble.emoji) + '</span>' : ''}${p.bubble.text ? '<span class="cut">' + esc(p.bubble.text) + '</span>' : ''}</span>`;
  }

  function bubble(p, preview) {
    if (p.bubble)
      return `<div class="pc-bubble">${p.bubble.emoji ? `<b>${esc(p.bubble.emoji)}</b>` : ''}${p.bubble.text ? `<span>${esc(p.bubble.text)}</span>` : ''}</div>`;
    if (preview || p.id !== who) return '';
    return `<button type="button" class="pc-bubble pc-ghost" data-pc="bubble">${icon('Plus', 14)}<span>${t('Ajouter une bulle')}</span></button>`;
  }
  function portrait(p, preview) {
    const image =
      preview && p.photo
        ? `<span class="avatar" style="--d:84px"><img width="84" height="84" alt="" src="${esc(p.photo)}"></span>`
        : face(p, 84);
    const body = `<span class="pc-face">${image}${KumoFrames.portrait(p.frame)}<span class="dot ${esc(p.status)}" title="${esc(t(statuses[p.status]))}"></span></span>`;
    if (preview || p.id !== who) return body;
    return `<details class="pf-status-menu pc-status">
      <summary title="${t('Changer de statut')}" aria-label="${t('Changer de statut')}">${body}</summary>
      <div>${kit()
        .statusOptions(p)
        .map(
          ([v, n]) =>
            `<button type="button" data-presence="${v}" aria-pressed="${v === p.status}"><span class="dot ${v}"></span>${esc(t(n))}${p.status === v ? icon('Check', 14) : ''}</button>`,
        )
        .join('')}</div></details>`;
  }
  function facts(p) {
    const joined = p.createdAt || p.trackedAt;
    const row = (glyph, title, at) =>
      `<div>${icon(glyph, 16)}<dt>${t(title)}</dt><dd>${at ? esc(day(at)) : t('Date inconnue')}</dd></div>`;
    return (
      '<dl class="pc-facts">' +
      row('Orbit', 'Membre depuis', joined) +
      (p.id !== who && relation(p.id)?.accepted && shared ? row('UsersRound', 'Ami depuis', shared.since) : '') +
      '</dl>'
    );
  }
  // La même carte sert à la page de profil et à l'aperçu des paramètres.
  function card(p, preview = false) {
    const own = p.id === who;
    const tag = kit().tag(p.id);
    const state = own && p.status === 'offline' ? 'Invisible' : statuses[p.status];
    return `<div class="pc-card ${p.frame ? 'pc-framed' : ''}" data-shape="${esc(p.shape || 'round')}" style="${KumoColors.style(p.tint || p.color, second(p), isLight())};--edge:${KumoFrames.edge(p.frame)}">
      ${KumoFrames.layer(p.frame, 'back')}
      <div class="pc-surface scroll">
        ${kit().banner({ ...p, accent: second(p) })}
        <div class="pc-body">
          <div class="pc-top">${portrait(p, preview)}${bubble(p, preview)}</div>
          <div class="pc-title"><h2>${p.nameStyle ? `<span class="username nm-${p.nameStyle}" style="--color:currentColor;--nm2:${esc(p.accent || p.color)}">${esc(p.name)}</span>` : esc(p.name)}${kit().hearts(p)}</h2><span class="pc-level" data-level-slot="${p.id}">${KumoProgress.badge(p)}</span></div>
          <div class="pc-meta"><span>${esc(t(state))}</span>${p.pronouns ? `<span>${esc(p.pronouns)}</span>` : ''}${
            preview
              ? ''
              : `<button type="button" data-pc="copy" title="${t('Copier l’identifiant')}" aria-label="${t('Copier l’identifiant')} ${tag}">${tag}${icon('Copy', 12)}</button>`
          }</div>
          ${preview ? '' : `<div data-vx-card="${p.id}"></div>`}
          ${kit().badges(p)}
          ${preview ? '' : `<div class="pc-direct" data-detail-id="${p.id}">${KumoActivity.detail(p)}</div>${KumoDehors.links(p)}`}
          ${preview ? '' : `<div class="pc-acts">${own ? `<button type="button" class="secondary compact" data-pc="settings">${icon('Pencil', 15)}${t('Modifier le profil')}</button>` : KumoFriends.buttons(p)}${KumoFounder.allowed() && !own ? `<button type="button" class="secondary compact" data-pc="manage">${icon('Shield', 16)}${t('Modérer')}</button>` : ''}</div>`}
          ${p.bio ? `<p class="pc-bio">${esc(p.bio)}</p>` : ''}
          ${preview ? '' : facts(p) + note(p)}
        </div>
      </div>
      ${KumoFrames.layer(p.frame, 'front')}
      ${!preview && KumoFrames.has(p.frame) ? `<button type="button" class="kf-hit" data-frame="${p.frame}" aria-label="${t('Jouer avec le cadre')}"></button>` : ''}
    </div>`;
  }
  const note = (p) =>
    p.id === who
      ? ''
      : `<label class="pc-note"><span>${icon('LockKeyhole', 13)}${t('Note privée')}<small id="pc-note-state" role="status"></small></span>
    <textarea id="pc-note" maxlength="800" rows="2" placeholder="${t('Visible par toi uniquement')}">${esc(data.settings.notes[p.id] || '')}</textarea></label>`;

  const blank = (glyph, text) => `<div class="pc-blank">${icon(glyph, 26)}<p>${esc(text)}</p></div>`;
  const heading = (title, more = '') => `<h3>${t(title)}${more}</h3>`;
  // Une teinte stable tirée du nom : aucune jaquette, aucun logo de marque.
  const hue = (name) => [...name].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 7);
  const cartridge = (name) =>
    `<span class="pc-cartridge" style="--h:${hue(name)}" aria-hidden="true"><b>${esc([...name][0].toUpperCase())}</b></span>`;

  function board(p) {
    const games = p.games || [];
    const [first, ...rest] = games;
    const roles = KumoSpaces.badges(p.id);
    const total = KumoBadges.catalog(p, [], KumoCommunity.languages).filter((b) => b.owned).length;
    return (
      `<section>${heading('Jeux favoris')}${
        first
          ? `<div class="pc-first">${cartridge(first)}<div><small>${t('Le préféré')}</small><strong>${esc(first)}</strong></div></div>` +
            (rest.length ? `<ul class="pc-games">${rest.map((g) => `<li>${cartridge(g)}<span>${esc(g)}</span></li>`).join('')}</ul>` : '')
          : blank('Gamepad2', p.id === who ? t('Ajoute tes jeux depuis Personnaliser.') : t('Aucun jeu pour le moment.'))
      }</section>` +
      `<section>${heading('Badges')}<button type="button" class="pc-line" data-gallery="age" data-owner="${p.id}" aria-haspopup="dialog">${icon('Star', 19)}<span>${t('Voir la collection')}</span><em>${total}</em>${icon('ChevronRight', 16)}</button></section>` +
      (roles ? `<section>${heading('Rôles sur ce serveur')}<div class="pf-local-roles">${roles}</div></section>` : '')
    );
  }
  function activity(p) {
    return `<section class="pc-activity"><div data-detail-id="${p.id}">${KumoActivity.detail(p)}</div>${blank('Orbit', t('Rien à afficher en ce moment.'))}</section>`;
  }
  function people() {
    if (!shared) return `<p class="pc-wait" role="status">${t('Chargement…')}</p>`;
    const list = shared.friends.map(person).filter(Boolean);
    if (!list.length) return blank('UsersRound', t('Aucun ami en commun.'));
    return `<div class="pc-list">${list
      .map((p) => `<button type="button" class="pc-line" data-act="member" data-id="${p.id}">${face(p, 34, true)}<span class="cut">${esc(p.name)}</span>${icon('ChevronRight', 16)}</button>`)
      .join('')}</div>`;
  }
  const rooms = (p) => data.servers.filter((s) => s.members.includes(p.id) && s.members.includes(who));
  function spaces(p) {
    const list = rooms(p);
    if (!list.length) return blank('Compass', t('Aucun serveur en commun.'));
    return `<div class="pc-list">${list
      .map((s) => `<button type="button" class="pc-line" data-pc="space" data-id="${esc(s.id)}"><span class="kg-symbol">${KumoGroups.symbol(s)}</span><span class="cut">${esc(s.name)}</span>${KumoGroups.isGroup(s) ? `<small>${t('Groupe')}</small>` : ''}${icon('ChevronRight', 16)}</button>`)
      .join('')}</div>`;
  }

  function frameTile(p, id) {
    const owned = data.wardrobe.includes(id) || KumoPrestige.frames.includes(id),
      worn = p.frame === id;
    const [act, label, cls] = worn
      ? ['remove', 'Retirer', 'secondary']
      : owned
        ? ['wear', 'Équiper', 'primary']
        : ['get', 'Obtenir', 'primary'];
    return `<li class="pc-frame ${worn ? 'pc-worn' : ''}"><div class="pc-demo" style="--edge:${KumoFrames.edge(id)};--pc-a:${KumoColors.tone(p.tint, second(p), isLight()).a};--pc-b:${KumoColors.tone(p.tint, second(p), isLight()).b}" aria-hidden="true">${KumoFrames.layer(id, 'back')}<i></i>${KumoFrames.layer(id, 'front')}</div>
      <strong>${t(KumoFrames.name(id))}</strong><small>${t(KumoFrames.text(id))}</small>
      <button type="button" class="${cls} compact" data-pc="frame" data-do="${act}" data-id="${id}" aria-label="${t(label)} · ${t(KumoFrames.name(id))}">${t(label)}</button></li>`;
  }
  const duo = ([a, b], label) =>
    `<button type="button" class="pc-duo" data-pc="duo" data-a="${a}" data-b="${b}" style="--a:${a};--b:${b}" aria-label="${esc(label)}" title="${esc(label)}"></button>`;
  function customize(p) {
    const b = p.bubble;
    const allowed = KumoCommunity.permitted ? data.rules?.profiles !== false || p.admin : true;
    const mine = [...KumoPrestige.frames, ...data.wardrobe.filter((id) => KumoFrames.has(id))];
    const store = KumoFrames.ids.filter((id) => !mine.includes(id));
    const games = p.games || [];
    return (
      (allowed ? '' : `<p class="pc-hint">${t('La personnalisation est suspendue par l’administration.')}</p>`) +
      `<section>${heading('Bulle du jour')}
        <form id="pc-bubble-form"><input type="text" id="pc-bubble" maxlength="${limits.bubble}" autocomplete="off" aria-label="${t('Texte de la bulle')}" placeholder="${t('Quoi de neuf aujourd’hui ?')}" value="${esc(b?.text || '')}">
        <button type="submit" class="primary compact">${t('Publier')}</button></form>
        <div class="pc-emojis" role="group" aria-label="${t('Émoji de la bulle')}">${[...new Set([...(b?.emoji && !quick.includes(b.emoji) ? [b.emoji] : []), ...quick])]
          .map((e) => `<button type="button" data-pc="emoji" data-emoji-pick="${e}" aria-pressed="${b?.emoji === e}">${e}</button>`)
          .join('')}</div>
        <p class="pc-hint">${data.settings.showOnline === false ? t('Ta présence est masquée : personne d’autre ne voit ta bulle.') : t('Elle disparaît après 24 heures.')}${b ? ` <button type="button" class="link" data-pc="unbubble">${t('Retirer la bulle')}</button>` : ''}</p>
        <label class="pc-switch"><span>${t('Réserver ma bulle à mes amis')}</span><input type="checkbox" role="switch" data-pc-switch="bubbleFriends" ${data.settings.bubbleFriends ? 'checked' : ''}></label>
      </section>
      <section>${heading('Couleurs du profil')}
        <div class="pc-colors"><label>${t('Première')}<input type="color" data-color="tint" value="${esc(p.tint)}"></label><label>${t('Deuxième')}<input type="color" data-color="accent" value="${esc(second(p))}"></label></div>
        ${p.photo ? `<div class="pc-duos"><span>${t('D’après ta photo')}</span>${ideas.length ? ideas.map((x) => duo(x, t('Couleurs de ta photo'))).join('') : `<small>${t('Aucune couleur trouvée.')}</small>`}</div>` : ''}
        <div class="pc-duos"><span>${t('Duos prêts')}</span>${duos.map((x, i) => duo(x, t('Duo') + ' ' + (i + 1))).join('')}</div>
        <p class="pc-hint">${t('Le texte reste lisible quelles que soient tes couleurs.')}</p>
      </section>
      <section>${heading('Mes cadres')}${mine.length ? `<ul class="pc-frames">${mine.map((id) => frameTile(p, id)).join('')}</ul>` : `<p class="pc-hint">${t('Ton inventaire est vide. Toi seul peux le voir.')}</p>`}</section>` +
      (store.length ? `<section>${heading('Boutique', `<em>${t('Gratuit')}</em>`)}<ul class="pc-frames">${store.map((id) => frameTile(p, id)).join('')}</ul></section>` : '') +
      `<section>${heading('Jeux favoris', `<em>${games.length} / ${limits.games}</em>`)}
        ${games.length ? `<ul class="pc-edit-games">${games.map((g, i) => `<li>${cartridge(g)}<span class="cut">${esc(g)}</span><button type="button" class="icon" data-pc="favorite" data-id="${i}" aria-pressed="${!i}" aria-label="${t('Mettre en premier')} · ${esc(g)}" title="${t('Mettre en premier')}">${icon('Star', 17)}</button><button type="button" class="icon" data-pc="ungame" data-id="${i}" aria-label="${t('Retirer')} · ${esc(g)}" title="${t('Retirer')}">${icon('X', 17)}</button></li>`).join('')}</ul>` : ''}
        ${games.length < limits.games ? `<form id="pc-game-form"><input type="text" id="pc-game" maxlength="${limits.game}" autocomplete="off" aria-label="${t('Nom du jeu')}" placeholder="${t('Nom du jeu')}"><button type="submit" class="secondary compact">${icon('Plus', 16)}${t('Ajouter')}</button></form>` : ''}
      </section>
      <button type="button" class="pc-line" data-pc="settings">${icon('UserRoundPen', 19)}<span>${t('Photo, bannière, bio et pronoms')}</span>${icon('ChevronRight', 16)}</button>`
    );
  }

  function tabs(p) {
    const list = [
      ['board', 'Tableau'],
      ['activity', 'Activité'],
    ];
    if (p.id === who) list.unshift(['custom', 'Personnaliser']);
    else list.push(['friends', 'Amis en commun', shared?.friends.length], ['spaces', 'Serveurs en commun', rooms(p).length]);
    return list;
  }
  const panes = { custom: customize, board, activity, friends: people, spaces };
  function panel(p) {
    return `<div class="pc-tabs" role="tablist" aria-label="${t('Sections du profil')}">${tabs(p)
      .map(
        ([id, title, n]) =>
          `<button type="button" role="tab" id="pc-tab-${id}" data-pc="tab" data-id="${id}" aria-selected="${id === tab}" aria-controls="pc-pane" tabindex="${id === tab ? 0 : -1}">${t(title)}${n ? `<em>${n}</em>` : ''}</button>`,
      )
      .join('')}</div><p id="form-error" role="alert"></p><div id="pc-pane" class="scroll" role="tabpanel" aria-labelledby="pc-tab-${tab}" tabindex="0">${panes[tab](p)}</div>`;
  }

  const active = () => shown !== null && dialog.open && dialog.classList.contains('pc-modal');
  const root = () => dialog.querySelector('.pc');
  // Repère de focus, pour rester au même endroit après un nouveau dessin.
  function spot() {
    const el = document.activeElement;
    if (!root()?.contains(el)) return null;
    if (el.id) return '#' + el.id;
    const d = el.dataset;
    if (d.color) return `[data-color="${d.color}"]`;
    if (d.pcSwitch) return `[data-pc-switch="${d.pcSwitch}"]`;
    return d.pc ? `[data-pc="${d.pc}"]${d.id ? `[data-id="${CSS.escape(d.id)}"]` : ''}` : null;
  }
  function draw(part = 'all') {
    const p = person(shown);
    if (!p || !root()) return;
    const at = spot(),
      pane = $('#pc-pane')?.scrollTop || 0,
      surface = root().querySelector('.pc-surface')?.scrollTop || 0;
    const typed = $('#pc-note')?.value;
    if (part !== 'panel') {
      root().querySelector('.pc-left').innerHTML = card(p);
      polishActions();
      if (typed !== undefined && $('#pc-note')) $('#pc-note').value = typed;
    }
    if (part !== 'card') root().querySelector('.pc-right').innerHTML = panel(p);
    root().querySelector('.pc-surface').scrollTop = surface;
    if ($('#pc-pane')) $('#pc-pane').scrollTop = pane;
    root().classList.toggle('pc-has-frame', !!p.frame);
    signature = JSON.stringify(p);
    if (at) root().querySelector(at)?.focus({ preventScroll: true });
  }
  // « Envoyer un message » devient l'action principale, écrite en toutes lettres.
  function polishActions() {
    const dmButton = root().querySelector('.pc-acts .kf-dm');
    if (!dmButton) return;
    dmButton.className = 'primary compact pc-dm';
    dmButton.title = t('Envoyer un message');
    dmButton.setAttribute('aria-label', t('Envoyer un message'));
    dmButton.insertAdjacentHTML('beforeend', `<span>${t('Message')}</span>`);
  }
  function analyse(p) {
    if (!p.photo || ideaPhoto === p.photo) return;
    ideaPhoto = p.photo;
    ideas = [];
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, 48, 48);
      ideas = KumoColors.suggest(ctx.getImageData(0, 0, 48, 48).data);
      if (active() && tab === 'custom') draw('panel');
    };
    image.src = p.photo;
  }
  async function open(p) {
    keepNote();
    const own = p.id === who,
      ticket = ++turn;
    shown = p.id;
    shared = null;
    tab = own ? 'custom' : 'board';
    dialog.dataset.person = p.id;
    if (own) analyse(p);
    modal(t('Profil de') + ' ' + p.name, '<div class="pc"><div class="pc-left"></div><div class="pc-right"></div></div>', 'pf-modal pc-modal');
    const close = dialog.querySelector('.modal-head .icon');
    close.title = t('Fermer');
    close.setAttribute('aria-label', t('Fermer'));
    draw();
    close.focus({ preventScroll: true });
    if (own) return;
    let found = { friends: [], since: null };
    try {
      found = (await KumoStore.account('signal', { type: 'mutual', member: p.id })) || found;
    } catch {}
    if (ticket !== turn || !active()) return;
    shared = found;
    draw();
  }

  async function act(op, text) {
    $('#form-error').textContent = '';
    if (!(await commit(op))) return false;
    render(atEnd());
    if (active()) draw();
    if (text) notify(t(text));
    return true;
  }
  const profile = (fields) => {
    const { name, avatar, status, activity } = me();
    return { type: 'profile', name, avatar, status, activity, ...fields };
  };
  // La saisie est gardée à part : la fenêtre peut être vidée avant sa fermeture.
  let pendingNote = null;
  function keepNote() {
    if (!pendingNote) return;
    const { id, text } = pendingNote;
    pendingNote = null;
    if (text.trim() === (data.settings.notes[id] || '')) return;
    commit({ type: 'note', member: id, text }).then((ok) => {
      if (ok && active() && shown === id && $('#pc-note-state')) $('#pc-note-state').textContent = t('Enregistrée');
    });
  }
  function select(id, focus) {
    tab = id;
    draw('panel');
    $('#pc-pane').scrollTop = 0;
    if (focus) $('#pc-tab-' + id).focus();
  }
  const picked = () => dialog.querySelector('[data-emoji-pick][aria-pressed="true"]')?.dataset.emojiPick || '';

  dialog.addEventListener('click', async (e) => {
    if (!active()) return;
    const presence = e.target.closest('[data-presence]');
    if (presence) return act(profile({ status: presence.dataset.presence }));
    const el = e.target.closest('[data-pc]');
    if (!el) return;
    const p = person(shown);
    switch (el.dataset.pc) {
      case 'tab':
        return select(el.dataset.id, true);
      case 'bubble':
        select('custom');
        return $('#pc-bubble').focus();
      case 'copy':
        return kit().copy(p.id).then((ok) => ok && notify(t('Identifiant copié.')));
      case 'manage':
        dialog.close();
        return kit().manage(p.id);
      case 'settings':
        dialog.close();
        return KumoSettings.open('personnaliser');
      case 'space':
        dialog.close();
        return visitServer(el.dataset.id);
      case 'emoji': {
        const on = el.getAttribute('aria-pressed') !== 'true';
        for (const other of dialog.querySelectorAll('[data-emoji-pick]')) other.setAttribute('aria-pressed', String(on && other === el));
        return;
      }
      case 'unbubble':
        return act({ type: 'bubble', clear: true }, 'Bulle retirée.');
      case 'duo':
        return act(profile({ tint: el.dataset.a, accent: el.dataset.b }));
      case 'frame':
        el.disabled = true;
        try {
          await KumoPrestige.frame(el.dataset.do, el.dataset.id);
          if (active()) draw();
          notify(t({ get: 'Cadre ajouté à ton inventaire.', wear: 'Cadre équipé.', remove: 'Cadre retiré.' }[el.dataset.do]));
        } catch (error) {
          el.disabled = false;
          showError(KumoI18n.message(error.message));
        }
        return;
      case 'favorite': {
        const list = [...p.games],
          [game] = list.splice(+el.dataset.id, 1);
        return act({ type: 'games', games: [game, ...list] });
      }
      case 'ungame':
        return act({ type: 'games', games: p.games.filter((_, i) => i !== +el.dataset.id) });
    }
  });
  dialog.addEventListener('submit', async (e) => {
    if (!active()) return;
    if (e.target.id === 'pc-bubble-form') {
      e.preventDefault();
      const text = $('#pc-bubble').value.trim(),
        emoji = picked();
      if (!text && !emoji) return showError(t('Écris quelques mots ou choisis un émoji.'));
      await act({ type: 'bubble', text, emoji }, 'Bulle publiée pour 24 heures.');
    } else if (e.target.id === 'pc-game-form') {
      e.preventDefault();
      const name = $('#pc-game').value.trim();
      if (!name) return;
      if (await act({ type: 'games', games: [...(me().games || []), name] })) $('#pc-game')?.focus();
    }
  });
  // Aperçu immédiat pendant le choix d'une couleur, enregistrement à la validation.
  dialog.addEventListener('input', (e) => {
    if (!active()) return;
    if (e.target.id === 'pc-note') {
      pendingNote = { id: shown, text: e.target.value };
      $('#pc-note-state').textContent = '';
    }
    if (!e.target.dataset.color) return;
    const p = { ...me(), [e.target.dataset.color]: e.target.value };
    if (e.target.dataset.color === 'tint') p.accent = dialog.querySelector('[data-color=accent]').value;
    root().querySelector('.pc-left').innerHTML = card(p);
  });
  dialog.addEventListener('change', async (e) => {
    if (!active()) return;
    if (e.target.id === 'pc-note') keepNote();
    const key = e.target.dataset.pcSwitch;
    if (key) await act({ type: 'preferences', values: { [key]: e.target.checked } });
    if (e.target.dataset.color) {
      const value = (name) => dialog.querySelector(`[data-color=${name}]`).value;
      await act(profile({ tint: value('tint'), accent: value('accent') }));
    }
  });
  dialog.addEventListener('keydown', (e) => {
    if (!active() || e.target.getAttribute('role') !== 'tab') return;
    const list = tabs(person(shown)).map(([id]) => id);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const next = step ? list[(list.indexOf(tab) + step + list.length) % list.length] : { Home: list[0], End: list.at(-1) }[e.key];
    if (!next) return;
    e.preventDefault();
    select(next, true);
  });
  dialog.addEventListener('focusout', (e) => {
    const menu = e.target.closest('.pc-status');
    if (menu && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  dialog.addEventListener('close', () => {
    if (shown === null || dialog.open) return;
    keepNote();
    shown = null;
    turn++;
  });
  // Suit les changements reçus du serveur sans interrompre une saisie en cours.
  function sync() {
    clearTimeout(timer);
    const until = Math.min(...data.people.map((p) => p.bubble?.until || Infinity));
    if (until < Infinity) timer = setTimeout(() => refresh(true), Math.max(1000, until - data.badgeClock + 500));
    if (!active()) return;
    const p = person(shown);
    if (!p || JSON.stringify(p) === signature) return;
    if (root().contains(document.activeElement) && document.activeElement.matches('input,textarea')) return;
    draw();
  }
  return { open, card, mini, pill, sync };
})();
