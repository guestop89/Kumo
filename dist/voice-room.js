'use strict';
// The roster is for discovery only. Media and the speaking signal come from WebRTC.
const KumoRoom = (() => {
  let interval, arrivalExpiry;
  // Libellés traduits au moment du rendu ; le résultat de trv, valeurs comprises, est échappé ensuite.
  const tr = (text) => KumoI18n.t(text);
  const trv = (text, values) => tr(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
  const pad = (n) => String(n).padStart(2, '0');
  function duration() {
    const t = Math.max(0, Math.floor((Date.now() - (Voice.joinedAt || Date.now())) / 1000));
    return (t >= 3600 ? Math.floor(t / 3600) + ':' : '') + pad(Math.floor(t / 60) % 60) + ':' + pad(t % 60);
  }
  function timer() {
    return '<time class="kr-timer" title="' + esc(tr('Temps passé dans cet appel')) + '">' + duration() + '</time>';
  }
  function tick() {
    if (!Voice.room) {
      clearInterval(interval);
      interval = null;
      return;
    }
    const now = duration();
    for (const el of document.querySelectorAll('.kr-timer')) el.textContent = now;
  }
  function details(id) {
    if (!id || !data) return;
    const friend = indexView().direct.get(id);
    if (friend && relation(friend.id)?.accepted)
      return { id, friend, name: friend.name, label: tr('Appel privé') };
    for (const s of data.servers) {
      const c = s.channels.find((c) => c.id === id && c.group === 2);
      if (c && KumoSpacesModel.can(s, who, 'read', c)) return { id, s, name: c.name, label: s.name };
    }
  }
  function participants(room) {
    const active = room.id === Voice.room;
    const users = new Map();
    if (active) users.set(who, {
      user: who, muted: Voice.muted, deaf: Voice.deaf, streaming: Voice.streaming, joinedAt: Voice.joinedAt,
    });
    for (const p of KumoCalls.roster(room.id)) if (p.user !== who) users.set(p.user, p);
    if (active) for (const p of Voice.peers.values()) {
      if (p.user === who || (users.get(p.user)?.streaming && users.get(p.user)?.pc)) continue;
      users.set(p.user, p);
    }
    const result = [];
    for (const p of users.values()) {
      const user = p.user;
      if (room.s ? !room.s.members.includes(user) : user !== who && user !== room.friend.id) continue;
      const member = person(user);
      if (!member) continue;
      const limits = KumoSpacesModel.voiceLimits(room.s, user);
      const deaf = p.deaf || limits.deaf;
      const muted = deaf || p.muted || limits.mute;
      const connecting = active && user !== who && p.pc?.connectionState !== 'connected';
      const status = tr(limits.deaf ? 'Sourdine imposée' : limits.mute ? 'Micro bloqué' :
        deaf ? 'Son coupé' : muted ? 'Micro coupé' : connecting ? 'Connexion…' :
        active && Voice.level(user) === 0 ? 'Volume à zéro' : 'En vocal');
      result.push({
        user, member, status, muted, deaf, streaming: p.streaming, joinedAt: p.joinedAt,
        speaking: active && !muted && Voice.isSpeaking(user),
      });
    }
    return result;
  }
  function portrait(p, size) {
    const arrival = Number(p.joinedAt);
    const stamp = Number.isFinite(arrival) && arrival > 0 ? arrival : 0;
    return `<span class="kr-portrait" data-kr-arrival="${stamp}">${face(p.member, size)}</span>`;
  }
  // The expiry also runs in Save mode and with animations disabled.
  function arrivals() {
    clearTimeout(arrivalExpiry);
    let next = Infinity;
    const now = Date.now();
    for (const el of document.querySelectorAll('[data-kr-arrival]')) {
      const age = now - Number(el.dataset.krArrival);
      el.removeAttribute('data-kr-arrival');
      if (age >= 2000 || age < -2000) continue;
      el.style.setProperty('--kr-offset', -Math.max(0, age) + 'ms');
      el.dataset.krExpires = now + 2000 - Math.max(0, age);
      el.classList.add('kr-arrival');
    }
    for (const el of document.querySelectorAll('[data-kr-expires]')) {
      const left = Number(el.dataset.krExpires) - now;
      if (left > 0) next = Math.min(next, left);
      else {
        el.classList.remove('kr-arrival');
        el.removeAttribute('data-kr-expires');
      }
    }
    if (Number.isFinite(next)) arrivalExpiry = setTimeout(arrivals, next);
  }
  function attrs(p, id) {
    return `data-kr-user="${p.user}" data-kr-id="${esc(id)}" data-kr-speaking="${!!p.speaking}"`;
  }
  function mini(room) {
    return participants(room).map((p) => {
      const label = p.member.name + ' · ' + p.status + (p.streaming ? ' · ' + tr('En direct') : '');
      return `<button class="in-voice" ${attrs(p, room.id)} title="${esc(label)}" aria-label="${esc(label)}">
        ${portrait(p, 22)}<span>${esc(p.member.name)}</span>
        ${p.streaming ? '<b class="kr-live">LIVE</b>' : ''}
        ${p.deaf ? icon('HeadphoneOff', 14) : p.muted ? icon('MicOff', 14) : ''}
      </button>`;
    }).join('');
  }
  function rows(s, c) {
    return `<div data-kr-rows="${esc(c.id)}">${mini({ id: c.id, s })}</div>`;
  }
  function tile(p, room) {
    const active = Voice.room === room.id;
    const own = p.user === who;
    const name = esc(p.member.name);
    const operation = own || !active ? 'Voir le profil de {name}' : 'Volume de {name}';
    return `<div class="kr-tile">
      <button class="kr-person" ${attrs(p, room.id)} aria-label="${esc(trv(operation, { name: p.member.name }))}">
        ${portrait(p, 60)}
        <strong class="cut">${own ? esc(trv('{name} (toi)', { name: p.member.name })) : name}</strong>
        <span class="kr-state" data-kr-talk="${esc(tr('Parle'))}">${icon(p.deaf ? 'HeadphoneOff' : p.muted ? 'MicOff' : 'Mic', 14)}<span>${esc(p.status)}</span></span>
        ${!own && active ? '<i>' + icon('Volume2', 17) + '</i>' : ''}
      </button>
      ${p.streaming ? `<button class="kr-stream" data-kr-watch="${p.user}" aria-label="${esc(own ? tr('Arrêter le partage') : trv('Regarder le partage de {name}', { name: p.member.name }))}">
        <b class="kr-live">LIVE</b>${esc(tr(own ? 'Arrêter' : 'Regarder'))} ${icon('TvMinimalPlay', 16)}
      </button>` : ''}
    </div>`;
  }
  function panel(room) {
    const active = Voice.room === room.id;
    const users = participants(room);
    const otherCall = !active && Voice.room;
    const header = `<div class="kr-status">${icon(room.friend ? 'Phone' : 'AudioLines', 16)}
      <span class="cut">${esc(room.label)}</span>${active ? timer() : ''}
      <span>${icon('UsersRound', 15)} ${users.length}</span></div>`;
    const content = users.length
      ? '<div class="kr-grid">' + users.map(p => tile(p, room)).join('') + '</div>'
      : '<div class="kr-empty">' + icon('Headphones', 32) + '<strong>' + esc(tr('Personne en vocal')) + '</strong></div>';
    const join = room.friend ? 'data-kr-call' : 'data-act="connect" data-id="' + esc(room.id) + '"';
    const tools = active
      ? button('mic', Voice.muted || Voice.deaf ? 'MicOff' : 'Mic', Voice.muted || Voice.deaf ? 'Activer le micro' : 'Couper le micro', '', Voice.muted || Voice.deaf ? 'danger' : '') +
        button('sound', Voice.deaf ? 'HeadphoneOff' : 'Headphones', Voice.deaf ? 'Activer le son' : 'Couper le son', '', Voice.deaf ? 'danger' : '') +
        (navigator.mediaDevices?.getDisplayMedia || Voice.streaming ? `<button class="icon" data-ka-screen="share" aria-pressed="${Voice.streaming}" title="${esc(tr('Partager mon écran'))}" aria-label="${esc(tr('Partager mon écran'))}">${icon('Monitor')}</button>` : '') +
        (navigator.mediaDevices?.getUserMedia ? `<button class="icon" data-kr-camera aria-pressed="${Voice.filming}" title="${esc(tr(Voice.filming ? 'Éteindre la caméra' : 'Allumer la caméra'))}" aria-label="${esc(tr(Voice.filming ? 'Éteindre la caméra' : 'Allumer la caméra'))}">${icon(Voice.filming ? 'Video' : 'VideoOff')}</button>` : '') +
        (KumoVoiceQuality.processed() ? `<button class="icon" data-kr-clean aria-pressed="${KumoVoiceQuality.net()}" title="${esc(tr(KumoVoiceQuality.net() ? 'Arrêter la voix nette' : 'Activer la voix nette'))}" aria-label="${esc(tr(KumoVoiceQuality.net() ? 'Arrêter la voix nette' : 'Activer la voix nette'))}">${icon('AudioWaveform')}</button>` : '') +
        '<button class="icon" data-kr-settings title="' + esc(tr('Réglages audio')) + '" aria-label="' + esc(tr('Réglages audio')) + '">' + icon('Settings') + '</button>' +
        button('leave', 'PhoneOff', 'Raccrocher', '', 'danger')
      : `<button class="primary" ${join} ${Voice.joining ? 'disabled' : ''}>${icon('Headphones', 17)}
          ${esc(tr(Voice.joining ? 'Connexion…' : otherCall ? 'Changer de vocal' : 'Rejoindre'))}</button>`;
    const hint = otherCall ? 'En rejoignant ce vocal, tu quitteras ton appel actuel.' :
      !active ? 'Rejoins pour parler et regarder les partages.' :
      users.length > 1 ? 'Appuie sur un participant ou fais un clic droit pour régler son volume.' : '';
    return header + content + (hint ? '<p class="kr-hint">' + esc(tr(hint)) + '</p>' : '') + '<div class="kr-tools">' + tools + '</div>';
  }

  function open(id = Voice.room) {
    const room = details(id);
    if (!room) return;
    modal(room.name, `<div class="kr-scene" hidden></div><div data-kr-panel="${esc(id)}"></div>`, 'kr-window');
    hidden.clear();
    big = null;
    full = false;
    // Nom de salon ou de membre : jamais traduit.
    dialog.querySelector('h2').setAttribute('translate', 'no');
    sync();
  }
  function volume(room, id, back) {
    if (!room || !person(id)) return;
    if (id === who || room.id !== Voice.room) return showProfile(person(id));
    const level = Voice.level(id);
    const manage = room.s && KumoSpacesModel.canSilence(room.s, who, id);
    modal(tr('Volume') + ' · ' + person(id).name, `
      <label class="kr-range">${esc(tr('Volume pour moi'))} <output>${level} %</output>
        <input type="range" min="0" max="200" step="5" value="${level}" aria-label="${esc(tr('Volume de ce membre pour moi'))}">
      </label>
      <div class="form-actions">
        <button class="secondary" data-act="member" data-id="${id}">${esc(tr('Profil'))}</button>
        ${manage ? '<button class="secondary" data-kr-moderate>' + esc(tr('Modération')) + '</button>' : ''}
        <button class="primary" data-kr-done>${esc(tr(back ? 'Retour au vocal' : 'Terminé'))}</button>
      </div>`, 'kr-volume');
    dialog.querySelector('h2').setAttribute('translate', 'no');
    const input = dialog.querySelector('input');
    input.oninput = () => {
      Voice.setLevel(id, Number(input.value));
      dialog.querySelector('output').textContent = input.value + ' %';
    };
    dialog.querySelector('[data-kr-done]').onclick = () => back && details(room.id) ? open(room.id) : dialog.close();
    if (manage) dialog.querySelector('[data-kr-moderate]').onclick = () => KumoVoiceControls.controls(room.s.id, id);
  }
  // ---- Les images du vocal : écrans partagés et caméras, côte à côte ou un seul en grand.
  const hidden = new Set(); // fermés à la main
  let big = null,
    full = false,
    leftFull = 0;
  const feeds = () => [...Voice.streams().map((s) => ({ ...s, key: String(s.user) })), ...Voice.cameras().map((s) => ({ ...s, key: s.user + 'c' }))];
  function watch(member) {
    if (!(dialog.open && dialog.querySelector('[data-kr-panel]')?.dataset.krPanel === Voice.room)) open(Voice.room);
    hidden.delete(String(member));
    if (member != null && feeds().length > 1) big = String(member);
    sync();
  }
  function stage(room) {
    const node = dialog.querySelector('.kr-scene');
    if (!node) return;
    const here = room.id === Voice.room,
      list = here ? feeds() : [];
    Voice.showCameras(here);
    for (const key of [...hidden]) if (!list.some((s) => s.key === key)) hidden.delete(key);
    const shown = list.filter((s) => !hidden.has(s.key));
    if (!shown.some((s) => s.key === big)) big = null;
    // En plein écran, il y a toujours une image principale.
    if (full && !shown.length) leave();
    if (full && big === null && shown.length) big = shown[0].key;
    Voice.look(shown.filter((s) => !s.own && !s.camera).map((s) => s.user));
    for (const el of node.querySelectorAll(':scope > figure')) if (!shown.some((s) => s.key === el.dataset.key)) el.remove();
    for (const s of shown) {
      let el = [...node.children].find((x) => x.dataset.key === s.key);
      if (!el) {
        el = document.createElement('figure');
        el.dataset.key = s.key;
        el.dataset.user = s.user;
        if (s.camera) el.classList.add('kr-camera');
        if (s.camera && s.own) el.classList.add('kr-miroir');
        const name = person(s.user)?.name || '';
        const tool = (act, glyph, label) => `<button type="button" class="icon" data-kr-ecran="${act}" title="${esc(tr(label))}" aria-label="${esc(tr(label))}">${icon(glyph, 17)}</button>`;
        el.innerHTML = `<div class="kr-vue"><video playsinline muted autoplay></video></div><figcaption>${s.camera ? icon('Video', 15) : '<b class="kr-live">LIVE</b>'}<span class="cut" translate="no">${esc(name)}</span>
          ${s.own && !s.camera ? tool('change', 'Monitor', 'Partager autre chose') : ''}${s.camera ? '' : s.own ? '<span class="kr-vus"></span>' : `<label class="kr-son" hidden><button type="button" class="icon" data-kr-ecran="son" title="${esc(tr('Couper le son du partage'))}" aria-label="${esc(tr('Couper le son du partage'))}">${icon('Volume2', 17)}</button><input type="range" min="0" max="100" value="${Voice.soundLevel(s.user)}" aria-label="${esc(tr('Son du partage'))}"></label>`}${tool('grand', 'TvMinimalPlay', 'Mettre en grand')}${tool('plein', 'Expand', 'Plein écran')}${tool('fermer', 'X', s.own ? (s.camera ? 'Éteindre la caméra' : 'Arrêter le partage') : 'Fermer')}</figcaption>`;
        node.append(el);
        KumoZoom.attach(el.querySelector('.kr-vue'), el.querySelector('video'));
      }
      const video = el.querySelector('video');
      if (video.srcObject?.getVideoTracks()[0] !== s.track) {
        video.srcObject = new MediaStream([s.track]);
        video.play().catch(() => {});
      }
      const main = big === s.key,
        seen = el.querySelector('.kr-vus'),
        loud = el.querySelector('.kr-son');
      if (seen) replace(seen, s.viewers ? icon('Eye', 15) + s.viewers : '');
      if (seen) seen.title = trv('Spectateurs : {n}', { n: s.viewers });
      if (loud) {
        loud.hidden = !s.sound;
        const level = Voice.soundLevel(s.user);
        if (loud.dataset.off !== String(!level)) {
          loud.dataset.off = !level;
          loud.querySelector('button').innerHTML = icon(level ? 'Volume2' : 'VolumeX', 17);
        }
      }
      if (el.classList.contains('kr-grand') && !main) KumoZoom.of(el.querySelector('.kr-vue')).reset();
      el.classList.toggle('kr-grand', main);
    }
    node.hidden = !shown.length;
    node.dataset.count = shown.length;
    node.classList.toggle('kr-un-grand', big !== null && (full || shown.length > 1));
    dialog.classList.toggle('kr-large', shown.length > 0);
    // En plein écran : les personnes de l'appel, sur le côté.
    let side = node.querySelector(':scope > .kr-gens');
    if (!full) side?.remove();
    else {
      if (!side) {
        side = document.createElement('aside');
        side.className = 'kr-gens';
        node.append(side);
      }
      replace(side, participants(room).map((p) => `<span ${attrs(p, room.id)}>${portrait(p, 30)}<b class="cut" translate="no">${esc(p.member.name)}</b>${p.deaf ? icon('HeadphoneOff', 14) : p.muted ? icon('MicOff', 14) : ''}</span>`).join(''));
    }
  }
  // ---- Plein écran. La fenêtre du vocal s'étend d'abord à toute l'appli, puis l'écran suit si le système
  // le permet. La vidéo ne change jamais de place dans la page : rien à relancer, rien ne se coupe.
  async function enter(key) {
    const node = dialog.querySelector('.kr-scene');
    if (!node) return;
    big = key;
    full = true;
    dialog.classList.add('kr-plein');
    sync();
    awake();
    try {
      if (!document.fullscreenElement) await node.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {
      /* Refusé : l'image occupe déjà toute la fenêtre. */
    }
  }
  function leave() {
    if (!full) return;
    full = false;
    leftFull = Date.now();
    dialog.classList.remove('kr-plein', 'kr-calme');
    for (const el of dialog.querySelectorAll('.kr-vue')) KumoZoom.of(el)?.reset();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (feeds().length < 2) big = null;
    requestAnimationFrame(sync);
  }
  document.addEventListener('fullscreenchange', () => !document.fullscreenElement && leave());
  // Échap quitte le plein écran, sans fermer aussi la page du vocal.
  dialog.addEventListener('cancel', (e) => {
    if (e.target !== dialog || !(full || Date.now() - leftFull < 700)) return;
    e.preventDefault();
    leave();
  });
  // Commandes et souris s'effacent quand on ne bouge plus.
  let calm;
  function awake() {
    if (!full) return;
    dialog.classList.remove('kr-calme');
    clearTimeout(calm);
    calm = setTimeout(() => full && dialog.classList.add('kr-calme'), 2600);
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(type, awake, { passive: true });
  let single;
  document.addEventListener('click', (e) => {
    const frame = e.target.closest?.('.kr-scene figure');
    if (!frame) return;
    const act = e.target.closest('[data-kr-ecran]')?.dataset.krEcran || 'image',
      key = frame.dataset.key,
      user = Number(frame.dataset.user);
    clearTimeout(single);
    if (e.target.closest('.kr-son') && act !== 'son') return;
    if (act === 'son') {
      Voice.setSoundLevel(user, Voice.soundLevel(user) ? 0 : 100);
      frame.querySelector('.kr-son input').value = Voice.soundLevel(user);
      return sync();
    }
    // Double-clic : zoomer. Un seul clic attend donc un court instant avant d'agrandir.
    if (act === 'image') {
      if (e.detail > 1 || KumoZoom.of(frame.querySelector('.kr-vue')).scale > 1 || (full && big === key)) return;
      single = setTimeout(() => {
        big = big === key ? null : key;
        sync();
      }, 230);
      return;
    }
    if (act === 'plein') return void (full ? leave() : enter(key));
    if (act === 'change') return typeof KumoBureau !== 'undefined' ? KumoBureau.toggleShare(true, true) : Voice.share(true);
    if (act === 'fermer') {
      if (user === who) return void (key.endsWith('c') ? Voice.camera() : Voice.share());
      hidden.add(key);
    } else big = big === key ? null : key;
    sync();
  });
  document.addEventListener('input', (e) => {
    const frame = e.target.matches('.kr-son input') && e.target.closest('figure');
    if (!frame) return;
    Voice.setSoundLevel(Number(frame.dataset.user), Number(e.target.value));
    sync();
  });
  // Page fermée : plus personne n'envoie d'image pour rien.
  document.addEventListener(
    'close',
    (e) => {
      if (e.target !== dialog) return;
      leave();
      Voice.look([]);
      Voice.showCameras(false);
    },
    true,
  );
  // Update only on real state changes so a roster heartbeat cannot interrupt a tap.
  function replace(node, html) {
    const key = html.replace(/(<time [^>]+>)[0-9:]+/g, '$1');
    if (node.krLast === key) return;
    const focused = node.contains(document.activeElement) ? document.activeElement : null;
    const buttons = [...node.querySelectorAll('button')];
    const index = buttons.indexOf(focused);
    node.innerHTML = html;
    node.krLast = key;
    if (index >= 0) node.querySelectorAll('button')[index]?.focus({ preventScroll: true });
  }
  function sync() {
    if (Voice.room && !interval) interval = setInterval(tick, 1000);
    if (!Voice.room && interval) tick();
    if (!data) return;
    const node = dialog.open && dialog.querySelector('[data-kr-panel]');
    if (node) {
      const room = details(node.dataset.krPanel);
      if (!room) dialog.close();
      else {
        dialog.querySelector('h2').textContent = room.name;
        replace(node, panel(room));
        stage(room);
      }
    }
    arrivals();
  }
  function refresh() {
    if (!data) return;
    for (const row of document.querySelectorAll('[data-kr-rows]')) {
      const room = details(row.dataset.krRows);
      replace(row, room ? mini(room) : '');
    }
    sync();
  }
  document.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('[data-kr-user], [data-act="member"], [data-act="dm"]');
    if (!row || !Voice.room || !data) return;
    const id = Number(row.dataset.krUser ?? row.dataset.id);
    const room = details(row.dataset.krId || Voice.room);
    if (id === who || room?.id !== Voice.room || !participants(room).some(p => p.user === id)) return;
    e.preventDefault();
    volume(room, id, !!row.closest('[data-kr-panel]'));
  });
  document.addEventListener('click', (e) => {
    if (!data) return;
    const b = e.target.closest('[data-kumo-room],button');
    if (!b) return;
    if (b.hasAttribute('data-kumo-room')) return open(b.dataset.kumoRoom || Voice.room);
    const panel = b.closest('[data-kr-panel]');
    if (b.hasAttribute('data-kr-user')) return volume(details(b.dataset.krId), Number(b.dataset.krUser), !!panel);
    if (!panel) return;
    if (b.dataset.act === 'leave') return dialog.close();
    const id = panel.dataset.krPanel;
    if (b.hasAttribute('data-kr-settings')) return Voice.openSettings();
    if (b.hasAttribute('data-kr-camera')) return Voice.camera();
    if (b.hasAttribute('data-kr-clean')) {
      KumoVoiceQuality.toggleNet();
      return sync();
    }
    if (b.hasAttribute('data-kr-call')) {
      dialog.close();
      return KumoCalls.call(id);
    }
    if (!b.hasAttribute('data-kr-watch')) return;
    const user = Number(b.dataset.krWatch);
    if (user === who) return dialog.querySelector('[data-ka-screen]')?.click();
    if (id === Voice.room) return watch(user);
    // Joining shares microphone audio. Require the explicit Join action first.
    const join = panel.querySelector('[data-act="connect"], [data-kr-call]');
    if (join) {
      join.focus();
      panel.querySelector('.kr-hint').textContent = tr('Rejoins le vocal pour regarder ce partage.');
    }
  });
  window.addEventListener('kumo-speaking', ({detail}) => {
    for (const el of document.querySelectorAll('[data-kr-user]')) {
      if (el.dataset.krId === Voice.room && Number(el.dataset.krUser) === detail.user)
        el.dataset.krSpeaking = String(detail.speaking);
    }
  });
  window.addEventListener('kumo-roster', refresh);
  window.addEventListener('kumo-voice', sync);
  return { participants, open, watch, rows, timer, sync, details };
})();
