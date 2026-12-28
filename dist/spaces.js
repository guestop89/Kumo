'use strict';
window.KumoSpaces = (() => {
  const { templates, channels: starterRooms } = KumoSpacesModel;
  const errorLine = '<p id="form-error" role="alert"></p>';
  const back = () => `<button type="button" class="secondary sp-back" data-sp="back">${icon('ChevronRight', 16)}${T('Retour')}</button>`;
  const bubble = (symbol, tone = '') => `<span class="sp-symbol ${tone}">${icon(symbol, 22)}</span>`;
  const step = (title, body) => modal(title, `<div class="sp-body">${body}</div>`, 'sp-window');
  function optionButton(key, symbol, title, caption, tint = '') {
    return `<button type="button" class="sp-choice" data-sp="${key}">
      ${bubble(symbol, tint)}<span><strong>${esc(T(title))}</strong><small>${esc(T(caption))}</small></span>${icon('ChevronRight', 18)}
    </button>`;
  }
  function bind(key, fn) {
    dialog.querySelector('[data-sp="' + key + '"]').onclick = fn;
  }
  function submit(form, fn) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]');
      if (btn.disabled) return;
      btn.disabled = true;
      const err = form.querySelector('#form-error');
      if (err) err.textContent = '';
      try {
        await fn(new FormData(form));
      } catch (error) {
        showError(error.message);
      } finally {
        btn.disabled = false;
      }
    };
  }
  function create() {
    const draft = {
      name: TR('Serveur de {name}', { name: me().name }).slice(0, 32),
      template: '',
      audience: 'later',
      photo: '',
    };
    function selectTemplate() {
      step(
        'Créer un serveur',
        `
        <p class="hint">Un espace pour discuter avec tes proches ou réunir une communauté.</p>
        ${optionButton('blank', 'Plus', 'Partir de zéro', 'Un salon texte et un salon vocal', 'sp-primary')}
        <h3>${T('Choisir un modèle')}</h3>
        <div class="sp-grid">${templates
          .slice(1)
          .map(
            (t) =>
              `<button type="button" data-sp="${t.id}" title="${esc(T(t.label))}">
            ${bubble(t.icon, 'sp-' + t.id)}<span>${esc(T(t.label))}</span>
          </button>`,
          )
          .join('')}</div>
        <div class="sp-invitation"><span>${T('Déjà une invitation ?')}</span>
        <button type="button" class="secondary" data-sp="join">${T('Rejoindre un serveur')}${icon('ChevronRight', 16)}</button></div>`,
      );
      for (const t of templates)
        bind(t.id, () => {
          draft.template = t.id;
          audience();
        });
      bind('join', () => join(selectTemplate));
    }

    function audience() {
      step(
        'Qui veux-tu réunir ?',
        `
        <p class="hint">Ce choix adapte les salons de départ. Dans tous les cas, ton serveur reste sur invitation.</p>
        ${optionButton('friends', 'UsersRound', 'Mes amis et moi', 'Un salon en plus pour partager vos souvenirs', 'sp-circle')}
        ${optionButton('community', 'Megaphone', 'Un club ou une communauté', 'Deux salons dédiés à l’accueil et aux annonces', 'sp-club')}
        <div class="form-actions">${back()}<button type="button" class="secondary sp-link" data-sp="later">Passer cette étape</button></div>`,
      );
      bind('back', selectTemplate);
      for (const key of ['friends', 'community', 'later'])
        bind(key, () => {
          draft.audience = key;
          identity();
        });
    }

    function identity() {
      const rooms = starterRooms(draft.template, draft.audience);
      step(
        'Personnalise ton serveur',
        `<form autocomplete="off" id="sp-create">
        ${field('Nom du serveur', 'name', 'Ex. Les noctambules', draft.name, 32)}
        <div data-sp-image></div>
        <h3>${TR('{n} salons de départ', { n: rooms.length })}</h3>
        <div class="sp-rooms">${rooms.map((c) => `<span>${icon(c.icon, 14)}${esc(c.name)}</span>`).join('')}</div>
        ${errorLine}<div class="form-actions">${back()}<button type="submit" class="primary">Créer le serveur</button></div>
        </form>`,
      );
      const form = $('#sp-create');
      attachPhoto(form, draft);
      form.elements.namedItem('name').select();
      const save = (values) => {
        draft.name = values.get('name');
        draft.photo = values.get('photo');
      };
      bind('back', () => {
        save(new FormData(form));
        audience();
      });
      submit(form, async (values) => {
        save(values);
        const id = KumoStore.uuid();
        if (!(await commit({ type: 'space-create', id, ...draft }))) return;
        if (!form.isConnected || !dialog.open) return render(atEnd());
        dialog.close();
        visitServer(id);
        notify('Serveur créé.');
      });
    }
    selectTemplate();
  }

  // Conversion locale en vignette carrée. Le fichier original n’est pas stocké.
  async function thumbnail(file) {
    if (!/^image\/(?:png|jpeg|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024)
      throw Error('Choisis une image PNG, JPG ou WebP de 5 Mo maximum.');
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) throw Error('Impossible de lire cette image.');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const side = Math.min(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        192,
        192,
      );
      return KumoSpacesModel.photo(canvas.toDataURL('image/webp', 0.86));
    } finally {
      bitmap.close();
    }
  }

  function attachPhoto(form, initial) {
    const slot = form.querySelector('[data-sp-image]');
    slot.insertAdjacentHTML(
      'beforeend',
      `<div class="sp-photo">
      <input type="hidden" name="photo">
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="${T('Choisir une image')}">
      <button type="button" class="sp-preview" title="${T('Choisir une image')}" aria-label="${T('Choisir une image')}"></button>
      <div>
        <button type="button" class="sp-upload">${icon('Image', 16)}<span></span></button>
        <small>${T('PNG, JPG ou WebP · 5 Mo max.')}</small>
      </div>
      <button type="button" class="icon sp-remove" title="${T('Retirer l’image')}" aria-label="${T('Retirer l’image')}">${icon('X', 17)}</button>
    </div>`,
    );
    const el = form.querySelector('.sp-photo');
    const input = el.querySelector('input[type=file]');
    const value = el.querySelector('input[name=photo]');
    const submit = form.querySelector('[type=submit]');
    const upload = el.querySelector('.sp-upload');
    const preview = el.querySelector('.sp-preview');
    const remove = el.querySelector('.sp-remove');
    const name = form.elements.namedItem('name');
    value.value = initial.photo || '';
    function paint() {
      preview.innerHTML = KumoGroups.symbol({ photo: value.value, name: name.value });
      upload.querySelector('span').textContent = T(value.value ? 'Changer l’image' : 'Importer une image');
      remove.hidden = !value.value;
    }
    function clear() {
      value.value = '';
      input.value = '';
      paint();
    }
    name.addEventListener('input', paint);
    remove.onclick = clear;
    upload.onclick = preview.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const error = form.querySelector('#form-error');
      error.textContent = '';
      submit.disabled = upload.disabled = preview.disabled = remove.disabled = true;
      try {
        value.value = await thumbnail(file);
        paint();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        input.value = '';
        submit.disabled = upload.disabled = preview.disabled = remove.disabled = false;
      }
    };
    paint();
  }

  function join(onBack = create) {
    step(
      'Rejoindre un serveur',
      `<form id="sp-join" autocomplete="off">
      <p class="hint">Saisis le code que tu as reçu.</p>
      <label class="field">Code d’invitation
        <input type="text" name="code" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX" maxlength="128" autocorrect="off" spellcheck="false" required>
      </label>
      <div class="sp-joining">${face(me(), 34)}<div><small>${T('Tu rejoindras le serveur avec ce profil')}</small>${username(me())}</div></div>
      ${errorLine}
      <div class="form-actions">${back()}<button class="primary" type="submit">Rejoindre</button></div></form>`,
    );
    bind('back', typeof onBack === 'function' ? onBack : create);
    const form = $('#sp-join');
    submit(form, async (values) => {
      if (!(await commit({ type: 'space-join', code: values.get('code') }))) return;
      const s = data.servers.find((s) => s.id === data.joinedSpace);
      if (!s || !form.isConnected || !dialog.open) return render(atEnd());
      dialog.close();
      visitServer(s.id);
      notify(TR('Tu as rejoint « {name} ».', { name: s.name }));
    });
  }

  function invite() {
    const s = server();
    if (!KumoSpacesModel.can(s, who, 'invite')) return;
    const friends = allDms().filter((p) => !s.members.includes(p.id));
    const code = data.spaceInvites?.find((i) => i.server === s.id && i.expiresAt > Date.now());
    const locationHint =
      !KumoStore.desktop && !KumoStore.shared
        ? 'Dans cet aperçu local, le code fonctionne entre comptes du même navigateur.'
        : 'Le code fonctionne pour les comptes connectés au même service Kumo.';
    step(
      TR('Inviter sur « {name} »', { name: s.name }),
      `<div id="sp-invite">
      <p class="hint">Les nouveaux membres pourront lire l’historique des salons auxquels ils ont accès.</p>
      <h3>${T('Code d’invitation')}</h3>
      ${
        code
          ? `<div class="sp-code">
          <input readonly value="${esc(code.code)}" aria-label="${T('Code d’invitation')}">
          <button type="button" class="icon" data-sp="copy" aria-label="${T('Copier le code')}" title="${T('Copier le code')}">${icon('Copy', 18)}</button>
        </div>
        <div class="sp-usage"><small>${TR('Expire le {date}', { date: new Date(code.expiresAt).toLocaleString(KumoI18n.code, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })} · ${KumoGroups.plural(code.limit || code.uses, '{n} utilisation', '{n} utilisations', code.uses + (code.limit ? ' / ' + code.limit : ''))}</small>
          <button type="button" class="danger" data-sp="revoke">${T('Révoquer')}</button></div>
        <div id="sp-status" role="status"></div>
        <div id="sp-confirm" hidden>
          <p class="hint">Ce code cessera de fonctionner immédiatement. Les membres actuels garderont leur accès.</p>
          <div class="form-actions"><button type="button" class="secondary" data-sp="cancel">Annuler</button>
          <button type="button" class="primary" data-sp="confirm">Révoquer le code</button></div>
        </div>`
          : `<form id="sp-issue">
        <div class="sp-selects">
          <label class="field">Validité<select name="hours">
            <option value="1">${T('1 heure')}</option><option value="24">${T('24 heures')}</option><option value="168" selected>${T('7 jours')}</option>
          </select></label>
          <label class="field">Utilisations<select name="limit">
            <option value="0">${T('Illimitées')}</option><option value="1">${T('Une seule')}</option><option>5</option><option>10</option><option>25</option>
          </select></label>
        </div>
        <button type="submit" class="primary wide">${icon('KeyRound', 17)}${T('Générer le code')}</button>
      </form>`
      }
      ${errorLine}<small class="sp-note">${T(locationHint)}</small>
      <div class="sp-friends-head"><h3>${T('Ajouter des amis')}</h3><button type="button" class="icon" data-act="add-friend" title="${T('Ajouter un ami')}" aria-label="${T('Ajouter un ami')}">${icon('UserRoundPlus', 18)}</button></div>
      ${
        friends.length
          ? `<div class="sp-friends scroll">
        ${friends
          .map(
            (p) => `<button type="button" class="option" data-act="invite" data-id="${p.id}">
          ${face(p, 32, true)}${username(p)}<span>${T('Ajouter')}</span>
        </button>`,
          )
          .join('')}
        </div>`
          : '<small>' + T('Aucun autre ami à ajouter pour le moment.') + '</small>'
      }
    </div>`,
    );
    const container = $('#sp-invite');
    const open = () => container.isConnected && dialog.open && sid === s.id;
    if (!code) {
      submit($('#sp-issue'), async (values) => {
        if (
          (await commit({
            type: 'space-invite',
            server: s.id,
            hours: Number(values.get('hours')),
            limit: Number(values.get('limit')),
          })) &&
          open()
        )
          invite();
      });
      return;
    }
    const input = container.querySelector('.sp-code input');
    input.onclick = () => input.select();
    bind('copy', async () => {
      const status = container.querySelector('#sp-status');
      if (code.expiresAt <= Date.now()) return invite();
      try {
        await navigator.clipboard.writeText(code.code);
        status.textContent = T('Code copié.');
      } catch {
        input.focus();
        input.select();
        status.textContent = T('Le code est sélectionné. Copie-le depuis ce champ.');
      }
    });
    bind('revoke', () => {
      $('#sp-confirm').hidden = false;
    });
    bind('cancel', () => {
      $('#sp-confirm').hidden = true;
    });
    bind('confirm', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      if ((await commit({ type: 'space-revoke', server: s.id, code: code.code })) && open()) invite();
      btn.disabled = false;
    });
    // Les votes et messages ne doivent pas déplacer le focus dans une fenêtre d’invitation.
    // On rafraîchit uniquement si le compteur ou la validité de ce code change.
    const watch = setInterval(() => {
      if (!open()) return clearInterval(watch);
      const next = data.spaceInvites?.find((i) => i.server === s.id);
      if (next?.code !== code.code || next.uses !== code.uses || code.expiresAt <= Date.now()) {
        clearInterval(watch);
        invite();
      }
    }, 1000);
  }

  const { can, rolesOf, defaults, shared, permissions } = KumoSpacesModel;
  const labels = {
    write: 'Écrire et modifier ses messages',
    attach: 'Joindre des fichiers',
    react: 'Ajouter des réactions',
    poll: 'Créer des sondages',
    pin: 'Épingler des messages',
    voice: 'Rejoindre le vocal',
    mention: 'Mentionner @everyone',
    invite: 'Inviter et gérer les codes',
    emoji: 'Gérer les émojis et stickers',
    moderate: 'Supprimer des messages et clore des sondages',
    remove: 'Exclure les membres de rang inférieur',
    admin: 'Administrer ce serveur',
  };
  const admin = () => can(server(), who, 'admin');
  function allowed(right) {
    if (!sid) return true;
    if (!data.moderation) {
      if (server()?.localLock && !admin()) return false;
      if (server()?.readOnly || data.rules?.posting === false) return false;
      const rule = { attach: 'images', react: 'reactions', poll: 'polls' }[right];
      if (rule && data.rules?.[rule] === false) return false;
    }
    return KumoGroups.isGroup() || can(server(), who, right, channel());
  }
  const chip = (role) =>
    `<span class="sp-role" title="${esc(TR('Rôle du serveur · {name}', { name: role.name }))}" style="--role:${role.color}">${KumoDecor.role(data.servers.find((s) => s.roles?.some((r) => r.id === role.id)), role.id)}${esc(role.name)}</span>`;
  function badge(id) {
    const role = rolesOf(server(), id)[0];
    return role ? chip(role) : '';
  }
  const badges = (id) => rolesOf(server(), id).map(chip).join('');
  function composer() {
    const chat = $('#chat');
    chat.classList.toggle('sp-readonly', !allowed('write'));
    chat.classList.toggle('sp-no-react', !allowed('react'));
    $('.attach').disabled = !!editId || !allowed('attach');
    if (!allowed('poll')) $('#kg-poll').hidden = true;
    if (!$('#sp-notice'))
      $('#composer').insertAdjacentHTML(
        'beforebegin',
        `<div id="sp-notice">${icon('LockKeyhole', 16)} <span></span></div>`,
      );
    $('#sp-notice span').textContent = T('Ce salon est en lecture seule.');
  }

  const { categories, categoryOf } = KumoSpacesModel;
  const byCategory = (s, id) => s.channels.filter((c) => categoryOf(c) === id);
  // Un nom de départ se traduit tant que personne n'a modifié la catégorie (elle reçoit alors une couleur).
  const categoryName = (c) => (!c.color && KumoSpacesModel.categoryNames[c.id] === c.name ? T(c.name) : c.name);
  // Libellés fixes placés par model.js en fin de détail du journal.
  const auditLabels = ['Aucun rôle', 'Micro bloqué', 'Micro autorisé', 'Écoute bloqué', 'Écoute autorisé'];
  function categoryMarkup(s, category) {
    const { id, color } = category,
      name = categoryName(category);
    const list = byCategory(s, id);
    if (!list.length && (!admin() || (id === '0' && !color))) return '';
    const closed = folded.has(s.id + id);
    return `<section class="group" style="--sp-color:${color || s.color || 'var(--accent)'}">
      <div class="category" data-category="${id}">
        <button data-act="collapse" data-id="${id}" aria-expanded="${!closed}">
          ${icon(closed ? 'ChevronRight' : 'ChevronDown', 15)}<span class="cut">${esc(name)}</span>
        </button>
        ${
          admin()
            ? `<button class="icon sp-edit-category" title="${T('Modifier la catégorie')}" aria-label="${esc(TR('Modifier {name}', { name }))}">${icon('Pencil', 14)}</button>` +
              button('add-channel', 'Plus', T('Créer un salon') + ' · ' + name, id, '', 17)
            : ''
        }
      </div>
      ${list
        .filter((c) => !closed || cid === c.id || Voice.room === c.id)
        .map((c) => {
          const count = unread(c.id),
            active = cid === c.id,
            audio = c.group === 2;
          const state = active ? ' active' : Voice.room === c.id ? ' connected' : '';
          return `<button class="channel${state}${count ? ' unread' : ''}" data-act="${audio ? 'voice' : 'channel'}"
            data-id="${c.id}" aria-pressed="${active || Voice.room === c.id}" style="--sp-room:${c.color || 'var(--sp-color)'}">
            ${KumoDecor.room(s, c)}<span class="cut">${esc(c.name)}</span>
            ${KumoMessages.badge(c.id)}${count > 1 ? '<span class="count">' + count + '</span>' : count ? '<span class="new-dot"></span>' : muted[profileKey(c.id)] ? icon('BellOff', 15) : ''}
          </button>${audio ? KumoRoom.rows(s, c) : ''}`;
        })
        .join('')}
      ${!closed && !list.length ? '<button class="add-first" data-act="add-channel" data-id="' + id + '">' + icon('Plus', 16) + T('Créer un salon') + '</button>' : ''}
    </section>`;
  }

  function sidebar(s) {
    $('#channels').innerHTML =
      categories(s)
        .map((c) => categoryMarkup(s, c))
        .join('') +
      (admin()
        ? `<button class="add-first sp-new-category" data-act="add-category">${icon('Plus', 16)}${T('Créer une catégorie')}</button>`
        : '');
    if (s.color) $('#server .banner')?.style.setProperty('--sp-server', s.color);
    for (const header of document.querySelectorAll('#channels [data-category]')) {
      if (!admin()) break;
      const key = header.dataset.category;
      header.querySelector('.sp-edit-category').onclick = () => KumoSpaceSettings.category(key);
      header.oncontextmenu = (e) => {
        e.preventDefault();
        KumoSpaceSettings.category(key);
      };
      header.ondragover = (e) => {
        if (!$('#channels .sp-dragging')) return;
        e.preventDefault();
        clearDrop();
        header.classList.add('sp-after');
      };
      header.ondragleave = (e) => {
        if (!header.contains(e.relatedTarget)) clearDrop();
      };
      header.ondrop = (e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData('application/x-kumo-room');
        clearDrop();
        if (id && id === $('#channels .sp-dragging')?.dataset.id) move(id, key, null);
      };
    }
    $('#server').insertAdjacentHTML(
      'beforeend',
      button('kg-settings', 'Settings', T('Paramètres du serveur'), '', 'sp-gear', 18),
    );
    for (const row of document.querySelectorAll('#channels .channel')) {
      const room = s.channels.find((c) => c.id === row.dataset.id);
      if (!room) continue;
      if (room.access != null || (room.group !== 2 && room.writers != null))
        row.insertAdjacentHTML(
          'beforeend',
          `<span class="sp-lock" title="${T(room.access != null ? 'Accès limité' : 'Écriture limitée')}">${icon('LockKeyhole', 14)}</span>`,
        );
      if (!admin()) continue;
      row.title = T('Glisse pour déplacer · Clic droit pour modifier · Alt + ↑ ou ↓');
      row.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
      row.draggable = true;
      row.oncontextmenu = (e) => {
        e.preventDefault();
        if (admin()) KumoSpaceSettings.room(room.id);
      };
      row.onkeydown = (e) => {
        if (e.altKey && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          nudge(room.id, e.key === 'ArrowUp' ? -1 : 1);
        }
      };
      row.ondragstart = (e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/x-kumo-room', room.id);
        row.classList.add('sp-dragging');
      };
      row.ondragend = () => {
        row.classList.remove('sp-dragging');
        clearDrop();
      };
      row.ondragover = (e) => {
        const source = $('#channels .sp-dragging');
        clearDrop();
        if (!source || source === row) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const r = row.getBoundingClientRect();
        row.classList.add(e.clientY > r.top + r.height / 2 ? 'sp-after' : 'sp-before');
      };
      row.ondragleave = (e) => {
        if (!row.contains(e.relatedTarget)) clearDrop();
      };
      row.ondrop = (e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData('application/x-kumo-room');
        const after = row.classList.contains('sp-after');
        clearDrop();
        if (!id || id !== $('#channels .sp-dragging')?.dataset.id || id === room.id) return;
        const others = byCategory(s, categoryOf(room)).filter((c) => c.id !== id);
        const next = others[others.findIndex((c) => c.id === room.id) + Number(after)];
        move(id, categoryOf(room), next?.id);
      };
    }
    KumoSpaceSettings.gears(s);
  }
  function clearDrop() {
    document
      .querySelectorAll('#channels .sp-before,#channels .sp-after')
      .forEach((el) => el.classList.remove('sp-before', 'sp-after'));
  }
  function nudge(id, delta) {
    const current = channels().find((c) => c.id === id);
    if (!current) return;
    const group = categoryOf(current);
    const peers = byCategory(server(), group);
    const i = peers.findIndex((c) => c.id === id);
    if (i < 0 || !peers[i + delta]) return;
    return move(id, group, peers[i + (delta === 1 ? 2 : -1)]?.id);
  }
  async function move(id, group, before) {
    const space = sid;
    if (
      !admin() ||
      !(await commit({ type: 'space-move', server: space, id, category: group, before: before ?? null }))
    )
      return;
    if (sid !== space) return;
    folded.delete(sid + group);
    drawSidebar();
    $('#channels [data-id="' + id + '"]')?.focus();
  }

  return {
    create,
    invite,
    join,
    attachPhoto,
    // Pages de réglages : space-settings.js, chargé ensuite.
    settings: (tab, focus) => KumoSpaceSettings.open(tab, focus),
    labels,
    auditLabels,
    categoryName,
    sidebar,
    composer,
    badge,
    badges,
    allowed,
  };
})();
