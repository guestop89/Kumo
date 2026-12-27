'use strict';
// Réglages d'un serveur en page plein écran, et roue de réglage de chaque salon.
const KumoSpaceSettings = (() => {
  const { btn, iconBtn, set, row, open: link, toggle, select, empty, search, code, when } = KumoPage;
  const { can, rolesOf, defaults, shared, permissions, categories, categoryOf } = KumoSpacesModel;
  let target = '';
  const current = () => data?.servers.find((s) => s.id === target && s.kind !== 'group' && s.members.includes(who));
  const admin = () => can(current(), who, 'admin');
  const owner = () => current()?.owner === who;
  const label = (right) => T(KumoSpaces.labels[right]);
  const invitation = () => data.spaceInvites?.find((i) => i.server === target);
  const report = () => data.serverConsole?.[target];
  const chip = (text, color = '') => `<span class="kp-chip ${color}">${esc(text)}</span>`;
  const dot = (color) => `<i class="kp-dot" style="--dot:${esc(color || 'var(--accent)')}"></i>`;
  const op = (type, fields = {}) => ({ type, server: target, ...fields });

  const sections = () => {
    if (!current()) return [];
    const all = [
      ['profile', 'Palette', T('Profil'), true],
      ['rooms', 'Hash', T('Salons'), admin()],
      ['roles', 'ShieldCheck', T('Rôles et permissions'), admin()],
      ['members', 'UsersRound', T('Membres'), true],
      ['invites', 'UserRoundPlus', T('Invitations'), can(current(), who, 'invite')],
      ['bans', 'UserRoundMinus', T('Exclusions'), admin()],
      ['log', 'BookOpen', T('Journal'), admin()],
      ['danger', 'AlertCircle', T('Zone de danger'), admin() || target !== 'home-' + who],
    ];
    return all
      .filter((s) => s[3])
      .map(([id, icon, name]) => ({ id, icon, name, danger: id === 'danger' }));
  };

  function cover(s) {
    return `<div class="kp-cover sp-cover sp-${esc(s.design || 'halo')}" data-design style="--sp-server:${esc(s.color || '#85b9ff')}">
      <span class="kp-cover-icon">${KumoGroups.symbol(s)}</span><span><strong class="cut">${esc(s.name || '…')}</strong><small class="cut">${esc(s.description || '')}</small></span></div>`;
  }
  function profile(page) {
    const s = current();
    const board = set('', link('soundboard', T('Soundboard'), T('Sons du serveur et sons personnels.'), {}, icon('Music', 19)));
    if (!admin()) return cover(s) + board;
    page.after = (body) => {
      const form = body.querySelector('form');
      if (owner()) KumoSpaces.attachPhoto(form, s);
      page.form(form, (v) =>
        op('space-settings', {
          name: v.get('name'),
          color: v.get('color'),
          description: v.get('description'),
          design: v.get('design'),
          ...(owner() ? { photo: v.get('photo') } : {}),
        }),
      );
      const paint = () => {
        const v = new FormData(form);
        body.querySelector('[data-cover]').innerHTML = cover({
          ...s,
          name: v.get('name'),
          color: v.get('color'),
          description: v.get('description'),
          design: v.get('design'),
          photo: owner() ? v.get('photo') : s.photo,
        });
        form.style.setProperty('--sp-server', v.get('color'));
      };
      form.addEventListener('input', paint);
      form.addEventListener('change', paint);
      // L'image est réduite en différé : son champ caché ne déclenche pas d'événement.
      const photo = form.elements.photo;
      if (photo)
        new MutationObserver(() => {
          if (!form.isConnected) return;
          paint();
          page.touched();
        }).observe(form.querySelector('.sp-preview'), { childList: true });
      paint();
    };
    return `<div class="kp-split"><form class="kp-set" autocomplete="off"><div class="kp-fields">
        <div class="kp-pair"><label class="field">${esc(T('Nom du serveur'))}<input type="text" name="name" required maxlength="32" value="${esc(s.name)}"></label>
        <label class="field">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(s.color || '#85b9ff')}"></label></div>
        ${owner() ? '<div data-sp-image></div><p id="form-error" role="alert"></p><button type="submit" hidden></button>' : `<p class="kp-note">${esc(T('Seul le propriétaire peut changer l’image.'))}</p>`}
        <label class="field">${esc(T('Description'))}<input type="text" name="description" maxlength="120" placeholder="${esc(T('Ce qui vous réunit…'))}" value="${esc(s.description || '')}"></label>
        <fieldset class="sp-design"><legend>${esc(T('Décor de la bannière'))}</legend>${[
          ['halo', T('Halo')],
          ['ribbon', T('Rubans')],
          ['quiet', T('Uni')],
        ]
          .map(
            ([id, name]) =>
              `<label><input type="radio" name="design" value="${id}" ${(s.design || 'halo') === id ? 'checked' : ''}><span class="sp-cover sp-${id}">${esc(name)}</span></label>`,
          )
          .join('')}</fieldset></div></form>
      <aside class="kp-preview"><h3>${esc(T('Aperçu'))}</h3><div data-cover></div></aside></div>${board}`;
  }

  const inCategory = (s, id) => s.channels.filter((c) => categoryOf(c) === id);
  function roomNote(c) {
    return [
      c.group === 2 ? T('Vocal') : T('Textuel'),
      c.access != null ? T('Accès limité') : '',
      c.group !== 2 && c.writers != null ? T('Écriture limitée') : '',
      c.limit ? TR('Limite : {n}', { n: c.limit }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function rooms() {
    const s = current(),
      list = categories(s);
    return (
      `<p class="kp-actions">${btn('room-new', T('Créer un salon'), 'Plus', {}, 'primary')}${btn('category', T('Créer une catégorie'), 'Plus')}</p>` +
      list
        .map((c, i) => {
          const { id, color } = c,
            name = KumoSpaces.categoryName(c);
          const items = inCategory(s, id);
          return `<section class="kp-set"><div class="kp-group">${dot(color || s.color)}<h3>${esc(name)}</h3>
          ${iconBtn('category-move', TR('Monter {name}', { name }), 'ArrowDown', { id, delta: -1 }, 'kp-up', !i)}
          ${iconBtn('category-move', TR('Descendre {name}', { name }), 'ArrowDown', { id, delta: 1 }, '', i === list.length - 1)}
          ${iconBtn('category', TR('Modifier {name}', { name }), 'Pencil', { id })}</div>
          <div class="kp-rows">${
            items
              .map((c, j) =>
                row(
                  c.name,
                  roomNote(c),
                  iconBtn('room-move', TR('Monter {name}', { name: c.name }), 'ArrowDown', { id: c.id, delta: -1 }, 'kp-up', !j) +
                    iconBtn('room-move', TR('Descendre {name}', { name: c.name }), 'ArrowDown', { id: c.id, delta: 1 }, '', j === items.length - 1) +
                    iconBtn('room', TR('Régler {name}', { name: c.name }), 'Settings', { id: c.id }),
                  `<span class="kp-glyph" style="--dot:${esc(c.color || color || s.color || 'var(--accent)')}">${icon(c.icon, 18)}</span>`,
                ),
              )
              .join('') || row(T('Catégorie vide.'), '')
          }</div></section>`;
        })
        .join('')
    );
  }

  function roles(page) {
    const s = current(),
      list = s.roles || [];
    if (page.detail) {
      const everyone = page.detail === 'everyone';
      const role = list.find((r) => r.id === page.detail);
      if (everyone || role || page.detail === 'new') return roleForm(page, s, role, everyone);
      page.detail = null;
    }
    const editable = (r) => r && (owner() || !r.permissions.includes('admin'));
    return (
      `<p class="kp-note">${esc(T('Les droits des rôles s’ajoutent aux droits communs. Le rôle le plus haut s’affiche près du pseudo.'))}</p>
      <p class="kp-actions">${btn('role', T('Créer un rôle'), 'Plus', { id: 'new' }, 'primary')}</p>` +
      set(
        T('Droits communs'),
        link('role', T('Tous les membres'), TR('{n} droit(s)', { n: (s.everyone ?? defaults).length }), { id: 'everyone' }, icon('UsersRound', 19)),
      ) +
      set(
        T('Rôles'),
        list
          .map((r, i) =>
            row(
              r.name,
              TR('{n} membre(s)', { n: r.members.length }) + (r.permissions.includes('admin') ? ' · ' + T('Administrateur') : ''),
              editable(r)
                ? iconBtn('role-move', TR('Monter {name}', { name: r.name }), 'ArrowDown', { id: r.id, delta: -1 }, 'kp-up', !editable(list[i - 1])) +
                    iconBtn('role-move', TR('Descendre {name}', { name: r.name }), 'ArrowDown', { id: r.id, delta: 1 }, '', !editable(list[i + 1])) +
                    iconBtn('role', TR('Modifier {name}', { name: r.name }), 'Pencil', { id: r.id })
                : icon('LockKeyhole', 16),
              dot(r.color),
            ),
          )
          .join('') || row(T('Aucun rôle pour le moment.'), ''),
      )
    );
  }
  function roleForm(page, s, role, everyone) {
    page.back = () => page.go('roles');
    page.title = everyone ? T('Droits communs') : role ? role.name : T('Nouveau rôle');
    const chosen = everyone ? (s.everyone ?? defaults) : role?.permissions || [];
    const choices = everyone ? shared : permissions.filter((p) => p !== 'admin' || owner());
    page.after = (body) => {
      const form = body.querySelector('form');
      page.form(form, (v) =>
        everyone
          ? op('space-everyone', { permissions: v.getAll('rights') })
          : op('space-role', { id: role?.id, name: v.get('name'), color: v.get('color'), permissions: v.getAll('rights') }),
      );
      const hint = body.querySelector('[data-admin]');
      const paint = () => {
        if (hint) hint.hidden = !form.querySelector('[value=admin]')?.checked;
        const preview = body.querySelector('.sp-role');
        if (preview) {
          preview.textContent = form.elements.name.value || T('Nouveau rôle');
          preview.style.setProperty('--role', form.elements.color.value);
        }
      };
      form.addEventListener('input', paint);
      paint();
      if (!role && !everyone) form.elements.name.focus();
    };
    return `<form autocomplete="off">${
      everyone
        ? `<p class="kp-note">${esc(T('Chaque nouveau membre reçoit ces droits.'))}</p>`
        : `<div class="kp-set"><div class="kp-fields"><div class="kp-pair"><label class="field">${esc(T('Nom du rôle'))}<input type="text" name="name" required maxlength="28" value="${esc(role?.name || '')}"></label>
        <label class="field">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(role?.color || '#85b9ff')}"></label></div>
        <p class="kp-note">${esc(T('Aperçu'))} <span class="sp-role"></span></p></div></div>`
    }
      ${set(
        T('Permissions'),
        choices
          .map(
            (p) =>
              `<label class="kp-row"><span class="kp-text"><strong>${esc(label(p))}</strong></span><input type="checkbox" role="switch" name="rights" value="${p}" ${chosen.includes(p) ? 'checked' : ''}></label>`,
          )
          .join(''),
      )}
      ${everyone ? '' : `<p class="kp-note kp-warn" data-admin hidden>${esc(T('Ce rôle donne tous les droits sur ce serveur, y compris la lecture des salons privés.'))}</p>`}</form>
      ${role ? `<p class="kp-actions">${btn('role-delete', T('Supprimer le rôle'), 'Trash2', { id: role.id }, 'secondary kp-bad')}</p>` : ''}`;
  }

  function members(page) {
    const s = current();
    if (page.detail != null && s.members.includes(page.detail) && admin()) return memberView(page, s, person(page.detail));
    const { q = '' } = page.state;
    const list = s.members.map(person).filter((p) => p && (p.name + ' ' + code(p.id)).toLowerCase().includes(q.trim().toLowerCase()));
    const rank = (p) => (s.owner === p.id ? T('Propriétaire') : can(s, p.id, 'admin') ? T('Administrateur') : T('Membre'));
    return (
      search(T('Pseudo ou identifiant'), q) +
      (list.length
        ? `<div class="kp-rows">${list
            .slice(0, 150)
            .map((p) => {
              const note = [rank(p), ...rolesOf(s, p.id).map((r) => r.name)].join(' · ');
              const removable = KumoSpacesModel.canRemove(s, who, p.id);
              return admin()
                ? link('member', p.name, note, { id: p.id }, face(p, 34, true), s.voiceLimits?.[p.id] ? icon('MicOff', 16) : '')
                : row(
                    p.name,
                    note,
                    removable ? iconBtn('remove', TR('Exclure {name}', { name: p.name }), 'UserRoundMinus', { id: p.id }, 'danger') : '',
                    face(p, 34, true),
                  );
            })
            .join('')}</div>`
        : empty(T('Aucun compte trouvé.')))
    );
  }
  function memberView(page, s, p) {
    page.back = () => page.go('members');
    page.title = p.name;
    const list = (s.roles || []).filter((r) => owner() || !r.permissions.includes('admin'));
    const editable = owner() || !can(s, p.id, 'admin');
    page.after = (body) => {
      const form = body.querySelector('form');
      if (!form) return;
      page.form(form, (v) => op('space-assign', { member: p.id, roles: v.getAll('roles') }));
      const paint = () => {
        const chosen = new FormData(form).getAll('roles');
        const next = { ...s, roles: (s.roles || []).map((r) => ({ ...r, members: chosen.includes(r.id) ? [p.id] : [] })) };
        body.querySelector('[data-access]').innerHTML = access(next, p.id);
      };
      form.addEventListener('change', paint);
    };
    return (
      `<div class="kp-card">${face(p, 58, true)}<div><strong>${esc(p.name)}</strong><small>${code(p.id)}</small>
      <div>${KumoSpaces.badges(p.id)}</div></div>${btn('profile-card', T('Voir le profil'), 'UserRound', { id: p.id })}</div>` +
      (editable && list.length
        ? `<form>${set(
            T('Rôles'),
            list
              .map(
                (r) =>
                  `<label class="kp-row">${dot(r.color)}<span class="kp-text"><strong>${esc(r.name)}</strong></span><input type="checkbox" role="switch" name="roles" value="${esc(r.id)}" ${r.members.includes(p.id) ? 'checked' : ''}></label>`,
              )
              .join(''),
          )}</form>`
        : list.length
          ? ''
          : set(T('Rôles'), `<div class="kp-row">${btn('role', T('Créer un rôle'), 'Plus', { id: 'new' })}</div>`)) +
      `<section class="kp-set"><h3>${esc(T('Accès'))}</h3><div data-access>${access(s, p.id)}</div></section>` +
      set(
        T('Modération'),
        (KumoSpacesModel.canSilence(s, who, p.id)
          ? row(T('Vocal'), T('Bloquer le micro ou mettre en sourdine.'), btn('voice', T('Régler'), 'Headphones', { id: p.id }))
          : '') +
          (KumoSpacesModel.canRemove(s, who, p.id)
            ? row(T('Exclure du serveur'), T('Il ne pourra plus revenir avec un code.'), btn('remove', T('Exclure'), 'UserRoundMinus', { id: p.id }, 'secondary kp-bad'))
            : ''),
      )
    );
  }
  function access(s, id) {
    if (can(s, id, 'admin')) return `<p class="kp-note">${esc(T('Tous les droits sur ce serveur.'))}</p>`;
    const seen = s.channels.filter((c) => can(s, id, 'read', c));
    return `<p class="kp-note">${esc(permissions.filter((p) => can(s, id, p)).map(label).join(' · ') || T('Aucun droit.'))}</p>
      <div class="sp-rooms">${seen
        .map((c) => `<span>${icon(c.icon, 14)}${esc(c.name)}${c.group !== 2 && !can(s, id, 'write', c) ? ' · ' + esc(T('lecture')) : ''}</span>`)
        .join('')}</div>`;
  }

  function invites() {
    const invite = invitation();
    return (
      (invite
        ? set(
            T('Invitation active'),
            `<div class="kp-row kp-code"><input readonly value="${esc(invite.code)}" aria-label="${esc(T('Code d’invitation'))}">${btn('copy-code', T('Copier'), 'Copy', {}, 'primary')}</div>` +
              row(
                TR('Valable jusqu’au {date}', { date: when(invite.expiresAt) }),
                invite.limit
                  ? TR('{n} utilisation(s) sur {max}', { n: invite.uses, max: invite.limit })
                  : TR('{n} utilisation(s)', { n: invite.uses }),
                btn('revoke', T('Révoquer'), 'X', {}, 'secondary kp-bad'),
              ),
          )
        : `<form id="kp-invite" class="kp-set"><h3>${esc(T('Nouvelle invitation'))}</h3><div class="kp-fields"><div class="kp-pair kp-even">
        <label class="field">${esc(T('Durée'))}<select name="hours"><option value="1">1 h</option><option value="24">24 h</option><option value="168" selected>${esc(T('7 jours'))}</option></select></label>
        <label class="field">${esc(T('Utilisations'))}<select name="limit"><option value="0">${esc(T('Sans limite'))}</option><option>1</option><option>5</option><option>10</option><option>25</option></select></label></div>
        <button type="submit" class="primary">${esc(T('Créer le code'))}</button></div></form>`) +
      set(T('Amis'), link('friends', T('Ajouter des amis'), T('Ils rejoignent le serveur immédiatement.'), {}, icon('UserRoundPlus', 19)))
    );
  }
  function bans() {
    const list = report()?.exclusions || [];
    return (
      `<p class="kp-note">${esc(T('Lever une exclusion autorise le retour par invitation.'))}</p>` +
      (list.length
        ? `<div class="kp-rows">${list.map((p) => row(p.name, code(p.id), btn('restore', T('Lever'), 'UserRoundCheck', { id: p.id }))).join('')}</div>`
        : empty(T('Aucune exclusion.')))
    );
  }
  // Seule une fin fixe du détail est un libellé, le reste contient des noms.
  const auditDetail = (detail) => {
    const label = KumoSpaces.auditLabels.find((x) => detail?.endsWith(' · ' + x));
    return label ? detail.slice(0, -label.length) + T(label) : detail;
  };
  function log(page) {
    const { q = '' } = page.state;
    const term = q.trim().toLowerCase();
    const list = (report()?.history || []).filter((e) => [e.by, T(e.action), auditDetail(e.detail)].join(' ').toLowerCase().includes(term));
    return (
      search(T('Action ou membre'), q) +
      `<p class="kp-note">${esc(T('Les 100 dernières actions de gestion.'))}</p>` +
      (list.length
        ? `<div class="kp-rows">${list.map((e) => row(T(e.action) + (e.detail ? ' · ' + auditDetail(e.detail) : ''), e.by + ' · ' + when(e.at))).join('')}</div>`
        : empty(T('Aucune action enregistrée.')))
    );
  }
  function danger() {
    const s = current(),
      personal = s.id.startsWith('home-');
    const others = s.members.map(person).filter((p) => p && p.id !== who);
    return (
      set(
        T('Écriture'),
        admin()
          ? toggle('lock', T('Suspendre l’écriture'), T('Seuls les administrateurs peuvent encore écrire.'), s.localLock)
          : '',
      ) +
      set(
        T('Propriété'),
        !owner()
          ? ''
          : personal
            ? row(T('Serveur personnel'), T('Il reste lié à ton compte et ne peut être ni transféré ni supprimé.'))
            : (others.length
                ? row(
                    T('Transférer la propriété'),
                    T('Tu resteras membre, sans droits de propriétaire.'),
                    select('transfer', T('Nouveau propriétaire'), [['', T('Choisir'), true], ...others.map((p) => [p.id, p.name])], ''),
                  )
                : '') +
              row(
                T('Supprimer le serveur'),
                T('Salons et messages sont effacés pour tout le monde.'),
                btn('delete', T('Supprimer'), 'Trash2', {}, 'secondary kp-bad'),
              ),
      ) +
      set(
        T('Départ'),
        s.id === 'home-' + who
          ? ''
          : row(T('Quitter le serveur'), T('Tes messages resteront visibles.'), btn('leave', T('Quitter'), 'LogOut', {}, 'secondary kp-bad')),
      )
    );
  }

  // Fenêtre d'un salon : la même depuis la petite roue et depuis la page de réglages.
  function room(id, category = '1') {
    const s = server();
    if (!s || s.kind === 'group' || !can(s, who, 'admin')) return;
    const c = s.channels.find((x) => x.id === id);
    if (id && !c) return notify(T('Salon introuvable.'));
    const list = categories(s);
    const chosen = list.find((x) => x.id === (c ? categoryOf(c) : String(category))) || list[0];
    const removable = c && (c.group !== 1 || s.channels.some((x) => x !== c && x.group === 1 && x.access == null));
    const scope = (key, title, ids) =>
      `<fieldset class="kp-scope"><label class="field">${esc(title)}<select name="${key}Mode">
      <option value="all" ${ids == null ? 'selected' : ''}>${esc(T('Tous les membres'))}</option>
      <option value="admin" ${ids?.length === 0 ? 'selected' : ''}>${esc(T('Administrateurs seulement'))}</option>
      ${s.roles?.length ? `<option value="list" ${ids?.length ? 'selected' : ''}>${esc(T('Rôles choisis'))}</option>` : ''}</select></label>
      <div class="kp-checks">${(s.roles || [])
        .map(
          (r) =>
            `<label><input type="checkbox" name="${key}" value="${esc(r.id)}" ${ids?.includes(r.id) ? 'checked' : ''}>${dot(r.color)}${esc(r.name)}</label>`,
        )
        .join('')}</div></fieldset>`;
    const form = KumoPage.confirm({
      title: c ? TR('Régler {name}', { name: c.name }) : T('Créer un salon'),
      label: c ? T('Enregistrer') : T('Créer'),
      body: `<div class="kp-pair"><label class="field">${esc(T('Nom'))}<input type="text" name="name" required maxlength="32" value="${esc(c?.name || '')}"></label>
        <label class="field">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(c?.color || chosen.color || s.color || '#85b9ff')}"></label></div>
        <label class="kp-inherit"><input type="checkbox" name="inherit" ${c?.color ? '' : 'checked'}>${esc(T('Couleur de la catégorie'))}</label>
        <div class="kp-pair kp-even"><label class="field">${esc(T('Catégorie'))}<select name="category">${list
          .map((x) => `<option value="${esc(x.id)}" ${x === chosen ? 'selected' : ''}>${esc(KumoSpaces.categoryName(x))}</option>`)
          .join('')}</select></label>
        ${c ? '' : `<label class="field">${esc(T('Type'))}<select name="kind"><option value="1">${esc(T('Textuel'))}</option><option value="2" ${chosen.id === '2' ? 'selected' : ''}>${esc(T('Vocal'))}</option></select></label>`}</div>
        <label class="field" data-for="text">${esc(T('Description'))}<input type="text" name="topic" maxlength="80" value="${esc(c?.topic || '')}" placeholder="${esc(T('Facultatif'))}"></label>
        <label class="field" data-for="voice">${esc(T('Limite de participants'))}<input type="number" name="limit" min="0" max="99" step="1" inputmode="numeric" value="${c?.limit || 0}"><small>${esc(T('0 : sans limite. 99 au maximum.'))}</small></label>
        ${scope('access', T('Qui peut voir ce salon'), c?.access)}<div data-for="text">${scope('writers', T('Qui peut écrire'), c?.writers)}</div>`,
      fn: async (v) => {
        const group = c?.group ?? Number(v.get('kind'));
        let name = v.get('name').trim();
        if (group !== 2) name = name.toLowerCase().replace(/^#+/, '').trim().replace(/\s+/g, '-');
        if (!name) throw Error('Indique un nom de salon.');
        const read = (key) => {
          const mode = v.get(key + 'Mode');
          if (mode !== 'list') return mode === 'all' ? null : [];
          const ids = v.getAll(key);
          if (!ids.length) throw Error('Choisis au moins un rôle.');
          return ids;
        };
        const key = c?.id || KumoStore.uuid();
        await KumoPage.send({
          type: c ? 'edit-channel' : 'channel',
          server: s.id,
          id: key,
          group,
          name,
          category: v.get('category'),
          color: v.has('inherit') ? null : v.get('color'),
          topic: group === 2 ? '' : v.get('topic'),
          access: read('access'),
          writers: group === 2 ? null : read('writers'),
          ...(group === 2 ? { limit: Number(v.get('limit')) } : {}),
        });
        folded.delete(s.id + v.get('category'));
        drawSidebar();
        if (page.el.open) return page.status(c ? T('Salon modifié.') : T('Salon créé.'));
        if (!c && group !== 2) go(s.id, key);
        notify(c ? T('Salon modifié.') : T('Salon créé.'));
      },
    });
    const fields = form.elements;
    const paint = () => {
      const voice = c ? c.group === 2 : fields.kind.value === '2';
      for (const el of form.querySelectorAll('[data-for]')) el.hidden = (el.dataset.for === 'voice') !== voice;
      fields.limit.disabled = !voice;
      for (const select of form.querySelectorAll('.kp-scope select'))
        select.closest('fieldset').querySelector('.kp-checks').hidden = select.value !== 'list';
      if (fields.inherit.checked)
        fields.color.value = list.find((x) => x.id === fields.category.value)?.color || s.color || '#85b9ff';
    };
    fields.color.addEventListener('input', () => (fields.inherit.checked = false));
    form.addEventListener('change', paint);
    paint();
    if (removable) {
      form.insertAdjacentHTML('beforeend', btn('drop', T('Supprimer le salon'), 'Trash2', {}, 'secondary wide kp-bad'));
      form.lastElementChild.onclick = () =>
        KumoPage.confirm({
          title: TR('Supprimer {name} ?', { name: c.name }),
          note: T('Le salon et ses messages sont effacés pour tout le monde.'),
          label: T('Supprimer'),
          danger: true,
          fn: () => KumoPage.send({ type: 'remove-channel', server: s.id, id: c.id }),
        });
    }
  }
  function category(id) {
    const s = server();
    if (!s || !can(s, who, 'admin')) return;
    const c = categories(s).find((x) => x.id === id);
    const form = KumoPage.confirm({
      title: c ? TR('Modifier {name}', { name: KumoSpaces.categoryName(c) }) : T('Créer une catégorie'),
      label: c ? T('Enregistrer') : T('Créer'),
      body: `<div class="kp-pair"><label class="field">${esc(T('Nom'))}<input type="text" name="name" required maxlength="32" value="${esc(c ? KumoSpaces.categoryName(c) : '')}"></label>
        <label class="field">${esc(T('Couleur'))}<input type="color" name="color" value="${esc(c?.color || s.color || '#85b9ff')}"></label></div>`,
      fn: async (v) => {
        await KumoPage.send({ type: 'space-category', server: s.id, id: c?.id, name: v.get('name'), color: v.get('color') });
        if (page.el.open) page.draw();
      },
    });
    if (!c) return;
    if (s.channels.some((x) => categoryOf(x) === id))
      return form.insertAdjacentHTML('beforeend', `<p class="hint">${esc(T('Pour la supprimer, déplace d’abord ses salons.'))}</p>`);
    form.insertAdjacentHTML('beforeend', btn('drop', T('Supprimer la catégorie'), 'Trash2', {}, 'secondary wide kp-bad'));
    form.lastElementChild.onclick = () =>
      KumoPage.confirm({
        title: TR('Supprimer {name} ?', { name: KumoSpaces.categoryName(c) }),
        label: T('Supprimer'),
        danger: true,
        fn: () => KumoPage.send({ type: 'space-delete-category', server: s.id, id }),
      });
  }

  const actions = {
    soundboard: () => KumoSoundboard.open(target),
    'room-new': () => room(null),
    room: ({ id }) => room(id),
    category: ({ id }) => category(id),
    'category-move': ({ id, delta }) => page.run(op('space-rank-category', { id, delta: Number(delta) }), T('Ordre modifié.')),
    'room-move': ({ id, delta }) => {
      const c = current().channels.find((x) => x.id === id);
      const peers = inCategory(current(), categoryOf(c));
      const at = peers.indexOf(c);
      const before = peers[at + (delta === '1' ? 2 : -1)]?.id ?? null;
      page.run(op('space-move', { id, category: categoryOf(c), before }), T('Ordre modifié.'));
    },
    role: ({ id }) => page.go('roles', id),
    'role-move': ({ id, delta }) => page.run(op('space-rank', { id, delta: Number(delta) }), T('Ordre modifié.')),
    'role-delete': ({ id }) =>
      page.confirm({
        title: TR('Supprimer {name} ?', { name: current().roles.find((r) => r.id === id).name }),
        note: T('Ses membres perdront les droits associés.'),
        label: T('Supprimer'),
        danger: true,
        op: async () => {
          await KumoPage.send(op('space-delete-role', { id }));
          page.detail = null;
        },
      }),
    member: ({ id }) => page.go('members', Number(id)),
    'profile-card': ({ id }) => showProfile(person(Number(id))),
    voice: ({ id }) => KumoVoiceControls.controls(target, Number(id)),
    remove: ({ id }) =>
      page.confirm({
        title: TR('Exclure {name} ?', { name: person(Number(id)).name }),
        note: T('Cette personne perdra l’accès au serveur. Ses messages resteront visibles.'),
        label: T('Exclure'),
        danger: true,
        op: op('remove-member', { member: Number(id) }),
      }),
    'copy-code': async () => {
      try {
        await navigator.clipboard.writeText(invitation().code);
        page.status(T('Code copié.'));
      } catch {
        page.el.querySelector('.kp-code input').select();
      }
    },
    revoke: () =>
      page.confirm({
        title: T('Révoquer cette invitation ?'),
        note: T('Le code cessera de fonctionner.'),
        label: T('Révoquer'),
        danger: true,
        op: op('space-revoke', { code: invitation().code }),
      }),
    friends: () => KumoSpaces.invite(),
    restore: ({ id }) => page.run(op('space-restore', { member: Number(id) }), T('Exclusion levée')),
    lock: (_, input, value) => page.run(op('space-lock', { value })),
    transfer: (_, input, value) => {
      input.value = '';
      const p = person(Number(value));
      page.confirm({
        title: TR('Transférer {name} ?', { name: current().name }),
        note: TR('{name} aura tous les droits sur ce serveur. L’invitation en cours sera révoquée.', { name: p.name }),
        label: T('Transférer'),
        danger: true,
        typed: current().name,
        op: op('space-transfer', { member: p.id }),
      });
    },
    delete: () =>
      page.confirm({
        title: TR('Supprimer {name} ?', { name: current().name }),
        note: T('Salons et messages sont effacés pour tout le monde. C’est définitif.'),
        label: T('Supprimer'),
        danger: true,
        typed: current().name,
        op: op('space-delete', { name: current().name }),
      }),
    leave: () => {
      const s = current();
      const next = s.owner === who ? (s.members.find((id) => id !== who) ?? null) : s.owner;
      page.confirm({
        title: TR('Quitter {name} ?', { name: s.name }),
        note:
          s.members.length === 1
            ? T('Tu es le dernier membre : le serveur et son historique seront supprimés.')
            : s.owner === who
              ? TR('La gestion sera confiée à {name}.', { name: person(next).name })
              : T('Tu perdras l’accès à ce serveur.'),
        label: T('Quitter'),
        danger: true,
        op: op('leave-space', { nextOwner: next }),
      });
    },
  };
  const views = { profile, rooms, roles, members, invites, bans, log, danger };
  const page = KumoPage.create({
    id: 'space-panel',
    title: () => T('Paramètres du serveur'),
    brand: () =>
      `<span class="kp-brand-icon">${KumoGroups.symbol(current())}</span><span><strong class="cut">${esc(current().name)}</strong><small>${esc(T('Paramètres du serveur'))}</small></span>`,
    sections,
    watch: () => (current() ? [current(), data.serverConsole?.[target]?.history, data.spaceInvites] : null),
    view: (id) => views[id](page),
    actions,
  });
  page.el.addEventListener('submit', (e) => {
    if (e.target.id !== 'kp-invite') return;
    e.preventDefault();
    const v = new FormData(e.target);
    page.run(op('space-invite', { hours: Number(v.get('hours')), limit: Number(v.get('limit')) }), T('Invitation créée.'));
  });
  // Anciens noms d'onglets encore utilisés ailleurs dans l'interface.
  const names = { home: 'profile', console: 'log' };
  function open(section = 'profile', detail = null) {
    if (!server() || server().kind === 'group') return;
    if (page.el.open && target !== sid) page.el.close();
    target = sid;
    page.open(names[section] || section, detail);
  }

  // Une petite roue à côté de chaque salon, visible au toucher comme au clavier.
  function gears(s) {
    for (const row of document.querySelectorAll('#channels .channel')) {
      const c = s.channels.find((x) => x.id === row.dataset.id);
      if (!c) continue;
      if (c.limit)
        row.insertAdjacentHTML(
          'beforeend',
          `<span class="kp-limit" title="${esc(TR('Limite : {n}', { n: c.limit }))}">${icon('UserRound', 12)}${c.limit}</span>`,
        );
      if (!can(s, who, 'admin')) continue;
      const wrap = document.createElement('div');
      wrap.className = 'kp-room';
      row.replaceWith(wrap);
      const name = TR('Régler {name}', { name: c.name });
      wrap.append(row);
      wrap.insertAdjacentHTML(
        'beforeend',
        `<button type="button" class="icon" title="${esc(name)}" aria-label="${esc(name)}">${icon('Settings', 16)}</button>`,
      );
      wrap.lastElementChild.onclick = () => room(c.id);
    }
  }
  // Prévenir avant d'ouvrir le micro. Le serveur refuse de toute façon une place en trop.
  async function seat(id) {
    if (!KumoStore.desktop && !KumoStore.shared) return true;
    try {
      const { count, limit } = await KumoStore.account('signal', { type: 'voice-room', room: id });
      if (!limit || count < limit) return true;
      notify(T('Ce salon vocal est complet.'));
      return false;
    } catch (error) {
      notify(KumoI18n.message(error.message));
      return false;
    }
  }
  KumoStore.on((msg) => {
    if (msg.type !== 'voice-full' || Voice.room !== msg.room) return;
    Voice.stop();
    notify(T('Ce salon vocal est complet.'));
  });
  return { open, room, category, gears, seat };
})();
