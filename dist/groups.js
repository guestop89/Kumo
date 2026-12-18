'use strict';
// L'espace d'un groupe ne contient qu'un fil, accessible depuis l'onglet Amis.
const KumoGroups = (() => {
  const isGroup = (s = server()) => s?.kind === 'group';
  const unseen = () => data.servers.some((s) => isGroup(s) && unread(s.channels[0].id));
  const memberCount = (n) => n + (n > 1 ? ' membres' : ' membre');
  const label = (s) => (isGroup(s) ? 'groupe' : 'serveur');

  function sidebar() {
    const list = data.servers.filter(isGroup);
    const top = `<div class="category direct">Groupes ${list.length ? button('kg-new', 'Plus', 'Créer un groupe', '', '', 17) : ''}</div>`;
    if (!list.length)
      return (
        top +
        `<button class="channel kg-new" data-act="kg-new">${icon('UsersRound', 19)}Créer un groupe</button>`
      );
    return (
      top +
      list
        .map((s) => {
          const n = unread(s.channels[0].id);
          return `<button class="user-row kg-group ${sid === s.id ? 'active' : ''}" data-act="kg-open" data-id="${s.id}" aria-pressed="${sid === s.id}" title="${esc(s.name)}">
        <span class="kg-symbol">${icon(s.emblem || 'UsersRound', 20)}</span>
        <span class="user-text"><strong class="cut">${esc(s.name)}</strong><small>${memberCount(s.members.length)}</small></span>
        ${n ? `<span class="count">${n}</span>` : ''}
      </button>`;
        })
        .join('')
    );
  }

  // Les utilisateurs retirés ne doivent plus recevoir le flux vocal déjà établi.
  function checkVoice() {
    if (!Voice.room) return;
    const space = data.servers.find((s) => s.channels.some((c) => c.id === Voice.room));
    if (!space) return Voice.stop();
    for (const [id, peer] of Voice.peers) {
      if (space.members.includes(peer.user)) continue;
      Voice.peers.delete(id);
      peer.pc.close();
      peer.audio.srcObject = null;
    }
  }

  function reconcile() {
    checkVoice();
    if (!sid || channel()) return false;
    dialog.close();
    const fallback = channels().find((c) => c.group === 1);
    if (fallback) go(sid, fallback.id);
    else go('', 'friends');
    return true;
  }

  function icons(selected = '', group = false, logo = false) {
    const labels = ['Groupe', 'Jeux', 'Musique', 'Lecture', 'Création', 'Nuit', 'Nuage', 'Étincelles'];
    const defaults = group ? [] : [''];
    return `<fieldset class="kg-icons">
      <legend>Icône</legend>
      ${[...defaults, ...KumoModel.emblems]
        .map((name) => {
          const description = name
            ? labels[KumoModel.emblems.indexOf(name)]
            : logo
              ? 'Icône d’origine'
              : 'Initiales';
          return `<label title="${description}">
          <input type="radio" name="emblem" aria-label="${description}" value="${name}" ${selected === name ? 'checked' : ''}>
          <span>${name ? icon(name, 19) : logo ? icon('Orbit', 19) : 'Aa'}</span>
        </label>`;
        })
        .join('')}
    </fieldset>`;
  }

  function showForm(title, body, submitText, onSubmit, cancel = 'close') {
    modal(
      title,
      `<form id="kg-form" autocomplete="off">
      ${body}<p id="form-error" role="alert"></p>
      <div class="form-actions"><button type="button" class="secondary" data-act="${cancel}">Annuler</button>
      <button class="primary" type="submit">${esc(submitText)}</button></div></form>`,
      'kg-dialog',
    );
    const el = $('#kg-form');
    el.onsubmit = async (e) => {
      e.preventDefault();
      const submit = el.querySelector('[type=submit]');
      if (submit.disabled) return;
      submit.disabled = true;
      $('#form-error').textContent = '';
      try {
        await onSubmit(new FormData(el));
      } catch (error) {
        showError(error.message);
      } finally {
        submit.disabled = false;
      }
    };
  }

  function friends(list) {
    if (!list.length)
      return '<p class="hint">Tu pourras inviter des amis dès qu’ils auront accepté ta demande.</p>';
    return `<fieldset class="kg-friends"><legend>Inviter des amis</legend>
      <div class="kg-list scroll">
        ${list
          .map(
            (p) => `<label class="kg-person">${face(p, 30, true)}${username(p)}
          <input type="checkbox" name="member" value="${p.id}" aria-label="${esc(p.name)}">
        </label>`,
          )
          .join('')}
      </div>
    </fieldset>`;
  }

  function newGroup() {
    showForm(
      'Créer un groupe',
      field('Nom du groupe', 'name', 'Ex. Les noctambules') +
        icons('UsersRound', true) +
        friends(allDms()) +
        '<p class="hint">Seuls les membres ont accès à la discussion. Les groupes ne sont pas chiffrés de bout en bout.</p>',
      'Créer le groupe',
      async (values) => {
        const id = KumoStore.uuid();
        if (
          await commit({
            type: 'group',
            id,
            name: values.get('name'),
            emblem: values.get('emblem'),
            members: values.getAll('member').map(Number),
          })
        ) {
          dialog.close();
          go(id, id + '-main');
        }
      },
    );
  }

  function invite() {
    const s = server();
    const available = allDms().filter((p) => !s.members.includes(p.id));
    if (!available.length) {
      modal(
        'Inviter des amis',
        `<p class="hint">Aucun autre ami à inviter pour le moment.</p>
        <button class="primary wide" data-act="add-friend">${icon('UserRoundPlus', 18)}Ajouter un ami</button>`,
      );
      return;
    }
    showForm(
      'Ajouter des membres',
      friends(available) +
        '<p class="hint">Les personnes choisies rejoindront le groupe immédiatement et verront tout son historique.</p>',
      'Ajouter',
      async (values) => {
        const members = values.getAll('member').map(Number);
        if (!members.length) return showError('Sélectionne au moins un ami.');
        if (await commit({ type: 'member', server: s.id, members })) {
          dialog.close();
          render(atEnd());
          notify(members.length === 1 ? 'Membre ajouté.' : 'Membres ajoutés.');
        }
      },
    );
  }

  function settings() {
    const s = server();
    if (!s) return;
    const owner = s.owner === who;
    const canLeave = s.id !== 'home-' + who;
    const title = 'Paramètres du ' + label(s);
    const body = `${owner ? field('Nom du ' + label(s), 'name', '', s.name) + icons(s.emblem, isGroup(s), !!s.logo) : `<p class="hint">${esc(s.name)}</p>`}
    ${
      owner && !isGroup(s)
        ? `<div class="kg-section">Salons ${button('add-channel', 'Plus', 'Créer un salon', '1', '', 18)}</div>
      <div class="kg-list scroll">${s.channels
        .map(
          (c) =>
            `<button type="button" class="option" data-act="kg-channel" data-id="${c.id}" title="Modifier ${esc(c.name)}">${icon(c.icon, 17)}<span class="cut">${esc(c.name)}</span>${icon('Pencil', 15)}</button>`,
        )
        .join('')}</div>`
        : ''
    }
    <div class="kg-section">${memberCount(s.members.length)} ${owner ? button('add-member', 'UserRoundPlus', 'Ajouter des membres', '', '', 18) : ''}</div>
    <div class="kg-list scroll">${s.members
      .map(person)
      .map(
        (p) =>
          `<div class="kg-person">${face(p, 30, true)}${username(p, true)}
        ${owner && p.id !== who ? button('kg-remove', 'UserRoundMinus', 'Retirer ' + p.name, p.id, 'danger', 17) : ''}
      </div>`,
      )
      .join('')}</div>
    ${canLeave ? `<button type="button" class="option danger kg-leave" data-act="kg-leave">${icon('LogOut', 17)}Quitter le ${label(s)}</button>` : ''}`;
    if (!owner) return modal(title, body, 'kg-dialog');
    showForm(title, body, 'Enregistrer', async (values) => {
      if (
        await commit({
          type: 'space-settings',
          server: s.id,
          name: values.get('name'),
          emblem: values.get('emblem'),
          ...(values.has('photo') ? { photo: values.get('photo') } : {}),
        })
      ) {
        dialog.close();
        render(atEnd());
      }
    });
    if (!isGroup(s)) KumoSpaces.attachPhoto($('#kg-form'), s);
  }

  function editChannel(id) {
    const c = channels().find((c) => c.id === id);
    if (!c) return notify('Salon introuvable.');
    const spaceId = sid;
    const removable = c.group !== 1 || channels().some((x) => x.group === 1 && x.id !== id);
    showForm(
      'Modifier le salon',
      field('Nom du salon', 'name', '', c.name) +
        (c.group === 2 ? '' : field('Description', 'topic', 'Facultative', c.topic, 80, false)) +
        (removable
          ? `<button type="button" class="option danger kg-leave" data-act="kg-delete-channel" data-id="${id}">${icon('Trash2', 17)}Supprimer le salon</button>`
          : ''),
      'Enregistrer',
      async (values) => {
        let name = values.get('name').trim();
        if (c.group !== 2) name = name.toLowerCase().replace(/^#+/, '').trim().replace(/\s+/g, '-');
        if (await commit({ type: 'edit-channel', id, server: spaceId, name, topic: values.get('topic') })) {
          render(atEnd());
          settings();
        }
      },
      'kg-settings',
    );
  }

  function confirmChange(action, id) {
    const s = server();
    if (!s) return;
    let title, text, submit, op;
    switch (action) {
      case 'kg-delete-channel': {
        const c = channels().find((c) => c.id === id);
        if (!c) return settings();
        title = 'Supprimer « ' + c.name + ' » ?';
        text = 'Le salon et ses messages seront définitivement supprimés pour tous les membres.';
        submit = 'Supprimer';
        op = { type: 'remove-channel', server: s.id, id };
        break;
      }
      case 'kg-remove': {
        const member = Number(id);
        if (!s.members.includes(member)) return settings();
        title = 'Retirer ' + person(member).name + ' ?';
        text = 'Cette personne perdra l’accès au ' + label(s) + '. Ses messages resteront visibles.';
        submit = 'Retirer';
        op = { type: 'remove-member', server: s.id, member };
        break;
      }
      case 'kg-leave': {
        title = 'Quitter « ' + s.name + ' » ?';
        text =
          s.members.length === 1
            ? 'Tu es le dernier membre. Le ' +
              label(s) +
              ' et tout son historique seront définitivement supprimés.'
            : 'Tu perdras l’accès au ' +
              label(s) +
              '. Tes messages resteront visibles.' +
              (s.owner === who
                ? ' La gestion sera confiée à ' + person(s.members.find((id) => id !== who)).name + '.'
                : '');
        submit = 'Quitter';
        op = {
          type: 'leave-space',
          server: s.id,
          nextOwner: s.owner === who ? (s.members.find((id) => id !== who) ?? null) : s.owner,
        };
        break;
      }
    }
    showForm(
      title,
      `<p class="hint">${esc(text)}</p>`,
      submit,
      async () => {
        if (!(await commit(op))) return;
        dialog.close();
        if (!reconcile()) {
          render(atEnd());
          settings();
        }
      },
      'kg-settings',
    );
  }

  const pollIcon = (size = 20) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 16v-3m4 3V8m4 8v-6"/></svg>`;
  function composer() {
    if (!$('#kg-poll')) {
      $('.attach').insertAdjacentHTML(
        'afterend',
        `<button id="kg-poll" type="button" class="icon" data-act="kg-poll" aria-label="Créer un sondage" title="Créer un sondage">${pollIcon(22)}</button>`,
      );
    }
    $('#kg-poll').hidden = !sid || !!editId;
  }

  function newPoll() {
    if (!channel()) return;
    const room = cid;
    showForm(
      'Créer un sondage',
      field('Question', 'name', 'Quand est-ce qu’on se retrouve ?', '', 180) +
        `<button type="button" class="option kg-week" data-act="kg-week">${icon('Sparkles', 17)}Proposer les 7 prochains jours</button>
      <div id="kg-options"></div>
      <button type="button" class="option kg-add" data-act="kg-add-choice">${icon('Plus', 17)}Ajouter un choix</button>
      <label class="kg-multiple"><input name="multiple" type="checkbox">Autoriser plusieurs réponses</label>
      <p class="hint">Les membres peuvent voir les votes et changer leur réponse jusqu’à la clôture.</p>`,
      'Publier',
      async (values) => {
        const options = values.getAll('choice').map((s) => s.trim());
        if (
          await commit({
            type: 'poll',
            channel: room,
            text: values.get('name'),
            options,
            multiple: values.has('multiple'),
          })
        ) {
          dialog.close();
          render(true);
          draft.focus();
        }
      },
    );
    addChoice(false);
    addChoice(false);
    $('#kg-options').oninput = labelChoices;
  }
  function proposeWeek() {
    const date = new Date();
    const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const list = $('#kg-options');
    if (!list || Array.from(list.querySelectorAll('input')).some((input) => input.value)) return;
    const title = $('#kg-form [name=name]');
    if (!title.value.trim()) title.value = 'Quels jours es-tu disponible ?';
    $('#kg-form [name=multiple]').checked = true;
    list.replaceChildren();
    date.setHours(12, 0, 0, 0);
    for (let n = 0; n < 7; n++) {
      date.setDate(date.getDate() + 1);
      addChoice(false);
      const option = fmt.format(date);
      list.lastElementChild.querySelector('input').value = option[0].toUpperCase() + option.slice(1);
    }
    $('.kg-week').hidden = true;
    title.focus();
  }
  function addChoice(focus = true) {
    const list = $('#kg-options');
    if (!list || list.children.length === 8) return;
    const row = document.createElement('div');
    row.className = 'kg-choice';
    row.innerHTML =
      `<label class="field"><input name="choice" type="text" maxlength="80" required></label>` +
      button('kg-remove-choice', 'X', 'Retirer le choix', '', '', 17);
    list.append(row);
    labelChoices();
    if (focus) row.querySelector('input').focus();
  }
  function labelChoices() {
    const inputs = $('#kg-options').querySelectorAll('input');
    inputs.forEach((input, i) => {
      input.placeholder = 'Choix ' + (i + 1);
      input.setAttribute('aria-label', input.placeholder);
      const remove = input.closest('.kg-choice').querySelector('button');
      remove.hidden = inputs.length <= 2;
      remove.setAttribute('aria-label', 'Retirer le choix ' + (i + 1));
    });
    $('.kg-add').hidden = inputs.length >= 8;
    $('.kg-week').disabled = Array.from(inputs).some((input) => input.value);
  }

  function poll(m) {
    const p = m.poll;
    const total = new Set(p.votes.flat()).size;
    const best = Math.max(...p.votes.map((v) => v.length));
    const common = p.multiple && total > 1 ? p.options.filter((_, i) => p.votes[i].length === total) : [];
    const mayClose = !p.closed && (m.author === who || server()?.owner === who);
    return `<section class="kg-poll" aria-label="Sondage">
      <div class="kg-meta">${pollIcon(17)} ${p.closed ? 'Sondage terminé' : p.multiple ? 'Choix multiples' : 'Choix unique'}</div>
      <h3>${esc(m.text)}</h3>
      ${p.options
        .map((text, i) => {
          const votes = p.votes[i];
          const mine = votes.includes(who);
          const lead = best && votes.length === best;
          const percent = total ? Math.round((100 * votes.length) / total) : 0;
          const voters = votes
            .map((id) => person(id)?.name)
            .filter(Boolean)
            .join(', ');
          return `<button type="button" class="kg-answer" style="--pct:${percent}%" data-act="kg-vote" data-id="${m.id}" data-choice="${i}"
          aria-pressed="${mine}" title="${esc(voters || 'Aucun vote')}" ${p.closed ? 'disabled' : ''}>
          ${mine ? icon('CircleCheck', 18) : '<span class="kg-ring"></span>'}
          <span>${esc(text)}</span>
          ${lead && p.closed ? icon('Crown', 16) : ''}
          <strong>${votes.length}</strong><small>${percent} %</small>
        </button>`;
        })
        .join('')}
      ${common.length ? `<div class="kg-common">${icon('Sparkles', 16)}<span>Choix en commun · ${esc(common.join(', '))}</span></div>` : ''}
      <div class="kg-meta">
        <button data-act="kg-results" data-id="${m.id}" title="Voir le détail des votes">${total} ${total > 1 ? 'participants' : 'participant'} ${icon('ChevronRight', 15)}</button>
        ${mayClose ? `<button data-act="kg-close-poll" data-id="${m.id}">Clore le sondage</button>` : ''}
      </div>
    </section>`;
  }
  function viewVotes(id) {
    const m = findMsg(id);
    if (!m?.poll) return;
    const p = m.poll;
    modal(
      'Détail des votes',
      `<p class="hint">${esc(m.text)}</p>` +
        p.options
          .map(
            (option, i) =>
              `<div class="kg-section">${esc(option)} · ${p.votes[i].length}</div>
        <p class="hint">${esc(
          p.votes[i]
            .map((id) => person(id)?.name)
            .filter(Boolean)
            .join(', ') || 'Aucun vote',
        )}</p>`,
          )
          .join(''),
      'kg-dialog',
    );
  }

  async function action(target) {
    const { act, id, choice } = target.dataset;
    switch (act) {
      case 'kg-new':
        return newGroup();
      case 'kg-open': {
        const s = data.servers.find((s) => s.id === id && isGroup(s));
        if (s) go(s.id, s.channels[0].id);
        return;
      }
      case 'kg-settings':
        return settings();
      case 'kg-remove':
      case 'kg-leave':
      case 'kg-delete-channel':
        return confirmChange(act, id);
      case 'kg-channel':
        return editChannel(id);
      case 'kg-poll':
        return newPoll();
      case 'kg-week':
        return proposeWeek();
      case 'kg-add-choice':
        return addChoice();
      case 'kg-remove-choice':
        target.closest('.kg-choice').remove();
        labelChoices();
        return;
      case 'kg-vote':
        target.disabled = true;
        await updateMessage({ type: 'vote', id, choice: Number(choice) });
        target.disabled = false;
        return;
      case 'kg-results':
        return viewVotes(id);
      case 'kg-close-poll':
        return showForm(
          'Clore le sondage ?',
          '<p class="hint">Les résultats seront définitifs et resteront visibles ici.</p>',
          'Clore',
          async () => {
            if (await commit({ type: 'close-poll', id })) {
              dialog.close();
              drawMessages(atEnd());
            }
          },
        );
    }
  }

  return { isGroup, unseen, sidebar, checkVoice, reconcile, icons, invite, composer, poll, action };
})();
