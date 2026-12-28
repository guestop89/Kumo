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
    gain.gain.value = Math.min(1.6, (volume() * Voice.config.volume * relative * (playing.own ?? 100)) / 100000000);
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
    playing = { source, gain, user, room, own: prefs()[clip.id]?.v, id: clip.id };
    glow(clip.id, buffer.duration);
    source.onended = () => {
      if (playing?.source === source) {
        playing = null;
        glow();
      }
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
  // Coupe, vitesse, sens, fondus et niveau : tout est calculé ici, le service ne reçoit que le résultat.
  async function extract(audio, start, duration, fx = {}) {
    const speed = fx.speed || 1;
    const part = Math.min(duration, audio.duration - start, seconds * speed);
    const length = Math.min(seconds * rate, Math.floor((part / speed) * rate));
    if (length < rate / 10) throw Error('Sélectionne au moins 0,1 seconde de son.');
    const offline = new OfflineAudioContext(1, length, rate);
    const source = offline.createBufferSource();
    let from = start;
    if (fx.reverse) {
      const first = Math.floor(start * audio.sampleRate),
        count = Math.max(1, Math.floor(part * audio.sampleRate));
      const back = offline.createBuffer(audio.numberOfChannels, count, audio.sampleRate);
      for (let c = 0; c < audio.numberOfChannels; c++) back.copyToChannel(audio.getChannelData(c).slice(first, first + count).reverse(), c);
      source.buffer = back;
      from = 0;
    } else source.buffer = audio;
    source.playbackRate.value = speed;
    source.connect(offline.destination);
    source.start(0, from);
    const mono = (await offline.startRendering()).getChannelData(0);
    let peak = 0;
    for (const v of mono) peak = Math.max(peak, Math.abs(v));
    const level = (fx.level ? Math.min(12, 0.92 / (peak || 1)) : 1) * (fx.gain || 1);
    // Courts fondus aux extrémités pour éviter les claquements de coupe.
    const fadeIn = Math.max(120, (fx.fadeIn || 0) * rate),
      fadeOut = Math.max(120, (fx.fadeOut || 0) * rate);
    let bytes = '';
    for (let i = 0; i < mono.length; i++) {
      const fade = Math.min(1, i / fadeIn, (mono.length - 1 - i) / fadeOut);
      const n = Math.round(Math.max(-1, Math.min(1, mono[i] * level)) * 32767 * fade);
      bytes += String.fromCharCode(n & 255, (n >> 8) & 255);
    }
    const pcm = btoa(bytes);
    samples(pcm);
    return pcm;
  }

  // ---- Préférences de cet appareil : favori, volume, emoji et couleur de chaque son, son d'arrivée
  const store = () => 'kumo.sons.' + who;
  let kept, keptFor;
  function prefs() {
    if (keptFor === who && kept) return kept;
    keptFor = who;
    try {
      kept = JSON.parse(localStorage.getItem(store())) || {};
    } catch {
      kept = {};
    }
    return kept;
  }
  function setPref(id, change) {
    const all = prefs();
    all[id] = { ...all[id], ...change };
    for (const k of Object.keys(all[id])) if (all[id][k] == null || all[id][k] === '' || all[id][k] === false) delete all[id][k];
    if (!Object.keys(all[id]).length) delete all[id];
    try {
      localStorage.setItem(store(), JSON.stringify(all));
    } catch {
      /* Valable pour cette page. */
    }
  }
  const tones = ['#7ea6ff', '#b48cff', '#ff8fb3', '#ff9d6b', '#f5c451', '#62d69a', '#4fcbd8', '#9aa8c4'];
  const guess = ['🎵', '🔔', '🥁', '🎺', '💥', '✨', '🎸', '📣', '🎹', '🫧'];
  const hash = (text) => [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
  // Choix personnel, sinon celui du propriétaire du serveur, sinon un habillage stable tiré du nom.
  function look(clip) {
    const mine = prefs()[clip.id] || {};
    const shared = (clip.server && KumoDecor.of(data.servers.find((s) => s.id === clip.server)).sounds[clip.id]) || {};
    const n = hash(clip.name);
    return { emoji: mine.e || shared.e || guess[n % guess.length], color: mine.c || shared.c || tones[n % tones.length] };
  }
  function glow(id, duration) {
    for (const el of document.querySelectorAll('.ks-pad.on')) el.classList.remove('on');
    if (!id) return;
    for (const el of document.querySelectorAll(`.ks-pad[data-sound="${CSS.escape(String(id))}"]`)) {
      el.style.setProperty('--time', duration + 's');
      void el.offsetWidth;
      el.classList.add('on');
    }
  }
  const length = (clip) => TR('{n} s', { n: clip.duration.toLocaleString(KumoI18n.code, { maximumFractionDigits: 1 }) });
  const pcmOf = async (space, clip) =>
    clip.pcm || (await KumoStore.account('signal', { type: 'soundboard', server: space, id: clip.id })).pcm;

  // ---- Import
  function importer(s, shared, back) {
    modal(
      T('Ajouter un son'),
      `<form id="ks-upload" class="sp-body" autocomplete="off">
      <p class="hint">${esc(
        shared
          ? TR('Tous les membres de « {name} » auront accès à cet extrait.', { name: s.name })
          : T('Ce son personnel sera accessible dans tes vocaux. Seuls les participants l’entendront quand tu le diffuseras.'),
      )}</p>
      <div class="ks-source"><label class="ks-file">${icon('Upload', 20)}<strong>${esc(T('Fichier audio ou MP4'))}</strong><small>${esc(T('8 Mo et 1 minute maximum'))}</small>
      <input type="file" name="audioFile" accept="video/mp4,audio/mp4,.mp4,.m4a,.mp3,.wav,.ogg,audio/*"></label>
      <button type="button" class="ks-file" data-rec>${icon('Mic', 20)}<strong>${esc(T('Enregistrer au micro'))}</strong><small>${esc(T('10 secondes maximum'))}</small></button></div>
      <div id="ks-selection" hidden>
        <div class="ks-wave"><canvas width="900" height="150" aria-hidden="true"></canvas></div>
        <div class="ks-pair"><label class="field">${esc(T('Début'))} <output></output><input name="start" type="range" min="0" step="0.05" value="0"></label>
        <label class="field">${esc(T('Durée'))} <output></output><input name="duration" type="range" min="0.1" max="5" step="0.05" value="5"></label></div>
        <details class="ks-fx"><summary>${esc(T('Effets'))}</summary>
        <div class="ks-pair"><label class="field">${esc(T('Vitesse'))} <output></output><input name="speed" type="range" min="0.5" max="2" step="0.05" value="1"></label>
        <label class="field">${esc(T('Puissance'))} <output></output><input name="gain" type="range" min="0.3" max="2.5" step="0.05" value="1"></label>
        <label class="field">${esc(T('Fondu au début'))} <output></output><input name="fadeIn" type="range" min="0" max="2" step="0.05" value="0"></label>
        <label class="field">${esc(T('Fondu à la fin'))} <output></output><input name="fadeOut" type="range" min="0" max="2" step="0.05" value="0"></label></div>
        <label class="ks-check"><input type="checkbox" name="level" checked>${esc(T('Égaliser le volume avec les autres sons'))}</label>
        <label class="ks-check"><input type="checkbox" name="reverse">${esc(T('Lire à l’envers'))}</label></details>
        ${field(T('Nom du son'), 'name', T('Ex. Applaudissements'), '', 24)}
        <button type="button" class="secondary wide" data-preview>${icon('Headphones', 17)}${esc(T('Écouter sur cet appareil'))}</button>
      </div>
      <p id="form-error" role="alert"></p>
      <div class="form-actions"><button class="secondary" type="button" data-back>${esc(T('Retour'))}</button>
      <button class="primary" type="submit" disabled>${esc(T('Ajouter'))}</button></div>
    </form>`,
      'sp-window ks-modal',
    );
    const form = $('#ks-upload'),
      submit = form.querySelector('[type=submit]');
    const { audioFile, start, duration, speed, gain, fadeIn, fadeOut } = form.elements;
    const selection = $('#ks-selection'),
      preview = form.querySelector('[data-preview]'),
      record = form.querySelector('[data-rec]'),
      error = form.querySelector('#form-error');
    let audio,
      recorder,
      shape = [];
    const leave = () => {
      stop();
      recorder?.stop();
      back();
    };
    form.querySelector('[data-back]').onclick = leave;
    const show = (input, text) => (input.previousElementSibling.textContent = text);
    const count = (v) => TR('{n} s', { n: (+v).toLocaleString(KumoI18n.code) });
    function draw() {
      const c = form.querySelector('canvas'),
        x = c.getContext('2d'),
        tone = getComputedStyle(form);
      const a = (+start.value / audio.duration) * c.width,
        b = Math.min(c.width, ((+start.value + +duration.value) / audio.duration) * c.width);
      x.clearRect(0, 0, c.width, c.height);
      const step = c.width / shape.length;
      shape.forEach((v, i) => {
        const at = i * step,
          h = Math.max(4, v * (c.height - 14));
        x.fillStyle = tone.getPropertyValue(at >= a - step && at <= b ? '--accent' : '--outline').trim() || '#7ea6ff';
        x.fillRect(at + 1, (c.height - h) / 2, step - 3, h);
      });
    }
    const sync = () => {
      duration.max = Math.max(0.1, Math.min(seconds * +speed.value, audio.duration - +start.value));
      show(start, count(start.value));
      show(duration, count(duration.value));
      show(speed, '× ' + (+speed.value).toLocaleString(KumoI18n.code));
      show(gain, Math.round(gain.value * 100) + ' %');
      show(fadeIn, count(fadeIn.value));
      show(fadeOut, count(fadeOut.value));
      draw();
    };
    selection.addEventListener('input', () => audio && sync());
    // Toucher l'onde place le début de l'extrait.
    form.querySelector('.ks-wave').onpointerdown = (e) => {
      const seek = (ev) => {
        const r = form.querySelector('canvas').getBoundingClientRect();
        start.value = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * audio.duration;
        sync();
      };
      seek(e);
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.onpointermove = (ev) => ev.buttons && seek(ev);
    };
    async function load(file, name) {
      audio = null;
      selection.hidden = submit.disabled = true;
      if (!file) return;
      audioFile.disabled = record.disabled = true;
      error.textContent = T('Lecture de la piste audio…');
      try {
        if (!(await unlock())) throw Error('Autorise la lecture audio pour continuer.');
        audio = await decode(file);
        const list = audio.getChannelData(0),
          size = Math.floor(list.length / 90) || 1;
        shape = Array.from({ length: 90 }, (_, i) => {
          let top = 0;
          for (let k = i * size; k < (i + 1) * size; k += 8) top = Math.max(top, Math.abs(list[k] || 0));
          return top;
        });
        const top = Math.max(...shape, 0.01);
        shape = shape.map((v) => v / top);
        form.elements.namedItem('name').value = name.slice(0, 24);
        start.max = Math.max(0, audio.duration - 0.1);
        start.value = 0;
        duration.max = seconds;
        duration.value = seconds;
        error.textContent = '';
        selection.hidden = submit.disabled = false;
        sync();
      } catch (e) {
        error.textContent = KumoI18n.message(e.message);
      } finally {
        audioFile.disabled = record.disabled = false;
      }
    }
    audioFile.onchange = () => load(audioFile.files[0], audioFile.files[0]?.name.replace(/\.[^.]+$/, '') || '');
    record.onclick = async () => {
      if (recorder) return recorder.stop();
      try {
        const live = await navigator.mediaDevices.getUserMedia({ audio: true });
        const parts = [];
        recorder = new MediaRecorder(live);
        const limit = setTimeout(() => recorder?.stop(), 10000);
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onstop = async () => {
          clearTimeout(limit);
          live.getTracks().forEach((x) => x.stop());
          recorder = null;
          if (!form.isConnected) return;
          record.classList.remove('live');
          record.querySelector('strong').textContent = T('Enregistrer au micro');
          // La durée manque dans les enregistrements WebM : passer par une onde brute.
          const raw = await context.decodeAudioData(await new Blob(parts).arrayBuffer()).catch(() => null);
          if (!raw) return void (error.textContent = T('Enregistrement illisible. Réessaie.'));
          load(wav(raw), T('Mon son'));
        };
        await unlock();
        recorder.start();
        record.classList.add('live');
        record.querySelector('strong').textContent = T('Arrêter l’enregistrement');
      } catch {
        recorder = null;
        error.textContent = T('Micro indisponible. Autorise son accès pour enregistrer.');
      }
    };
    async function use(save) {
      if (!audio || submit.disabled) return;
      preview.disabled = submit.disabled = audioFile.disabled = true;
      error.textContent = '';
      try {
        if (!save) await unlock();
        const pcm = await extract(audio, +start.value, +duration.value, {
          speed: +speed.value,
          gain: +gain.value,
          fadeIn: +fadeIn.value,
          fadeOut: +fadeOut.value,
          level: form.elements.level.checked,
          reverse: form.elements.reverse.checked,
        });
        if (!form.isConnected || !dialog.open) return;
        if (!save) return play({ pcm });
        const op = { type: 'sound-add', pcm, name: form.elements.namedItem('name').value };
        if (shared) op.server = s.id;
        if ((await commit(op)) && form.isConnected && dialog.open) {
          stop();
          back();
        }
      } catch (e) {
        error.textContent = KumoI18n.message(e.message);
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
  function wav(buffer) {
    const list = buffer.getChannelData(0),
      view = new DataView(new ArrayBuffer(44 + list.length * 2));
    const text = (at, x) => [...x].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF');
    view.setUint32(4, 36 + list.length * 2, true);
    text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, list.length * 2, true);
    list.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
    return new File([view], 'son.wav', { type: 'audio/wav' });
  }

  // ---- Réglages d'un son
  function editor(s, clip, back) {
    const editable = !clip.server || KumoSpacesModel.can(s, who, 'admin'),
      shared = clip.server && s.owner === who;
    const mine = prefs()[clip.id] || {},
      now = look(clip);
    let emoji = now.emoji,
      color = now.color;
    modal(
      clip.name,
      `<form id="ks-edit" class="sp-body" autocomplete="off">
      <div class="ks-preview"><button type="button" class="ks-pad" data-sound="${clip.id}" data-hear></button></div>
      ${editable ? field(T('Nom du son'), 'name', '', clip.name, 24) : ''}
      <div class="ks-pair"><label class="field">${esc(T('Émoji'))}<input type="text" name="emoji" maxlength="16" value="${esc(emoji)}"></label>
      <label class="field">${esc(T('Volume de ce son pour moi'))} <output>${mine.v ?? 100} %</output><input type="range" name="v" min="10" max="200" step="5" value="${mine.v ?? 100}"></label></div>
      <div class="ks-emojis">${[...guess, '👏', '😂', '😱', '🐱', '🚨', '🎉', '👻', '🔥'].map((e) => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>
      <div class="ks-tones" role="group" aria-label="${esc(T('Couleur'))}">${tones.map((c) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="${c}" aria-pressed="${c === color}"></button>`).join('')}<input type="color" name="color" value="${color}" aria-label="${esc(T('Couleur'))}"></div>
      <label class="ks-check"><input type="checkbox" name="f" ${mine.f ? 'checked' : ''}>${esc(T('Garder en favori'))}</label>
      <label class="ks-check"><input type="checkbox" name="in" ${mine.in ? 'checked' : ''}>${esc(T('Jouer quand j’arrive en vocal'))}</label>
      ${shared ? `<p class="hint">${esc(T('L’emoji et la couleur seront visibles par tout le serveur.'))}</p>` : ''}
      <p id="form-error" role="alert"></p>
      <div class="form-actions">${editable ? `<button type="button" class="danger" data-del>${icon('Trash2', 16)}${esc(T('Supprimer'))}</button>` : ''}
      <button type="button" class="secondary" data-back>${esc(T('Annuler'))}</button><button type="submit" class="primary">${esc(T('Enregistrer'))}</button></div></form>`,
      'sp-window ks-modal',
    );
    dialog.querySelector('h2').setAttribute('translate', 'no');
    const form = $('#ks-edit'),
      pad = form.querySelector('.ks-pad'),
      error = form.querySelector('#form-error');
    const paint = () => {
      emoji = KumoDecor.glyph(form.elements.emoji.value) || now.emoji;
      pad.style.setProperty('--c', color);
      pad.innerHTML = `<span class="ks-e">${esc(emoji)}</span><strong class="cut">${esc(form.elements.namedItem('name')?.value || clip.name)}</strong><small>${esc(length(clip))}</small>`;
      form.querySelector('output').textContent = form.elements.v.value + ' %';
      for (const b of form.querySelectorAll('[data-c]')) b.setAttribute('aria-pressed', String(b.dataset.c === color));
    };
    form.oninput = (e) => {
      if (e.target.name === 'color') color = e.target.value;
      paint();
    };
    form.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.e) form.elements.emoji.value = b.dataset.e;
      if (b.dataset.c) form.elements.color.value = color = b.dataset.c;
      if (b.dataset.e || b.dataset.c) return paint();
      if (b.hasAttribute('data-back')) return back();
      try {
        if (b.hasAttribute('data-hear')) {
          if (!(await unlock())) throw Error('Audio indisponible.');
          play({ ...clip, pcm: await pcmOf(s.id, clip) });
        }
        if (b.hasAttribute('data-del')) {
          if (!b.dataset.sure) {
            b.dataset.sure = '1';
            b.lastChild.textContent = T('Confirmer');
            return;
          }
          if (await commit({ type: 'sound-delete', server: s.id, id: clip.id })) {
            stop();
            setPref(clip.id, { e: '', c: '', v: null, f: false, in: false });
            back();
          }
        }
      } catch (err) {
        error.textContent = KumoI18n.message(err.message);
      }
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      try {
        let id = clip.id;
        const name = form.elements.namedItem('name')?.value.trim();
        if (editable && name && name !== clip.name) id = await rename(s, clip, name);
        const level = Number(form.elements.v.value);
        if (form.elements.in.checked) for (const k of Object.keys(prefs())) if (prefs()[k].in) setPref(k, { in: false });
        if (id !== clip.id) setPref(clip.id, { e: '', c: '', v: null, f: false, in: false });
        setPref(id, {
          e: shared ? '' : emoji,
          c: shared ? '' : color,
          v: level === 100 ? null : level,
          f: form.elements.f.checked,
          in: form.elements.in.checked,
        });
        if (shared) {
          const live = data.servers.find((x) => x.id === s.id),
            sounds = { ...KumoDecor.of(live).sounds };
          delete sounds[clip.id];
          for (const k of Object.keys(sounds)) if (!data.sounds.some((c) => c.id === k)) delete sounds[k];
          sounds[id] = { e: emoji, c: color };
          await KumoPage.send(KumoDecor.op(live, { sounds }));
        }
        back();
      } catch (err) {
        error.textContent = KumoI18n.message(err.message);
      } finally {
        submit.disabled = false;
      }
    };
    paint();
  }
  // Le service ne sait pas renommer : le même son est ajouté sous son nouveau nom, puis l'ancien retiré.
  async function rename(s, clip, name) {
    const scope = clip.server ? { server: clip.server } : {};
    const pcm = await pcmOf(s.id, clip);
    const same = (c) => (clip.server ? c.server === clip.server : !c.server && c.owner === who);
    const full = data.sounds.filter(same).length >= (clip.server ? maxServer : maxPersonal);
    const remove = { type: 'sound-delete', server: s.id, id: clip.id };
    if (full) await KumoPage.send(remove);
    try {
      await KumoPage.send({ type: 'sound-add', pcm, name, ...scope });
    } catch (error) {
      // Rien ne doit se perdre : remettre le son sous son ancien nom.
      if (full) await KumoPage.send({ type: 'sound-add', pcm, name: clip.name, ...scope });
      throw error;
    }
    if (!full) await KumoPage.send(remove);
    return data.sounds.find((c) => same(c) && c.name.toLowerCase() === name.normalize('NFKC').toLowerCase())?.id || clip.id;
  }

  // ---- Tableau de sons, dans sa fenêtre ou dans les paramètres du serveur
  let filter = 'all',
    alone = false;
  function mount(root, space, back) {
    const s = data.servers.find((x) => x.id === space);
    if (!root || !s) return;
    const inRoom = current()?.id === space;
    let query = '';
    const mayAdd = KumoSpacesModel.can(s, who, 'admin');
    const list = () => data.sounds.filter((c) => (c.server ? c.server === space : c.owner === who));
    root.classList.add('ks-board');
    root.innerHTML = `<div class="ks-top"><label class="ks-find">${icon('Search', 16)}<input type="search" autocomplete="off" placeholder="${esc(T('Chercher un son'))}" aria-label="${esc(T('Chercher un son'))}"></label>
      <label class="ks-vol" title="${esc(T('Volume des sons pour moi'))}">${icon('Volume2', 17)}<input type="range" min="0" max="100" value="${volume()}" aria-label="${esc(T('Volume des sons pour moi'))}"><output>${volume()} %</output></label></div>
      <div class="ks-tabs" role="group">${[['all', 'Tous'], ['fav', 'Favoris'], ['mine', 'Mes sons'], ['space', 'Serveur']].map(([id, name]) => `<button type="button" data-tab="${id}">${esc(T(name))}</button>`).join('')}
      <label class="ks-alone"><input type="checkbox" role="switch" ${alone || !inRoom ? 'checked' : ''} ${inRoom ? '' : 'disabled'}><span>${esc(T('Écouter seul'))}</span></label></div>
      <p class="hint" data-note></p><div class="ks-grid"></div><p id="form-error" role="alert"></p>
      <div class="ks-foot"><button type="button" class="secondary" data-add="mine">${icon('Plus', 16)}<span></span></button>
      ${mayAdd ? `<button type="button" class="secondary" data-add="space">${icon('Plus', 16)}<span></span></button>` : ''}
      <button type="button" class="secondary" data-stop>${icon('X', 16)}${esc(T('Arrêter pour moi'))}</button></div>`;
    const grid = root.querySelector('.ks-grid'),
      error = root.querySelector('#form-error');
    const quiet = () => alone || !inRoom;
    function draw() {
      const all = list(),
        mine = all.filter((c) => !c.server),
        shared = all.filter((c) => c.server);
      const q = query.trim().toLowerCase();
      const seen = { all, mine, space: shared, fav: all.filter((c) => prefs()[c.id]?.f) }[filter]
        .filter((c) => c.name.toLowerCase().includes(q))
        .sort((a, b) => !!prefs()[b.id]?.f - !!prefs()[a.id]?.f);
      grid.innerHTML =
        seen
          .map((clip, i) => {
            const v = look(clip),
              p = prefs()[clip.id] || {};
            return `<div class="ks-cell"><button type="button" class="ks-pad" data-sound="${clip.id}" style="--c:${v.color}" title="${esc(clip.name)}">
              <span class="ks-e">${esc(v.emoji)}</span><strong class="cut">${esc(clip.name)}</strong><small>${esc(length(clip))}${i < 9 ? ` · ${i + 1}` : ''}</small></button>
              ${p.f ? `<span class="ks-star">${icon('Star', 13)}</span>` : ''}
              <button type="button" class="icon ks-more" data-edit="${clip.id}" aria-label="${esc(TR('Régler {name}', { name: clip.name }))}" title="${esc(TR('Régler {name}', { name: clip.name }))}">${icon('MoreHorizontal', 17)}</button></div>`;
          })
          .join('') || `<div class="ks-none">${icon('Music', 28)}<p>${esc(T(all.length ? 'Aucun son ici.' : 'Aucun son pour le moment.'))}</p></div>`;
      for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === filter));
      root.querySelector('[data-note]').textContent = inRoom
        ? T(quiet() ? 'Toi seul entendras les sons.' : 'Un clic diffuse le son dans ton vocal. Touches 1 à 9 pour aller plus vite.')
        : TR('Rejoins un vocal de « {name} » pour diffuser. En attendant, tu peux écouter.', { name: s.name });
      const put = (key, name, n, max) => {
        const b = root.querySelector(`[data-add=${key}]`);
        if (!b) return;
        b.disabled = n >= max;
        b.querySelector('span').textContent = `${T(name)} · ${n}/${max}`;
      };
      put('mine', 'Son personnel', mine.length, maxPersonal);
      put('space', 'Son du serveur', shared.length, maxServer);
    }
    root.oninput = (e) => {
      if (e.target.type === 'search') {
        query = e.target.value;
        draw();
      }
      if (e.target.type === 'range') {
        temp.set(profileKey('board'), Number(e.target.value));
        root.querySelector('output').textContent = volume() + ' %';
        mix();
      }
      if (e.target.type === 'checkbox') {
        alone = e.target.checked;
        draw();
      }
    };
    async function hit(id) {
      const clip = data.sounds.find((c) => c.id === id);
      if (!clip) return draw();
      error.textContent = '';
      try {
        if (quiet()) {
          if (!(await unlock())) throw Error('Audio indisponible.');
          const pcm = await pcmOf(space, clip);
          if (root.isConnected) play({ ...clip, pcm });
        } else {
          await broadcast(s, clip);
          if (root.isConnected) KumoVoiceControls.effect('sound', who, T('Diffusion') + ' · ' + clip.name);
        }
      } catch (err) {
        error.textContent = KumoI18n.message(err.message);
      }
    }
    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tab) {
        filter = b.dataset.tab;
        return draw();
      }
      if (b.hasAttribute('data-stop')) return stop();
      if (b.dataset.add) return importer(s, b.dataset.add === 'space', back);
      if (b.dataset.edit) return editor(s, data.sounds.find((c) => c.id === b.dataset.edit), back);
      if (b.dataset.sound) hit(b.dataset.sound);
    };
    root.keys = (n) => {
      const pad = grid.querySelectorAll('.ks-pad')[n - 1];
      if (pad) hit(pad.dataset.sound);
    };
    draw();
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
    const root = [...document.querySelectorAll('dialog[open] .ks-board')].at(-1);
    if (!root || e.repeat) return;
    e.preventDefault();
    root.keys(Number(e.key));
  });
  function open(space = current()?.id) {
    const s = data.servers.find((x) => x.id === space);
    if (!s) return dialog.close();
    modal(T('Soundboard'), '<div class="sp-body" id="ks-board"></div>', 'sp-window ks-modal');
    mount($('#ks-board'), space, () => open(space));
  }
  // Depuis les paramètres, la fenêtre d'ajout se ferme et la page se redessine.
  const embed = (root, space, refresh) =>
    mount(root, space, () => {
      dialog.close();
      refresh();
    });

  // ---- Son d'arrivée : diffusé une fois, juste après être entré en vocal
  let entered = '';
  window.addEventListener('kumo-voice', () => {
    const at = Voice.room || '';
    if (at === entered) return;
    entered = at;
    if (!at) return;
    setTimeout(() => {
      if (Voice.room !== at) return;
      const s = current();
      if (!s || s.kind === 'group') return;
      const clip = data.sounds.find((c) => prefs()[c.id]?.in && (c.server ? c.server === s.id : c.owner === who));
      if (clip) broadcast(s, clip).catch(() => {});
    }, 1400);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-kv-board]') && Voice.room) open();
  });
  document.getElementById('modal').addEventListener('close', () => {
    if (playing && !playing.room) stop();
  });
  return { open, mount: embed, mix, stop, receive, unlock };
})();
