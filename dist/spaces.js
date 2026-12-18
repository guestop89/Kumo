'use strict';
window.KumoSpaces = (() => {
  const { templates, channels } = KumoSpacesModel;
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
      emblem: '',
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
          if (draft.template !== t.id) draft.emblem = t.icon;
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
      const rooms = channels(draft.template, draft.audience);
      step(
        'Personnalise ton serveur',
        `<form autocomplete="off" id="sp-create">
        ${field('Nom du serveur', 'name', 'Ex. Les noctambules', draft.name, 32)}
        ${KumoGroups.icons(draft.emblem)}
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
        draft.emblem = values.get('emblem');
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
    const palette = form.querySelector('.kg-icons');
    palette.insertAdjacentHTML(
      'beforebegin',
      `<div class="sp-photo">
      <input type="hidden" name="photo">
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Image du serveur">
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
      const emblem = palette.querySelector('input:checked')?.value;
      const initials = name.value
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => [...s][0])
        .join('')
        .toUpperCase();
      preview.innerHTML = value.value
        ? `<img src="${esc(value.value)}" alt="">`
        : emblem
          ? icon(emblem, 29)
          : initial.logo
            ? icon('Orbit', 29)
            : esc(initials || 'Aa');
      upload.querySelector('span').textContent = value.value ? 'Changer l’image' : 'Importer une image';
      remove.hidden = !value.value;
      palette.classList.toggle('sp-dim', !!value.value);
    }
    function clear() {
      value.value = '';
      input.value = '';
      paint();
    }
    name.addEventListener('input', paint);
    palette.addEventListener('click', (e) => {
      if (e.target.matches('input[type=radio]')) clear();
    });
    palette.addEventListener('change', clear);
    remove.onclick = clear;
    upload.onclick = preview.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const error = form.querySelector('#form-error');
      error.textContent = '';
      submit.disabled = upload.disabled = preview.disabled = palette.disabled = remove.disabled = true;
      try {
        value.value = await thumbnail(file);
        paint();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        input.value = '';
        submit.disabled = upload.disabled = preview.disabled = palette.disabled = remove.disabled = false;
      }
    };
    paint();
  }

  function join(onBack = create) {
    step(
      'Rejoindre un serveur',
      `<form id="sp-join" autocomplete="off">
      <p class="hint">Saisis le code que le propriétaire du serveur t’a transmis.</p>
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
    if (!s || s.owner !== who || s.kind === 'group') return;
    const friends = allDms().filter((p) => !s.members.includes(p.id));
    const code = data.spaceInvites?.find((i) => i.server === s.id && i.expiresAt > Date.now());
    const locationHint =
      !KumoStore.desktop && !KumoStore.shared
        ? 'Dans cet aperçu local, le code fonctionne entre comptes du même navigateur.'
        : 'Le code fonctionne pour les comptes connectés au même service Kumo.';
    step(
      'Inviter sur « ' + s.name + ' »',
      `<div id="sp-invite">
      <p class="hint">Les nouveaux membres pourront lire tout l’historique des salons.</p>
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
  return { create, invite, join, attachPhoto };
})();
