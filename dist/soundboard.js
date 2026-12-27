'use strict';
// Le fichier original reste sur l’appareil. Seul l’extrait mono choisi est envoyé.
const KumoSoundboard = (() => {
  const { rate, seconds, maxPersonal, maxServer, samples } = KumoSoundModel;
  const local = !KumoStore.shared && !KumoStore.desktop;
  const current = () => data.servers.find((s) => s.channels.some((c) => c.id === Voice.room));
  let context,
    playing,
    nextPlay = 0,
    pending = false;
  function volume() {
    return Math.max(0, Math.min(100, Number(temp.read(profileKey('board'), 55))));
  }
  async function unlock() {
    try {
      context ||= new AudioContext();
      if (context.state === 'suspended') await context.resume();
      return context.state === 'running';
    } catch {
      return false;
    }
  }
  function stop() {
    if (!playing) return;
    playing.source.stop();
    playing = null;
  }
  function mix() {
    if (!playing) return;
    const { user, gain, room } = playing;
    const restrictions = current()?.voiceLimits?.[user];
    if (
      room &&
      (Voice.room !== room ||
        Voice.deaf ||
        restrictions?.mute ||
        restrictions?.deaf ||
        (user !== who && !current()?.members.includes(user)) ||
        data.settings.blocked.includes(user))
    )
      return stop();
    const relative = room && user !== who ? Voice.level(user) : 100;
    gain.gain.value = Math.min(1, (volume() * Voice.config.volume * relative) / 1000000);
  }
  function play(clip, user, room) {
    if (!context || context.state !== 'running') throw Error('Active le son puis réessaie.');
    if (room && (room !== Voice.room || Voice.deaf || volume() === 0)) return;
    const values = samples(clip.pcm);
    stop();
    const source = context.createBufferSource(),
      gain = context.createGain();
    const buffer = context.createBuffer(1, values.length, rate);
    buffer.copyToChannel(values, 0);
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    playing = { source, gain, user, room };
    source.onended = () => {
      if (playing?.source === source) playing = null;
      source.disconnect();
      gain.disconnect();
    };
    source.start();
    mix();
  }
  function receive(msg) {
    const s = current(),
      restriction = s?.voiceLimits?.[msg.user];
    if (
      !s ||
      msg.room !== Voice.room ||
      Voice.deaf ||
      !Voice.level(msg.user) ||
      !volume() ||
      !Voice.config.volume ||
      data.settings.blocked.includes(msg.user) ||
      restriction?.mute ||
      restriction?.deaf ||
      (playing?.room && playing.room === msg.room)
    )
      return;
    try {
      play(msg.clip, msg.user, msg.room);
      KumoVoiceControls.effect(
        'sound',
        msg.user,
        (person(msg.user)?.name || T('Membre')) + ' · ' + msg.clip.name,
      );
    } catch {
      /* Un extrait invalide ne doit pas interrompre le vocal. */
    }
  }
  async function broadcast(s, clip) {
    const room = Voice.room;
    if (!room || current()?.id !== s.id) throw Error('Rejoins le vocal de ce serveur.');
    if (Voice.muted || Voice.deaf) throw Error('Diffusion impossible en sourdine ou avec le micro coupé.');
    if (pending || Date.now() < nextPlay) throw Error('Attends quelques secondes avant de rejouer.');
    pending = true;
    try {
      if (!(await unlock())) throw Error('Audio indisponible sur cet appareil.');
      if (Voice.room !== room || Voice.muted || Voice.deaf) return;
      const signal = { type: 'voice', room, kind: 'sound', id: clip.id };
      let played = clip;
      if (local) KumoStore.signal({ ...signal, clip, user: who });
      else played = await KumoStore.account('signal', signal);
      nextPlay = Date.now() + Math.max(3000, played.duration * 1000 + 300);
      if (room === Voice.room && !Voice.deaf) play(played, who, room);
    } finally {
      pending = false;
    }
  }

  async function decode(file) {
    if (!file || !file.size || file.size > 8 * 1024 * 1024) throw Error('Fichier vide ou supérieur à 8 Mo.');
    const probe = new Audio();
    const url = URL.createObjectURL(file);
    try {
      const length = await new Promise((resolve, reject) => {
        const fail = () =>
          reject(Error('Format illisible. Essaie un MP4, M4A, MP3 ou WAV contenant du son.'));
        const timer = setTimeout(fail, 10000);
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => {
          clearTimeout(timer);
          resolve(probe.duration);
        };
        probe.onerror = () => {
          clearTimeout(timer);
          fail();
        };
        probe.src = url;
      });
      if (!(length >= 0.1 && length <= 60)) throw Error('Choisis un fichier de 0,1 à 60 secondes.');
    } finally {
      probe.removeAttribute('src');
      probe.load();
      URL.revokeObjectURL(url);
    }
    const audio = await context.decodeAudioData(await file.arrayBuffer()).catch(() => null);
    if (!audio || audio.duration < 0.1 || audio.duration > 60.1)
      throw Error('Piste audio illisible ou trop longue. Essaie un autre encodage.');
    return audio;
  }
  async function extract(audio, start, duration) {
    const length = Math.min(seconds * rate, Math.floor(Math.min(duration, audio.duration - start) * rate));
    if (length < rate / 10) throw Error('Sélectionne au moins 0,1 seconde de son.');
    const offline = new OfflineAudioContext(1, length, rate);
    const source = offline.createBufferSource();
    source.buffer = audio;
    source.connect(offline.destination);
    source.start(0, start);
    const mono = (await offline.startRendering()).getChannelData(0);
    // Courts fondus aux extrémités pour éviter les claquements de coupe.
    let bytes = '';
    for (let i = 0; i < mono.length; i++) {
      const fade = Math.min(1, i / 120, (mono.length - 1 - i) / 120);
      const n = Math.round(Math.max(-1, Math.min(1, mono[i])) * 32767 * fade);
      bytes += String.fromCharCode(n & 255, (n >> 8) & 255);
    }
    const pcm = btoa(bytes);
    samples(pcm);
    return pcm;
  }
  function importer(s, shared) {
    modal(
      'Importer un son',
      `<form id="ks-upload" class="sp-body">
      <p class="hint">${
        shared
          ? esc(TR('Tous les membres de « {name} » auront accès à cet extrait.', { name: s.name }))
          : 'Ce son personnel sera accessible dans tes vocaux. Seuls les participants l’entendront quand tu le diffuseras.'
      }</p>
      <label class="ks-file">${T('Fichier audio ou MP4')}
      <input type="file" name="audioFile" required accept="video/mp4,audio/mp4,.mp4,.m4a,.mp3,.wav,.ogg,audio/*"></label>
      <small>${T('8 Mo et 1 minute maximum · Extrait de 5 secondes maximum')}</small>
      ${field('Nom du son', 'name', 'Ex. Applaudissements', '', 24)}
      <div id="ks-selection" hidden>
        <label class="field">Début <output></output><input name="start" type="range" min="0" step="0.05" value="0"></label>
        <label class="field">Durée <output></output><input name="duration" type="range" min="0.1" max="5" step="0.05" value="5"></label>
        <button type="button" class="secondary wide" data-preview>${icon('Headphones', 17)}${T('Écouter sur cet appareil')}</button>
      </div>
      <p id="form-error" role="alert"></p>
      <div class="form-actions"><button class="secondary" type="button" data-back>Retour</button>
      <button class="primary" type="submit" disabled>Importer</button></div>
    </form>`,
      'sp-window ks-modal',
    );
    const form = $('#ks-upload'),
      submit = form.querySelector('[type=submit]');
    const { audioFile, start, duration } = form.elements;
    const selection = $('#ks-selection');
    const preview = form.querySelector('[data-preview]');
    let audio;
    form.querySelector('[data-back]').onclick = () => {
      stop();
      open(s.id);
    };
    const sync = () => {
      duration.max = Math.max(0.1, Math.min(seconds, audio.duration - +start.value));
      for (const slider of [start, duration])
        slider.previousElementSibling.textContent = TR('{n} s', { n: (+slider.value).toLocaleString(KumoI18n.code) });
    };
    start.oninput = duration.oninput = sync;
    audioFile.onchange = async () => {
      const file = audioFile.files[0];
      audio = null;
      selection.hidden = submit.disabled = true;
      if (!file) return;
      audioFile.disabled = true;
      const error = form.querySelector('#form-error');
      error.textContent = 'Lecture de la piste audio…';
      try {
        if (!(await unlock())) throw Error('Autorise la lecture audio pour continuer.');
        audio = await decode(file);
        form.elements.namedItem('name').value = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
        start.max = Math.max(0, audio.duration - 0.1);
        start.value = 0;
        duration.max = seconds;
        duration.value = seconds;
        sync();
        error.textContent = '';
        selection.hidden = submit.disabled = false;
      } catch (e) {
        error.textContent = e.message;
      } finally {
        audioFile.disabled = false;
      }
    };
    async function use(save) {
      if (!audio || submit.disabled) return;
      preview.disabled = submit.disabled = audioFile.disabled = true;
      const error = form.querySelector('#form-error');
      error.textContent = '';
      try {
        if (!save) await unlock();
        const pcm = await extract(audio, +start.value, +duration.value);
        if (!form.isConnected || !dialog.open) return;
        if (!save) return play({ pcm });
        const op = { type: 'sound-add', pcm, name: form.elements.namedItem('name').value };
        if (shared) op.server = s.id;
        if ((await commit(op)) && form.isConnected && dialog.open) {
          stop();
          open(s.id);
        }
      } catch (e) {
        error.textContent = e.message;
      } finally {
        preview.disabled = submit.disabled = audioFile.disabled = false;
      }
    }
    preview.onclick = () => use(false);
    form.onsubmit = (e) => {
      e.preventDefault();
      use(true);
    };
  }
  function open(space = current()?.id) {
    const s = data.servers.find((s) => s.id === space);
    if (!s) return dialog.close();
    const inRoom = current()?.id === space;
    function section(shared) {
      const editable = !shared || KumoSpacesModel.can(s, who, 'admin');
      const list = data.sounds.filter((clip) => (shared ? clip.server === space : clip.owner === who));
      const max = shared ? maxServer : maxPersonal;
      const heading = T(shared ? 'Serveur' : 'Mes sons');
      return `<div class="kg-section"><strong>${heading} · ${list.length}/${max}</strong>
        ${editable && list.length < max ? `<button type="button" class="secondary" data-import="${shared}" aria-label="${T('Importer')} · ${heading}">${icon('Plus', 15)}${T('Importer')}</button>` : ''}
        </div>${
          list
            .map(
              (clip) => `<div class="ks-sound" data-sound="${clip.id}">
          <button type="button" data-send ${inRoom ? '' : 'disabled'} title="${T('Diffuser dans le vocal')}">
            ${icon('Volume2', 17)}<span class="cut">${esc(clip.name)}</span><small>${TR('{n} s', { n: clip.duration.toLocaleString(KumoI18n.code, { maximumFractionDigits: 1 }) })}</small></button>
          <button class="icon" data-hear title="${T('Écouter seul')}" aria-label="${esc(TR('Pré-écouter {name}', { name: clip.name }))}">${icon('Headphones', 17)}</button>
          ${editable ? `<button class="icon danger" data-delete title="${T('Supprimer')}" aria-label="${esc(TR('Supprimer {name}', { name: clip.name }))}">${icon('Trash2', 16)}</button>` : ''}
          </div>`,
            )
            .join('') || '<small>' + T('Aucun son pour le moment.') + '</small>'
        }`;
    }
    modal(
      'Soundboard',
      `<div class="sp-body" id="ks-board">
      <p class="hint">${
        inRoom
          ? esc(TR('Clique sur un son pour le diffuser dans le vocal de « {name} ». Le casque permet une écoute privée.', { name: s.name }))
          : esc(TR('Rejoins un vocal de « {name} » pour diffuser. Le casque permet une écoute privée.', { name: s.name }))
      }</p>
      <label class="field">Volume des sons pour moi <output>${volume()} %</output>
      <input type="range" min="0" max="100" step="1" value="${volume()}" aria-label="${T('Volume des sons')}"></label>
      ${section(false)}${section(true)}<p id="form-error" role="alert"></p>
      <div class="form-actions"><button class="secondary" data-stop>Arrêter pour moi</button>
      <button class="primary" data-act="close">Terminé</button></div></div>`,
      'sp-window ks-modal',
    );
    const board = $('#ks-board');
    board.querySelector('input').oninput = (e) => {
      temp.set(profileKey('board'), Number(e.target.value));
      board.querySelector('output').textContent = volume() + ' %';
      mix();
    };
    board.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-stop')) return stop();
      if (b.dataset.import) return importer(s, b.dataset.import === 'true');
      const id = b.closest('[data-sound]')?.dataset.sound;
      if (!id) return;
      const clip = data.sounds.find((c) => c.id === id);
      if (!clip) return open(space);
      board.querySelector('#form-error').textContent = '';
      b.disabled = true;
      try {
        if (b.hasAttribute('data-delete')) {
          if (!b.dataset.confirm) {
            b.textContent = T('Confirmer');
            b.className = 'danger ks-confirm';
            b.dataset.confirm = 'true';
            b.setAttribute('aria-label', TR('Confirmer la suppression de {name}', { name: clip.name }));
          } else if (
            (await commit({ type: 'sound-delete', server: space, id })) &&
            board.isConnected &&
            dialog.open
          ) {
            stop();
            open(space);
          }
        } else if (b.hasAttribute('data-hear')) {
          if (!(await unlock())) throw Error('Audio indisponible.');
          const preview = local
            ? clip
            : await KumoStore.account('signal', { type: 'soundboard', server: space, id });
          if (board.isConnected && dialog.open) play(preview);
        } else {
          await broadcast(s, clip);
          if (board.isConnected && dialog.open)
            KumoVoiceControls.effect('sound', who, T('Diffusion') + ' · ' + clip.name);
        }
      } catch (err) {
        board.querySelector('#form-error').textContent = err.message;
      } finally {
        b.disabled = false;
      }
    };
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-kv-board]') && Voice.room) open();
  });
  document.getElementById('modal').addEventListener('close', () => {
    if (playing && !playing.room) stop();
  });
  return { open, mix, stop, receive, unlock };
})();
