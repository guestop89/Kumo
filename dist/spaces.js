'use strict';
window.KumoSpaces = (() => {
  const { templates, channels: starterRooms } = KumoSpacesModel;
  const errorLine = '<p id="form-error" role="alert"></p>';
  const back = `<button type="button" class="secondary sp-back" data-sp="back">${icon('ChevronRight', 16)}Retour</button>`;
  const bubble = (symbol, tone = '') => `<span class="sp-symbol ${tone}">${icon(symbol, 22)}</span>`;
  const step = (title, body) => modal(title, `<div class="sp-body">${body}</div>`, 'sp-window');
  function optionButton(key, symbol, title, caption, tint = '') {
    return `<button type="button" class="sp-choice" data-sp="${key}">
      ${bubble(symbol, tint)}<span><strong>${esc(title)}</strong><small>${esc(caption)}</small></span>${icon('ChevronRight', 18)}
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
      name: ('Serveur de ' + me().name).slice(0, 32),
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
        <h3>Choisir un modèle</h3>
        <div class="sp-grid">${templates
          .slice(1)
          .map(
            (t) =>
              `<button type="button" data-sp="${t.id}" title="${esc(t.label)}">
            ${bubble(t.icon, 'sp-' + t.id)}<span>${esc(t.label)}</span>
          </button>`,
          )
          .join('')}</div>
        <div class="sp-invitation"><span>Déjà une invitation ?</span>
        <button type="button" class="secondary" data-sp="join">Rejoindre un serveur${icon('ChevronRight', 16)}</button></div>`,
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
        <div class="form-actions">${back}<button type="button" class="secondary sp-link" data-sp="later">Passer cette étape</button></div>`,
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
        <h3>${rooms.length} salons de départ</h3>
        <div class="sp-rooms">${rooms.map((c) => `<span>${icon(c.icon, 14)}${esc(c.name)}</span>`).join('')}</div>
        ${errorLine}<div class="form-actions">${back}<button type="submit" class="primary">Créer le serveur</button></div>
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
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Image de l’espace">
      <button type="button" class="sp-preview" title="Choisir une image" aria-label="Choisir une image"></button>
      <div>
        <button type="button" class="sp-upload">${icon('Image', 16)}<span></span></button>
        <small>PNG, JPG ou WebP · 5 Mo max.</small>
      </div>
      <button type="button" class="icon sp-remove" title="Retirer l’image" aria-label="Retirer l’image">${icon('X', 17)}</button>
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
      upload.querySelector('span').textContent = value.value ? 'Changer l’image' : 'Importer une image';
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
      <div class="sp-joining">${face(me(), 34)}<div><small>Tu rejoindras le serveur avec ce profil</small>${username(me())}</div></div>
      ${errorLine}
      <div class="form-actions">${back}<button class="primary" type="submit">Rejoindre</button></div></form>`,
    );
    bind('back', typeof onBack === 'function' ? onBack : create);
    const form = $('#sp-join');
    submit(form, async (values) => {
      if (!(await commit({ type: 'space-join', code: values.get('code') }))) return;
      const s = data.servers.find((s) => s.id === data.joinedSpace);
      if (!s || !form.isConnected || !dialog.open) return render(atEnd());
      dialog.close();
      visitServer(s.id);
      notify('Tu as rejoint « ' + s.name + ' ».');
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
      'Inviter sur « ' + s.name + ' »',
      `<div id="sp-invite">
      <p class="hint">Les nouveaux membres pourront lire l’historique des salons auxquels ils ont accès.</p>
      <h3>Code d’invitation</h3>
      ${
        code
          ? `<div class="sp-code">
          <input readonly value="${esc(code.code)}" aria-label="Code d’invitation">
          <button type="button" class="icon" data-sp="copy" aria-label="Copier le code" title="Copier le code">${icon('Copy', 18)}</button>
        </div>
        <div class="sp-usage"><small>Expire le ${new Date(code.expiresAt).toLocaleString('fr-FR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${code.uses}${code.limit ? ' / ' + code.limit : ''} ${(code.limit || code.uses) > 1 ? 'utilisations' : 'utilisation'}</small>
          <button type="button" class="danger" data-sp="revoke">Révoquer</button></div>
        <div id="sp-status" role="status"></div>
        <div id="sp-confirm" hidden>
          <p class="hint">Ce code cessera de fonctionner immédiatement. Les membres actuels garderont leur accès.</p>
          <div class="form-actions"><button type="button" class="secondary" data-sp="cancel">Annuler</button>
          <button type="button" class="primary" data-sp="confirm">Révoquer le code</button></div>
        </div>`
          : `<form id="sp-issue">
        <div class="sp-selects">
          <label class="field">Validité<select name="hours">
            <option value="1">1 heure</option><option value="24">24 heures</option><option value="168" selected>7 jours</option>
          </select></label>
          <label class="field">Utilisations<select name="limit">
            <option value="0">Illimitées</option><option value="1">Une seule</option><option>5</option><option>10</option><option>25</option>
          </select></label>
        </div>
        <button type="submit" class="primary wide">${icon('KeyRound', 17)}Générer le code</button>
      </form>`
      }
      ${errorLine}<small class="sp-note">${locationHint}</small>
      <div class="sp-friends-head"><h3>Ajouter des amis</h3><button type="button" class="icon" data-act="add-friend" title="Ajouter un ami" aria-label="Ajouter un ami">${icon('UserRoundPlus', 18)}</button></div>
      ${
        friends.length
          ? `<div class="sp-friends scroll">
        ${friends
          .map(
            (p) => `<button type="button" class="option" data-act="invite" data-id="${p.id}">
          ${face(p, 32, true)}${username(p)}<span>Ajouter</span>
        </button>`,
          )
          .join('')}
        </div>`
          : '<small>Aucun autre ami à ajouter pour le moment.</small>'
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
        status.textContent = 'Code copié.';
      } catch {
        input.focus();
        input.select();
        status.textContent = 'Le code est sélectionné. Copie-le depuis ce champ.';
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

  const { can, rolesOf, defaults, permissions } = KumoSpacesModel;
  const labels = {
    write: 'Écrire et modifier ses messages',
    attach: 'Joindre des images',
    react: 'Ajouter des réactions',
    poll: 'Créer des sondages',
    pin: 'Épingler des messages',
    voice: 'Rejoindre le vocal',
    invite: 'Inviter et gérer les codes',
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
    `<span class="sp-role" title="Rôle du serveur · ${esc(role.name)}" style="--role:${role.color}">${esc(role.name)}</span>`;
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
        `<div id="sp-notice">${icon('LockKeyhole', 16)} Ce salon est en lecture seule.</div>`,
      );
  }

  const { categories, categoryOf } = KumoSpacesModel;
  const byCategory = (s, id) => s.channels.filter((c) => categoryOf(c) === id);
  function categoryMarkup(s, category) {
    const { id, name, color } = category;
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
            ? `<button class="icon sp-edit-category" title="Modifier la catégorie" aria-label="Modifier ${esc(name)}">${icon('Pencil', 14)}</button>` +
              button('add-channel', 'Plus', 'Créer un salon · ' + name, id, '', 17)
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
            ${icon(c.icon, 20)}<span class="cut">${esc(c.name)}</span>
            ${count > 1 ? '<span class="count">' + count + '</span>' : count ? '<span class="new-dot"></span>' : muted[profileKey(c.id)] ? icon('BellOff', 15) : ''}
          </button>${audio ? KumoVoiceControls.rows(s, c) : ''}`;
        })
        .join('')}
      ${!closed && !list.length ? '<button class="add-first" data-act="add-channel" data-id="' + id + '">' + icon('Plus', 16) + 'Créer un salon</button>' : ''}
    </section>`;
  }

  function sidebar(s) {
    $('#channels').innerHTML =
      categories(s)
        .map((c) => categoryMarkup(s, c))
        .join('') +
      (admin()
        ? `<button class="add-first sp-new-category" data-act="add-category">${icon('Plus', 16)}Créer une catégorie</button>`
        : '');
    if (s.color) $('#server .banner')?.style.setProperty('--sp-server', s.color);
    for (const header of document.querySelectorAll('#channels [data-category]')) {
      if (!admin()) break;
      const key = header.dataset.category;
      header.querySelector('.sp-edit-category').onclick = () => editCategory(key);
      header.oncontextmenu = (e) => {
        e.preventDefault();
        editCategory(key);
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
        if (id && id === $('#channels .sp-dragging')?.dataset.id) move(id, key, null, false);
      };
    }
    $('#server').insertAdjacentHTML(
      'beforeend',
      button('kg-settings', 'Settings', 'Paramètres du serveur', '', 'sp-gear', 18),
    );
    for (const row of document.querySelectorAll('#channels .channel')) {
      const room = s.channels.find((c) => c.id === row.dataset.id);
      if (!room) continue;
      if (room.access != null || (room.group !== 2 && room.writers != null))
        row.insertAdjacentHTML(
          'beforeend',
          `<span class="sp-lock" title="${room.access != null ? 'Accès limité' : 'Écriture limitée'}">${icon('LockKeyhole', 14)}</span>`,
        );
      if (!admin()) continue;
      row.title = 'Glisse pour déplacer · Clic droit pour modifier · Alt + ↑ ou ↓';
      row.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
      row.draggable = true;
      row.oncontextmenu = (e) => {
        e.preventDefault();
        if (admin()) editChannel(room.id);
      };
      row.onkeydown = (e) => {
        if (e.altKey && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          nudge(room.id, e.key === 'ArrowUp' ? -1 : 1, false);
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
        move(id, categoryOf(room), next?.id, false);
      };
    }
  }
  function clearDrop() {
    document
      .querySelectorAll('#channels .sp-before,#channels .sp-after')
      .forEach((el) => el.classList.remove('sp-before', 'sp-after'));
  }
  function nudge(id, delta, inSettings) {
    const current = channels().find((c) => c.id === id);
    if (!current) return;
    const group = categoryOf(current);
    const peers = byCategory(server(), group);
    const i = peers.findIndex((c) => c.id === id);
    if (i < 0 || !peers[i + delta]) return;
    return move(id, group, peers[i + (delta === 1 ? 2 : -1)]?.id, inSettings);
  }
  async function move(id, group, before, inSettings) {
    const space = sid;
    if (
      !admin() ||
      !(await commit({ type: 'space-move', server: space, id, category: group, before: before ?? null }))
    )
      return;
    if (sid !== space) return;
    folded.delete(sid + group);
    drawSidebar();
    if (inSettings && dialog.open) settings('rooms', id);
    else $('#channels [data-id="' + id + '"]')?.focus();
  }

  const nav = { home: 'Général', rooms: 'Salons', roles: 'Rôles', members: 'Membres' };
  const action = (act, label, symbol = '', key = '', cls = 'secondary') =>
    `<button type="button" class="${cls}" data-manage="${act}" data-key="${key}">${symbol ? icon(symbol, 16) : ''}${esc(label)}</button>`;
  const arrows = (key, kind, up, down, title) =>
    [-1, 1]
      .map(
        (delta) => `
    <button type="button" class="icon sp-arrow" data-manage="${kind}" data-key="${key}" data-delta="${delta}"
      title="${delta < 0 ? 'Monter' : 'Descendre'}" aria-label="${delta < 0 ? 'Monter' : 'Descendre'} ${esc(title)}" ${(delta < 0 ? up : down) ? '' : 'disabled'}>${icon('ArrowDown', 16)}</button>`,
      )
      .join('');
  const finish = (label = 'Enregistrer', tab = '') =>
    errorLine +
    `<div class="form-actions">${tab ? action('tab', 'Retour', '', tab) : '<button type="button" class="secondary" data-act="close">Annuler</button>'}<button type="submit" class="primary">${label}</button></div>`;
  const heading = (name, action = '') => `<div class="kg-section"><span>${esc(name)}</span>${action}</div>`;
  function mount(tab, body, save) {
    const space = sid;
    modal(
      'Paramètres du serveur',
      `
      <nav class="sp-tabs" aria-label="Paramètres du serveur">${Object.entries(
        admin() ? { ...nav, console: 'Console' } : nav,
      )
        .map(
          ([id, name]) =>
            `<button type="button" data-manage="tab" data-key="${id}" aria-pressed="${tab === id}">${name}</button>`,
        )
        .join('')}</nav>
      <form class="sp-body" id="sp-manage" autocomplete="off">${body}${!save ? errorLine : ''}</form>`,
      'sp-window sp-manager',
    );
    const form = $('#sp-manage');
    form.parentElement.querySelectorAll('[data-manage]').forEach(
      (el) =>
        (el.onclick = async () => {
          if (sid !== space || !server()) return dialog.close();
          const { manage, key, delta } = el.dataset;
          switch (manage) {
            case 'tab':
              return settings(key);
            case 'room':
              return editChannel(key);
            case 'room-new':
              return editChannel(null, key);
            case 'category':
              return editCategory(key);
            case 'category-delete':
              return deleteCategory(key);
            case 'category-move':
              if (
                await commit({ type: 'space-rank-category', server: space, id: key, delta: Number(delta) })
              ) {
                drawSidebar();
                if (form.isConnected && dialog.open) settings('rooms', key);
              }
              break;
            case 'soundboard':
              return KumoSoundboard.open(space);
            case 'voice':
              return KumoVoiceControls.controls(space, Number(key), () => settings('members', key));
            case 'room-move':
              return nudge(key, Number(delta), true);
            case 'role':
              return editRole(key);
            case 'role-delete':
              return deleteRole(key);
            case 'member':
              return assign(Number(key));
            case 'role-move':
              if (await commit({ type: 'space-rank', server: space, id: key, delta: Number(delta) })) {
                render(atEnd());
                if (form.isConnected && dialog.open) settings('roles', key);
              }
              break;
          }
        }),
    );
    if (save)
      submit(form, async (v) => {
        if (sid !== space || !server()) return dialog.close();
        const result = save(v);
        if (!result || !(await commit({ ...result.op, server: space }))) return;
        if (KumoGroups.reconcile()) return;
        if (result.op.category != null) folded.delete(space + result.op.category);
        render(atEnd());
        if (!form.isConnected || !dialog.open) return;
        if (result.tab) settings(result.tab, result.focus);
        else {
          dialog.close();
          if (result.go) go(space, result.go);
          notify(result.note || 'Modifications enregistrées.');
        }
      });
    return form;
  }
  function showConsole(s) {
    const report = data.serverConsole?.[s.id];
    if (!admin() || !report) return dialog.close();
    const idText = (id) => 'K-' + String(id).padStart(6, '0');
    const invite = data.spaceInvites?.find((i) => i.server === s.id);
    const cmd = (key, title, id = '') =>
      `<button type="button" class="secondary" data-audit="${key}" data-target="${id}">${esc(title)}</button>`;
    const viewButton = (key, title, n) =>
      `<button type="button" class="secondary" data-audit="${key}">${title} <small>${n}</small></button>`;
    const rows = s.members
      .map((id) => {
        const p = person(id);
        const rank = s.owner === id ? 'Propriétaire' : can(s, id, 'admin') ? 'Admin du serveur' : 'Membre';
        const rights = permissions.filter((key) => can(s, id, key)).map((key) => labels[key]);
        const roles = rolesOf(s, id)
          .map((r) => r.name)
          .join(' · ');
        const joined = p.createdAt ? new Date(p.createdAt).toLocaleDateString('fr-FR') : 'inconnue';
        return `<details class="sc-card" data-match="${esc([p.name, idText(id), rank, roles].join(' ').toLowerCase())}">
        <summary>${face(p, 30, true)}<span><b>${esc(p.name)}</b><small>${idText(id)} · ${rank}</small></span></summary>
        <div class="sc-box"><small>Création du compte · ${joined}</small>
        <div>${badges(id) || 'Aucun rôle personnalisé'}</div>
        <strong>Droits accordés · ${rights.length}/${permissions.length}</strong>
        <ul>${rights.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>
        <strong>Accès par salon</strong>
        ${s.channels.map((c) => `<div class="sc-room"><span>${esc(c.name)}</span><b>${!can(s, id, 'read', c) ? 'Privé' : c.group === 2 ? 'Vocal' : can(s, id, 'write', c) && (!s.localLock || can(s, id, 'admin')) && !s.readOnly ? 'Écriture' : 'Lecture'}</b></div>`).join('')}
        <div class="sc-ops">${cmd('profile', 'Profil', id)}
        ${s.owner === who || !can(s, id, 'admin') ? cmd('roles', 'Gérer les rôles', id) : ''}
        ${KumoSpacesModel.canRemove(s, who, id) ? button('kg-remove', 'UserRoundMinus', 'Exclure ' + p.name, id, 'danger', 18) : ''}</div></div></details>`;
      })
      .join('');
    const events = report.history
      .map(
        (
          e,
        ) => `<li data-match="${esc([e.by, e.action, e.detail].join(' ').toLowerCase())}"><b>${esc(e.action)}</b> ${esc(e.detail)}
      <small>${esc(e.by)} · ${new Date(e.at).toLocaleString('fr-FR')}</small></li>`,
      )
      .join('');
    const form = mount(
      'console',
      `
      <div class="sc-head"><div><small>CONSOLE DU SERVEUR</small><strong>${esc(s.name)}</strong></div>${cmd('refresh', 'Actualiser')}</div>
      <div class="sc-ops">${cmd('lock', s.localLock ? 'Rétablir l’écriture' : 'Suspendre l’écriture')}
      ${invite ? cmd('revoke', 'Révoquer le lien') : ''}</div>
      <div id="sc-confirm" hidden></div>
      <nav class="sc-ops" aria-label="Vue de la console">
        ${viewButton('accounts', 'Comptes', s.members.length)}${viewButton('log', 'Journal', report.history.length)}${viewButton('excluded', 'Exclusions', report.exclusions.length)}
      </nav>
      ${field('Filtrer', 'query', 'Pseudo, ID, rôle ou action…', '', 80, false)}
      <section data-view="accounts">${rows}</section>
      <section data-view="log" hidden><p class="hint">Les 100 dernières actions de gestion depuis la mise à jour.</p><ol class="sc-log">${events}</ol></section>
      <section data-view="excluded" hidden><p class="hint">Lever une exclusion autorise le retour par invitation.</p>
      ${report.exclusions.map((p) => `<div data-match="${esc((p.name + ' ' + idText(p.id)).toLowerCase())}" class="sc-room">${esc(p.name)} · ${idText(p.id)} ${cmd('restore', 'Lever', p.id)}</div>`).join('')}</section>
      <p class="hint" id="sc-empty" hidden></p>`,
    );
    dialog.classList.add('sc-window');
    form.onsubmit = (e) => e.preventDefault();
    let view = 'accounts';
    const query = form.elements.namedItem('query');
    const pane = form.querySelector('#sc-confirm');
    const filter = () => {
      const key = query.value.toLowerCase().trim();
      let count = 0;
      for (const section of form.querySelectorAll('[data-view]')) {
        section.hidden = section.dataset.view !== view;
        if (!section.hidden)
          for (const row of section.querySelectorAll('[data-match]')) {
            row.hidden = !row.dataset.match.includes(key);
            if (!row.hidden) count++;
          }
      }
      for (const b of form.querySelectorAll('nav [data-audit]'))
        b.setAttribute('aria-pressed', String(b.dataset.audit === view));
      const empty = form.querySelector('#sc-empty');
      empty.hidden = !!count;
      empty.textContent = key
        ? 'Aucun résultat.'
        : view === 'log'
          ? 'Aucune action enregistrée.'
          : 'Aucune exclusion.';
    };
    query.oninput = filter;
    filter();
    let pending;
    const refresh = async (next) => {
      const search = next === view ? query.value : '';
      if (sid !== s.id || !form.isConnected) return;
      if (!admin()) return dialog.close();
      showConsole(server());
      const target = dialog.querySelector('[data-audit="' + next + '"]');
      target?.click();
      const input = dialog.querySelector('[name=query]');
      if (input) {
        input.value = search;
        input.oninput();
      }
    };
    form.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-audit]');
      if (!btn || sid !== s.id || !admin()) return;
      const key = btn.dataset.audit,
        id = Number(btn.dataset.target);
      pane.hidden = true;
      if (['accounts', 'log', 'excluded'].includes(key)) {
        view = key;
        query.value = '';
        filter();
        return;
      }
      if (key === 'profile') return showProfile(person(id));
      if (key === 'roles') return assign(id);
      if (key === 'refresh') {
        if (await commit()) await refresh(view);
        return;
      }
      if (key === 'apply' && pending) {
        const op = pending;
        pending = null;
        if (await commit({ ...op, server: s.id })) {
          render(atEnd());
          await refresh(op.type === 'space-restore' ? 'excluded' : 'log');
        }
        return;
      }
      const actions = {
        lock: [
          { type: 'space-lock', value: !s.localLock },
          s.localLock
            ? 'Rétablir l’écriture pour les membres ?'
            : 'Suspendre l’écriture des membres dans tous les salons ? Les admins gardent la parole.',
        ],
        revoke: [{ type: 'space-revoke', code: invite?.code }, 'Désactiver le lien d’invitation actuel ?'],
        restore: [
          { type: 'space-restore', member: id },
          'Autoriser le retour de ' +
            (report.exclusions.find((p) => p.id === id)?.name || 'ce membre') +
            ' par invitation ?',
        ],
      };
      if (!Object.hasOwn(actions, key)) return;
      pending = actions[key][0];
      pane.innerHTML =
        '<p>' +
        esc(actions[key][1]) +
        '</p><div class="sc-ops">' +
        cmd('cancel', 'Annuler') +
        cmd('apply', 'Confirmer') +
        '</div>';
      pane.hidden = false;
      pane.querySelector('button').focus();
    });
    const check = setInterval(() => {
      if (!form.isConnected || !dialog.open) return clearInterval(check);
      if (sid !== s.id || !admin()) dialog.close();
    }, 500);
  }
  function settings(tab = 'home', focusId) {
    const s = server();
    if (!s || KumoGroups.isGroup()) return;
    const owner = s.owner === who;
    const roles = s.roles || [];
    const inviteBtn = can(s, who, 'invite')
      ? button('add-member', 'UserRoundPlus', 'Inviter des membres')
      : '';
    if (tab === 'console') return showConsole(s);
    if (tab === 'home') {
      const summary = `<div class="sp-summary">
        ${[
          ['rooms', s.channels.length],
          ['roles', roles.length],
          ['members', s.members.length],
        ]
          .map(
            ([key, n]) =>
              `<button type="button" data-manage="tab" data-key="${key}"><strong>${n}</strong> ${nav[key]}</button>`,
          )
          .join('')}</div>`;
      const leave =
        s.id !== 'home-' + who
          ? `<button type="button" class="option danger kg-leave" data-act="kg-leave">${icon('LogOut', 17)}Quitter le serveur</button>`
          : '';
      const board = action('soundboard', 'Soundboard', 'Music', '', 'secondary wide');
      if (!admin())
        return mount(
          tab,
          heading(s.name, inviteBtn) +
            (s.description ? '<p class="hint">' + esc(s.description) + '</p>' : '') +
            summary +
            board +
            leave,
        );
      const form = mount(
        tab,
        '<div class="sp-identity">' +
          field('Nom du serveur', 'name', '', s.name) +
          tint(s.color) +
          '</div>' +
          (owner
            ? '<div data-sp-image></div>'
            : '<p class="hint">Seul le propriétaire peut changer l’image.</p>') +
          field('Description', 'description', 'Ce qui vous réunit…', s.description || '', 120, false) +
          '<fieldset class="sp-design"><legend>Décor de la bannière</legend>' +
          [
            ['halo', 'Halo'],
            ['ribbon', 'Rubans'],
            ['quiet', 'Uni'],
          ]
            .map(
              ([key, title]) =>
                '<label><input type="radio" name="design" value="' +
                key +
                '" ' +
                ((s.design || 'halo') === key ? 'checked' : '') +
                '><span class="sp-cover sp-' +
                key +
                '">' +
                title +
                '</span></label>',
            )
            .join('') +
          '</fieldset>' +
          summary +
          board +
          finish() +
          leave,
        (v) => ({
          op: {
            type: 'space-settings',
            color: v.get('color'),
            name: v.get('name'),
            description: v.get('description'),
            design: v.get('design'),
            ...(owner ? { photo: v.get('photo') } : {}),
          },
        }),
      );
      if (owner) attachPhoto(form, s);
      const palette = form.elements.color;
      palette.oninput = () => form.style.setProperty('--sp-server', palette.value);
      palette.oninput();
    } else if (tab === 'rooms') {
      const list = categories(s);
      mount(
        tab,
        (admin()
          ? action('category', 'Créer une catégorie', 'Plus', '', 'primary wide') +
            '<p class="hint">Les flèches changent l’ordre. Clique sur un nom pour le modifier ou déplacer le salon dans une autre catégorie.</p>'
          : '') +
          list
            .map(({ id, name, color }, i) => {
              const rooms = byCategory(s, id);
              if (!rooms.length && !admin()) return '';
              return `<section class="sp-block" style="--sp-color:${color || s.color || 'var(--accent)'}">
            <div class="sp-row sp-category">
              <button type="button" data-manage="category" data-key="${id}" ${admin() ? '' : 'disabled'}>
                <i></i><span class="cut">${esc(name)}</span>${admin() ? icon('Pencil', 15) : ''}
              </button>
              ${
                admin()
                  ? arrows(id, 'category-move', i > 0, i < list.length - 1, name) +
                    `<button type="button" class="icon" data-manage="room-new" data-key="${id}" title="Créer un salon" aria-label="Créer un salon dans ${esc(name)}">${icon('Plus', 18)}</button>`
                  : ''
              }
            </div>
            ${rooms
              .map(
                (c, j) => `<div class="sp-row">
              <button type="button" data-manage="room" data-key="${c.id}" ${admin() ? '' : 'disabled'} style="--sp-room:${c.color || 'var(--sp-color)'}">
                ${icon(c.icon, 17)}<span class="cut">${esc(c.name)}</span>
                ${c.access != null || c.writers != null ? icon('LockKeyhole', 14) : ''}${admin() ? icon('Pencil', 15) : ''}
              </button>
              ${admin() ? arrows(c.id, 'room-move', j > 0, j + 1 < rooms.length, c.name) : ''}</div>`,
              )
              .join('')}
          </section>`;
            })
            .join(''),
      );
    } else if (tab === 'roles') {
      const editable = (r) => r && (owner || !r.permissions.includes('admin'));
      mount(
        tab,
        heading('Droits du serveur', admin() ? action('role', 'Créer un rôle', 'Plus', '', 'primary') : '') +
          `<p class="hint">Les droits des rôles s’ajoutent aux droits communs. Le rôle le plus haut apparaît à côté du pseudo.</p>
         <div class="sp-row"><button type="button" data-manage="role" data-key="everyone" ${admin() ? '' : 'disabled'}>${icon('UsersRound', 17)}Tous les membres${admin() ? icon('Pencil', 15) : ''}</button></div>` +
          roles
            .map(
              (r, j) => `<div class="sp-row">
          <button type="button" data-manage="role" data-key="${r.id}" ${admin() && editable(r) ? '' : 'disabled'}>${chip(r)} <small>${r.members.length} membre${r.members.length > 1 ? 's' : ''}</small>
          ${r.permissions.includes('admin') ? icon('Shield', 15) : ''}${admin() && editable(r) ? icon('Pencil', 15) : ''}</button>
          ${admin() && editable(r) ? arrows(r.id, 'role-move', editable(roles[j - 1]), editable(roles[j + 1]), r.name) : ''}</div>`,
            )
            .join('') +
          (admin()
            ? '<p class="hint">Attribue chaque rôle depuis l’onglet Membres. Seul le propriétaire peut nommer des administrateurs.</p>'
            : ''),
      );
    } else {
      const form = mount(
        'members',
        heading('Membres · ' + s.members.length, inviteBtn) +
          (s.members.length > 5 ? field('Rechercher', 'filter', 'Pseudo', '', 24, false) : '') +
          s.members
            .map(person)
            .map((p) => {
              const editable = owner || (admin() && !can(s, p.id, 'admin'));
              return `<div class="sp-row" data-account="${esc(p.name.toLowerCase())}">
            <button type="button" data-manage="member" data-key="${p.id}" ${editable ? '' : 'disabled'}>
            ${face(p, 30, true)}${username(p, true)}${editable ? icon('UserRoundCog', 17) : ''}</button>
            ${KumoSpacesModel.canSilence(s, who, p.id) ? `<button type="button" class="icon" data-manage="voice" data-key="${p.id}" title="Gérer le vocal" aria-label="Gérer le vocal de ${esc(p.name)}">${icon(s.voiceLimits?.[p.id] ? 'MicOff' : 'Headphones', 17)}</button>` : ''}
            ${KumoSpacesModel.canRemove(s, who, p.id) ? button('kg-remove', 'UserRoundMinus', 'Retirer ' + p.name, p.id, 'danger', 17) : ''}</div>`;
            })
            .join(''),
      );
      const filter = form.querySelector('input[name=filter]');
      if (filter)
        filter.oninput = () =>
          form
            .querySelectorAll('[data-account]')
            .forEach(
              (row) => (row.hidden = !row.dataset.account.includes(filter.value.trim().toLowerCase())),
            );
    }
    if (focusId != null) dialog.querySelector('[data-key="' + focusId + '"]')?.focus();
  }

  const check = (name, value, label, selected) =>
    `<label class="sp-check"><input type="checkbox" name="${name}" value="${value}" ${selected ? 'checked' : ''}>${label}</label>`;
  function editRole(key) {
    if (!admin()) return;
    const s = server();
    const everyone = key === 'everyone';
    const role = s.roles?.find((r) => r.id === key);
    if (key && !everyone && !role) return settings('roles');
    const chosen = everyone ? (s.everyone ?? defaults) : role?.permissions || [];
    const choices = everyone ? defaults : permissions.filter((p) => p !== 'admin' || s.owner === who);
    const form = mount(
      'roles',
      (everyone
        ? heading('Droits communs') +
          `<p class="hint">Les nouveaux membres les reçoivent automatiquement. Les rôles individuels peuvent accorder des droits supplémentaires.</p>`
        : `<div class="sp-identity">${field('Nom du rôle', 'name', 'Ex. Animation', role?.name, 28)}
          <label class="field">Couleur<input type="color" name="color" value="${role?.color || '#85b9ff'}"></label></div>`) +
        heading('Permissions') +
        choices.map((p) => check('rights', p, labels[p], chosen.includes(p))).join('') +
        '<p class="hint" id="sp-admin-hint" hidden>Ce rôle donne tous les droits sur ce serveur, y compris la lecture des salons privés. Le propriétaire garde le contrôle des rôles administrateurs.</p>' +
        finish(everyone || role ? 'Enregistrer' : 'Créer le rôle', 'roles') +
        (role ? action('role-delete', 'Supprimer le rôle', 'Trash2', role.id, 'option danger kg-leave') : ''),
      (v) => ({
        op: everyone
          ? { type: 'space-everyone', permissions: v.getAll('rights') }
          : {
              type: 'space-role',
              id: role?.id,
              name: v.get('name'),
              color: v.get('color'),
              permissions: v.getAll('rights'),
            },
        tab: 'roles',
        focus: key,
      }),
    );
    const toggle = () => ($('#sp-admin-hint').hidden = !form.querySelector('input[value=admin]')?.checked);
    form.onchange = toggle;
    toggle();
  }
  function deleteRole(key) {
    if (!admin()) return;
    const role = server().roles?.find((r) => r.id === key);
    if (!role) return settings('roles');
    mount(
      'roles',
      heading('Supprimer « ' + role.name + ' » ?') +
        '<p class="hint">Ses membres perdront les autorisations associées. Les salons réservés uniquement à ce rôle resteront accessibles aux administrateurs.</p>' +
        finish('Supprimer', 'roles'),
      () => ({ op: { type: 'space-delete-role', id: key }, tab: 'roles' }),
    );
  }
  function assign(id) {
    const s = server();
    if (!admin() || !s.members.includes(id)) return;
    const roles = s.roles || [];
    const available = roles.filter((r) => s.owner === who || !r.permissions.includes('admin'));
    if (!available.length)
      return mount('members', heading('Aucun rôle à attribuer') + action('role', 'Créer un rôle', 'Plus'));
    const form = mount(
      'members',
      heading('Rôles de ' + person(id).name) +
        available.map((r) => check('roles', r.id, chip(r), r.members.includes(id))).join('') +
        '<div class="sp-preview-rights" aria-live="polite"></div>' +
        finish('Enregistrer', 'members'),
      (v) => ({
        op: { type: 'space-assign', member: id, roles: v.getAll('roles') },
        tab: 'members',
        focus: id,
      }),
    );
    function preview() {
      const current = new FormData(form).getAll('roles');
      const simulated = {
        ...s,
        roles: roles.map((r) => ({ ...r, members: current.includes(r.id) ? [id] : [] })),
      };
      const readable = s.channels.filter((c) => can(simulated, id, 'read', c));
      const extra = permissions.filter((p) => !defaults.includes(p) && can(simulated, id, p));
      form.querySelector('.sp-preview-rights').innerHTML =
        heading('Aperçu des accès · ' + readable.length + ' / ' + s.channels.length) +
        `<div class="sp-rooms">${readable.map((c) => `<span>${icon(c.icon, 14)}${esc(c.name)}${c.group !== 2 && !can(simulated, id, 'write', c) ? ' · lecture' : ''}</span>`).join('')}</div>
        <p class="hint">${can(simulated, id, 'admin') ? 'Administration complète du serveur' : extra.map((p) => labels[p]).join(' · ')}</p>`;
    }
    form.onchange = preview;
    preview();
  }
  function accessChoice(key, title, list) {
    const roles = server().roles || [];
    return `<fieldset class="sp-access"><legend>${title}</legend>
      <label class="field"><select aria-label="${title}" name="${key}Mode">
        <option value="all" ${list == null ? 'selected' : ''}>Tous les membres autorisés</option>
        <option value="admin" ${list?.length === 0 ? 'selected' : ''}>Administrateurs uniquement</option>
        ${roles.length ? `<option value="list" ${list?.length ? 'selected' : ''}>Administrateurs et rôles choisis</option>` : ''}
      </select></label>
      <div>${roles.map((r) => check(key, r.id, chip(r), list?.includes(r.id))).join('')}</div>
    </fieldset>`;
  }
  const tint = (color) =>
    `<label class="field">Couleur<input type="color" name="color" value="${color || '#85b9ff'}"></label>`;
  function editCategory(key) {
    if (!admin()) return;
    const s = server(),
      category = categories(s).find((c) => c.id === key);
    if (key && !category) return settings('rooms');
    const form = mount(
      'rooms',
      heading(category ? 'Modifier la catégorie' : 'Créer une catégorie') +
        '<div class="sp-identity">' +
        field('Nom de la catégorie', 'name', 'Ex. Soirées jeux', category?.name) +
        tint(category?.color || s.color) +
        '</div>' +
        '<p class="hint">Une catégorie peut réunir des salons textuels et vocaux. Sa couleur s’applique aux salons sans couleur personnalisée.</p>' +
        finish(category ? 'Enregistrer' : 'Créer la catégorie', 'rooms') +
        (category
          ? byCategory(s, key).length
            ? '<p class="hint">Pour supprimer cette catégorie, déplace d’abord ses salons.</p>'
            : action('category-delete', 'Supprimer la catégorie', 'Trash2', key, 'option danger kg-leave')
          : ''),
      (v) => ({
        op: { type: 'space-category', id: category?.id, name: v.get('name'), color: v.get('color') },
        tab: 'rooms',
        focus: category?.id,
      }),
    );
    form.elements.namedItem('name').select();
  }
  function deleteCategory(key) {
    const category = categories(server()).find((c) => c.id === key);
    if (!category || !admin()) return settings('rooms');
    mount(
      'rooms',
      heading('Supprimer « ' + category.name + ' » ?') +
        '<p class="hint">Cette catégorie est vide.</p>' +
        finish('Supprimer', 'rooms'),
      () => ({ op: { type: 'space-delete-category', id: key }, tab: 'rooms' }),
    );
  }
  function editChannel(id, category = '1') {
    if (!admin()) return;
    const room = channels().find((c) => c.id === id);
    if (id && !room) return notify('Salon introuvable.');
    const removable =
      room && (room.group !== 1 || channels().some((c) => c.group === 1 && c.access == null && c.id !== id));
    const list = categories(server());
    const selected = list.find((c) => c.id === (room ? categoryOf(room) : String(category))) || list[0];
    const form = mount(
      'rooms',
      heading(room ? 'Modifier le salon' : 'Créer un salon') +
        '<div class="sp-identity">' +
        field('Nom du salon', 'name', 'Ex. bons-plans', room?.name) +
        tint(room?.color || selected.color || server().color) +
        '</div>' +
        check('inherit', 'yes', 'Utiliser la couleur de la catégorie', !room?.color) +
        `<div class="sp-selects"><label class="field">Catégorie<select name="category">${list.map((c) => `<option value="${c.id}" ${c.id === selected.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field">Type<select name="kind" ${room ? 'disabled' : ''}><option value="1">Textuel</option><option value="2" ${(room ? room.group === 2 : selected.id === '2') ? 'selected' : ''}>Vocal</option></select></label></div>` +
        `<div id="sp-topic">${field('Description', 'topic', 'Facultative', room?.topic, 80, false)}</div>` +
        accessChoice('access', 'Voir et rejoindre le salon', room?.access) +
        accessChoice('writers', 'Écrire dans le salon', room?.writers) +
        '<p class="hint">Les restrictions s’ajoutent aux droits du serveur. Un salon textuel doit rester visible par tous.</p>' +
        finish(room ? 'Enregistrer' : 'Créer le salon', 'rooms') +
        (removable
          ? `<button type="button" class="option danger kg-leave" data-act="kg-delete-channel" data-id="${id}">${icon('Trash2', 17)}Supprimer le salon</button>`
          : ''),
      (v) => {
        const group = room?.group ?? Number(v.get('kind'));
        const key = id || KumoStore.uuid();
        let name = v.get('name').trim();
        if (group !== 2) name = name.toLowerCase().replace(/^#+/, '').trim().replace(/\s+/g, '-');
        if (!name) throw Error('Indique un nom de salon.');
        const read = (k) => {
          if (v.get(k + 'Mode') === 'all') return null;
          if (v.get(k + 'Mode') === 'admin') return [];
          const ids = v.getAll(k);
          if (!ids.length) throw Error('Choisis au moins un rôle.');
          return ids;
        };
        return {
          op: {
            type: id ? 'edit-channel' : 'channel',
            id: key,
            group,
            category: v.get('category'),
            color: v.has('inherit') ? null : v.get('color'),
            name,
            topic: group === 2 ? '' : v.get('topic'),
            access: read('access'),
            writers: group === 2 ? null : read('writers'),
          },
          go: !room && group !== 2 ? key : null,
          note: room ? 'Salon modifié.' : 'Salon créé.',
        };
      },
    );
    form.elements.color.oninput = () => (form.elements.inherit.checked = false);
    const refresh = () => {
      if (form.elements.inherit.checked)
        form.elements.color.value =
          list.find((c) => c.id === form.elements.category.value)?.color || server().color || '#85b9ff';
      const voice = form.elements.kind.value === '2';
      $('#sp-topic').hidden = voice;
      form.elements.writersMode.closest('fieldset').hidden = voice;
      for (const select of form.querySelectorAll('.sp-access select'))
        select.closest('label').nextElementSibling.hidden = select.value !== 'list';
    };
    form.onchange = refresh;
    refresh();
    form.elements.namedItem('name').select();
  }
  return {
    create,
    invite,
    join,
    attachPhoto,
    settings,
    editChannel,
    editCategory,
    sidebar,
    composer,
    badge,
    badges,
    allowed,
  };
})();
