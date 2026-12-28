'use strict';
// Accès depuis la liste des participants et depuis les réglages des membres.
const KumoVoiceControls = (() => {
  const tr = (text) => KumoI18n.t(text);
  function effect(kind, member, name = '') {
    if (data?.settings?.callEffects === false) return;
    const leaving = kind === 'leave';
    const self = member === who;
    const label =
      name ||
      (self
        ? leaving
          ? tr('Tu as quitté le vocal')
          : tr('Tu as rejoint le vocal')
        : (person(member)?.name || tr('Un membre')) +
          ' ' +
          tr(leaving ? 'a quitté le vocal' : 'a rejoint le vocal'));
    if (!name && ['join', 'leave'].includes(kind)) return KumoNotif.voice(kind, member, label);
    const node = document.createElement('div');
    node.className = 'kv-flash kv-' + kind + (self ? ' kv-self' : '');
    node.setAttribute('role', 'status');
    node.innerHTML =
      icon(kind==='mute'?'MicOff':kind==='deaf'?'Headphones':name ? 'Music' : leaving ? 'PhoneOff' : self ? 'Headphones' : 'UserRoundPlus', 17) +
      '<span class="cut">' +
      esc(label) +
      '</span><i></i><i></i><i></i>';
    document.querySelector('.kv-flash')?.remove();
    (dialog.open ? dialog : document.body).append(node);
    setTimeout(() => node.remove(), 2200);
  }
  function rows(s, c) {
    if (Voice.room !== c.id) return '';
    const users = new Map([[who, { muted: Voice.muted, deaf: Voice.deaf }]]);
    for (const p of Voice.peers.values()) if (p.user !== who) users.set(p.user, p);
    return [...users]
      .map(([id, p]) => {
        const user = person(id);
        if (!user) return '';
        const limits = KumoSpacesModel.voiceLimits(s, id);
        const muted = p.muted || limits.mute;
        const deaf = p.deaf || limits.deaf;
        const label = limits.deaf
          ? 'Sourdine imposée'
          : limits.mute
            ? 'Micro bloqué'
            : deaf
              ? 'Son coupé'
              : muted
                ? 'Micro coupé'
                : '';
        const title = [user.name, label && tr(label), tr(id === who ? 'Mon profil' : 'Réglages vocaux')]
          .filter(Boolean)
          .join(' · ');
        return `<button class="in-voice" ${id === who ? 'data-act="member" data-id="' + id + '"' : 'data-kv-user="' + id + '"'}
        title="${esc(title)}" aria-label="${esc(title)}">${face(user, 23)} <span>${esc(user.name)}</span>
        ${limits.deaf || limits.mute ? icon('LockKeyhole', 13) : ''}
        ${deaf ? icon('HeadphoneOff', 15) : muted ? icon('MicOff', 15) : Voice.level(id) === 0 ? icon('Volume2', 15) : ''}
        ${id !== who ? icon('ChevronRight', 13) : ''}</button>`;
      })
      .join('');
  }
  function controls(space, member, back) {
    const s = data.servers.find((s) => s.id === space);
    if (!s?.members.includes(member) || !person(member)) return dialog.close();
    const editable = KumoSpacesModel.canSilence(s, who, member);
    const limits = KumoSpacesModel.voiceLimits(s, member);
    const level = Voice.level(member);
    const toggle = (
      key,
      name,
      description,
      glyph,
    ) => `<button type="button" class="sp-choice" data-limit="${key}" aria-pressed="${!!limits[key]}">
      <span class="sp-symbol">${icon(glyph, 19)}</span><span><strong>${name}</strong><small>${description}</small></span>
      <b>${limits[key] ? 'Oui' : 'Non'}</b></button>`;
    modal(
      'Vocal · ' + person(member).name,
      `<div class="sp-body" id="kv-peer">
      <label class="field">Volume pour moi <output>${level} %</output>
      <input type="range" min="0" max="200" step="5" value="${level}" aria-label="Volume de ce membre pour moi"></label>
      <p class="hint">À 0 %, tu n’entends plus sa voix ni ses sons. Au-delà de 100 %, sa voix est amplifiée. Ce réglage reste sur cet appareil.</p>
      ${
        editable
          ? '<h3>' +
            tr('Pour tout le serveur') +
            ' · ' +
            esc(s.name) +
            '</h3>' +
            toggle('mute', 'Bloquer le micro', 'Empêche de parler et de diffuser des sons.', 'MicOff') +
            toggle('deaf', 'Mettre en sourdine', 'Coupe aussi la réception du son.', 'HeadphoneOff') +
            '<p class="hint">Les restrictions restent actives après une reconnexion. Une fois le blocage levé, le membre doit réactiver son micro.</p>'
          : ''
      }
      <p id="form-error" role="alert"></p>
      <div class="form-actions"><button class="secondary" data-act="member" data-id="${member}">Voir le profil</button>
      <button class="primary" data-kv-done>${back ? 'Retour aux membres' : 'Terminé'}</button></div></div>`,
      'sp-window',
    );
    const body = $('#kv-peer');
    const input = body.querySelector('input');
    input.oninput = () => {
      Voice.setLevel(member, Number(input.value));
      body.querySelector('output').textContent = input.value + ' %';
    };
    body.querySelector('[data-kv-done]').onclick = () => (back ? back() : dialog.close());
    for (const b of body.querySelectorAll('[data-limit]')) {
      b.onclick = async () => {
        const limit = b.dataset.limit;
        body.querySelectorAll('[data-limit]').forEach((el) => (el.disabled = true));
        if (await commit({ type: 'space-voice', server: space, member, limit, enabled: !limits[limit] })) {
          KumoGroups.checkVoice();
          drawSidebar();
          if (body.isConnected && dialog.open) {
            controls(space, member, back);
            dialog.querySelector('[data-limit="' + limit + '"]')?.focus();
          }
        }
        body.querySelectorAll('[data-limit]').forEach((el) => (el.disabled = false));
      };
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kv-user]');
    if (b && Voice.room) controls(sid, Number(b.dataset.kvUser));
  });
  return { rows, controls, effect };
})();
