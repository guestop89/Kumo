'use strict';
// Messages vocaux et lecteur audio. L'enregistrement part comme un fichier joint ordinaire :
// il est donc chiffré dans les conversations privées et le serveur n'a rien à apprendre.
const KumoVocal = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, v) => t(s).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);
  const MAX = 300,
    BARS = 48;
  // Durée et forme du son voyagent dans le nom : elles s'affichent sans télécharger le fichier.
  const pattern = /^Message vocal (\d{1,2})m(\d{2}) \[([0-9a-z]{48})\]\.(?:webm|ogg|m4a)$/;
  const read = (name) => {
    const m = pattern.exec(name || '');
    return m && { length: Math.max(1, Number(m[1]) * 60 + Number(m[2])), wave: [...m[3]].map((c) => parseInt(c, 36) / 35) };
  };
  const title = (seconds, wave, ext) =>
    `Message vocal ${Math.floor(seconds / 60)}m${String(Math.floor(seconds % 60)).padStart(2, '0')} [${wave.map((v) => Math.round(Math.min(1, v) * 35).toString(36)).join('')}].${ext}`;
  // Ramène n'importe quel nombre de relevés à 48 barres, la plus forte à hauteur pleine.
  function shape(levels) {
    const top = Math.max(0.02, ...levels);
    return Array.from({ length: BARS }, (_, i) => {
      const part = levels.slice(Math.floor((i * levels.length) / BARS), Math.max(Math.floor((i * levels.length) / BARS) + 1, Math.floor(((i + 1) * levels.length) / BARS)));
      return Math.max(0, ...part) / top;
    });
  }
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const model = { read, title, shape, time };
  if (typeof document === 'undefined') return model;

  // ---- Enregistrement
  const format = [
    ['audio/webm;codecs=opus', 'webm'],
    ['audio/ogg;codecs=opus', 'ogg'],
    ['audio/mp4', 'm4a'],
  ].find(([type]) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(type));
  const supported = !!format && !!navigator.mediaDevices?.getUserMedia && KumoMedias.ready;
  const composer = $('#composer');
  const mic = document.createElement('button');
  mic.type = 'button';
  mic.className = 'icon vo-mic';
  mic.innerHTML = icon('Mic', 21);
  mic.hidden = !supported;
  const name = () => {
    mic.title = t('Enregistrer un message vocal');
    mic.setAttribute('aria-label', mic.title);
  };
  name();
  $('#composer .send').before(mic);
  let take = null;
  async function record() {
    if (take || !data || home() || editId) return;
    if (!KumoSpaces.allowed('attach')) return notify(t('Tu ne peux pas joindre de fichier ici.'));
    if (!sid && !cryptoDM.status(cid).ready) return privateSettings(cid);
    const mine = (take = { room: cid, chunks: [], levels: [] });
    composer.classList.add('vo-on');
    draw();
    try {
      mine.stream = await KumoVoiceQuality.open(Voice.config);
      if (take !== mine) return release(mine);
      mine.context = KumoVoiceAudio.newContext();
      // Même traitement que dans les appels : bruit de fond baissé, voix claire et régulière.
      const parts = KumoVoiceQuality.processed() ? await KumoVoiceAudio.chain(mine.context, mine.stream).catch(() => null) : null;
      if (take !== mine) return release(mine);
      const analyser = mine.context.createAnalyser();
      analyser.fftSize = 2048;
      const out = mine.context.createMediaStreamDestination(),
        source = parts ? parts.gate : mine.context.createMediaStreamSource(mine.stream);
      source.connect(analyser);
      source.connect(out);
      mine.recorder = new MediaRecorder(out.stream, { mimeType: format[0], audioBitsPerSecond: 96000 });
      mine.recorder.ondataavailable = (e) => e.data.size && mine.chunks.push(e.data);
      mine.recorder.start(1000);
      mine.start = performance.now();
      const samples = new Float32Array(analyser.fftSize);
      mine.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        mine.levels.push(Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length));
        paint(mine);
        if ((performance.now() - mine.start) / 1000 >= MAX) finish();
      }, 80);
      mine.stream.getAudioTracks()[0].onended = () => take === mine && finish();
      draw();
    } catch {
      if (take !== mine) return;
      cancel();
      notify(t('Micro indisponible. Autorise son accès puis réessaie.'));
    }
  }
  function release(it) {
    clearInterval(it.timer);
    it.stream?.getTracks().forEach((track) => track.stop());
    it.context?.close().catch(() => {});
  }
  function leave() {
    const it = take;
    take = null;
    composer.classList.remove('vo-on');
    panel.remove();
    return it;
  }
  function cancel() {
    const it = leave();
    if (!it) return;
    if (it.recorder?.state === 'recording') it.recorder.stop();
    release(it);
  }
  async function finish() {
    const it = take;
    if (!it?.recorder) return cancel();
    const seconds = (performance.now() - it.start) / 1000;
    if (seconds < 0.7) {
      cancel();
      return notify(t('Message trop court.'));
    }
    leave();
    await new Promise((ok) => {
      it.recorder.onstop = ok;
      it.recorder.stop();
    });
    release(it);
    if (Math.max(...it.levels) < 0.0015) return notify(t('Aucun son reçu. Vérifie le micro choisi.'));
    let blob = new Blob(it.chunks, { type: format[0].split(';')[0] });
    // Safari écrit un MP4 générique : la marque « M4A » dit au serveur que c'est du son seul.
    if (format[1] === 'm4a') {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      bytes.set([77, 52, 65, 32], 8);
      blob = new Blob([bytes], { type: 'audio/mp4' });
    }
    if (cid !== it.room) return notify(t('Discussion changée : message vocal annulé.'));
    KumoMedias.vocal(new File([blob], title(seconds, shape(it.levels), format[1]), { type: blob.type }));
  }
  const panel = document.createElement('div');
  panel.id = 'vo-panel';
  function draw() {
    const live = !!take?.recorder;
    panel.innerHTML = `<button type="button" class="icon" data-vo="cancel" title="${esc(t('Annuler'))}" aria-label="${esc(t('Annuler'))}">${icon('Trash2', 20)}</button>
      <span class="vo-live ${live ? 'on' : ''}"><i></i><time>0:00</time></span><canvas width="600" height="60" aria-hidden="true"></canvas>
      <button type="button" class="send" data-vo="send" ${live ? '' : 'disabled'} title="${esc(t('Envoyer'))}" aria-label="${esc(t('Envoyer'))}">${icon('SendHorizontal', 21)}</button>`;
    composer.querySelector('.composer-row').after(panel);
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', t('Message vocal en cours'));
    panel.querySelector(live ? '.send' : 'button').focus();
  }
  function paint(it) {
    const s = Math.floor((performance.now() - it.start) / 1000),
      clockNode = panel.querySelector('time');
    if (clockNode.textContent !== time(s)) clockNode.textContent = time(s);
    clockNode.classList.toggle('vo-end', s >= MAX - 15);
    const canvas = panel.querySelector('canvas'),
      g = canvas.getContext('2d'),
      step = 7,
      count = Math.floor(canvas.width / step);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = getComputedStyle(panel).getPropertyValue('--accent').trim() || '#8fb8ff';
    it.levels.slice(-count).forEach((v, i, all) => {
      const h = Math.max(4, Math.min(1, v * 5) * canvas.height);
      g.fillRect(canvas.width - (all.length - i) * step, (canvas.height - h) / 2, 4, h);
    });
  }
  mic.onclick = record;
  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-vo]')?.dataset.vo;
    if (act === 'cancel') cancel();
    if (act === 'send') finish();
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !take) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cancel();
      draft.focus();
    },
    true,
  );
  window.addEventListener('pagehide', cancel);

  // ---- Lecteur : un seul son à la fois, qui continue quand la discussion se redessine
  const audio = new Audio();
  audio.preload = 'auto';
  let now = null,
    rate = 1;
  try {
    rate = [1, 1.5, 2].includes(Number(localStorage.getItem('kumo.vitesse'))) ? Number(localStorage.getItem('kumo.vitesse')) : 1;
  } catch {}
  const speed = () => String(rate).replace('.', KumoI18n.code === 'en' ? '.' : ',') + '×';
  const known = new Map();
  function card(f, i) {
    const v = read(f.name),
      playing = now?.id === f.id;
    const total = v?.length || known.get(f.id) || 0;
    const wave = v
      ? `<span class="vo-wave" data-vo-seek role="slider" tabindex="0" aria-label="${esc(t('Position dans le son'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${v.wave.map((h) => `<i style="--h:${Math.round(12 + h * 88)}%"></i>`).join('')}</span>`
      : `<span class="vo-line" data-vo-seek role="slider" tabindex="0" aria-label="${esc(t('Position dans le son'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></span>`;
    return `<div class="vo-card ${v ? 'vo-voice' : ''}" data-vo-id="${f.id}" data-index="${i}">
      <button type="button" class="vo-play" data-vo="play" aria-label="${esc(t(playing ? 'Pause' : 'Écouter'))}">${sign(false)}</button>
      ${wave}<time>${total ? time(total) : '–:––'}</time>
      <button type="button" class="vo-rate" data-vo="rate" title="${esc(t('Vitesse de lecture'))}" aria-label="${esc(t('Vitesse de lecture'))}">${speed()}</button></div>`;
  }
  const sign = (on) =>
    on
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.500v14H7zM13.500 5H17v14h-3.5z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.2v13.600a.8.8 0 0 0 1.200.7l10.600-6.8a.8.8 0 0 0 0-1.4L9.200 4.5A.8.8 0 0 0 8 5.2Z"/></svg>';
  const cards = (id) => document.querySelectorAll(`[data-vo-id="${CSS.escape(id)}"]`);
  const total = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : now?.length || 0);
  function sync() {
    if (!now) return;
    const all = total(),
      at = all ? Math.min(1, audio.currentTime / all) : 0,
      on = !audio.paused;
    for (const el of cards(now.id)) {
      el.style.setProperty('--at', at);
      if (el.classList.contains('on') !== on) {
        el.classList.toggle('on', on);
        const b = el.querySelector('.vo-play');
        b.innerHTML = sign(on);
        b.setAttribute('aria-label', t(on ? 'Pause' : 'Écouter'));
      }
      el.querySelector('time').textContent = time(audio.currentTime > 0.05 ? audio.currentTime : all);
      el.querySelector('[data-vo-seek]').setAttribute('aria-valuenow', Math.round(at * 100));
      el.querySelectorAll('.vo-wave i').forEach((bar, i) => bar.classList.toggle('on', (i + 0.5) / BARS <= at));
    }
  }
  // Voix plus régulières à l'écoute. Réservé aux sons déjà téléchargés : un son distant resterait muet.
  let circuit;
  function level() {
    if (circuit) return circuit.ctx.resume().catch(() => {});
    try {
      const ctx = new AudioContext(),
        source = ctx.createMediaElementSource(audio),
        press = ctx.createDynamicsCompressor(),
        gain = ctx.createGain();
      Object.entries({ threshold: -26, knee: 12, ratio: 3, attack: 0.006, release: 0.2 }).forEach(([k, v]) => (press[k].value = v));
      gain.gain.value = 1.25;
      source.connect(press).connect(gain).connect(ctx.destination);
      KumoVoiceQuality.sink(ctx);
      circuit = { ctx };
    } catch {
      /* Lecture directe. */
    }
  }
  async function play(el, from) {
    const id = el.dataset.voId;
    if (now?.id === id) {
      if (from !== undefined) seek(from);
      if (audio.paused || from !== undefined) await audio.play().catch(() => {});
      else audio.pause();
      return;
    }
    const m = findMsg(el.closest('[data-mid]')?.dataset.mid),
      f = m?.files?.[Number(el.dataset.index)];
    if (!f) return;
    halt();
    const mine = (now = { id, mid: m.id, channel: m.channel, index: Number(el.dataset.index), length: read(f.name)?.length || 0, voice: !!read(f.name) });
    el.classList.add('vo-wait');
    try {
      const url = await KumoMedias.source(f);
      // Tout charger d'abord : la recherche dans le son est immédiate et marche avec tous les formats.
      const res = await fetch(url);
      if (!res.ok) throw Error();
      const blob = await res.blob();
      if (now !== mine) return;
      mine.url = URL.createObjectURL(blob);
      audio.src = mine.url;
      level();
      audio.playbackRate = mine.voice ? rate : 1;
      audio.preservesPitch = true;
      await measure();
      if (now !== mine) return;
      known.set(id, total());
      if (from !== undefined) seek(from);
      await audio.play();
    } catch (error) {
      if (now !== mine || error?.name === 'AbortError') return;
      halt();
      notify(t('Ce son est indisponible.'));
    } finally {
      cards(id).forEach((c) => c.classList.remove('vo-wait'));
    }
  }
  // Un enregistrement de navigateur n'annonce pas sa durée : aller au bout la révèle.
  function measure() {
    return new Promise((ok) => {
      const done = () => {
        clearTimeout(limit);
        audio.removeEventListener('durationchange', check);
        audio.currentTime = 0;
        ok();
      };
      const check = () => Number.isFinite(audio.duration) && done();
      const limit = setTimeout(done, 1500);
      audio.addEventListener('durationchange', check);
      audio.addEventListener('loadedmetadata', () => (Number.isFinite(audio.duration) ? done() : (audio.currentTime = 1e7)), { once: true });
    });
  }
  function seek(at) {
    const all = total();
    if (all) audio.currentTime = Math.max(0, Math.min(all - 0.05, at * all));
    sync();
  }
  function halt() {
    if (!now) return;
    const old = now;
    audio.pause();
    now = null;
    for (const el of cards(old.id)) {
      el.classList.remove('on', 'vo-wait');
      el.style.setProperty('--at', 0);
      el.querySelector('.vo-play').innerHTML = sign(false);
      el.querySelectorAll('.vo-wave i').forEach((b) => b.classList.remove('on'));
      const all = old.length || known.get(old.id);
      if (all) el.querySelector('time').textContent = time(all);
    }
    audio.removeAttribute('src');
    audio.load();
    if (old.url) URL.revokeObjectURL(old.url);
  }
  for (const type of ['play', 'pause', 'timeupdate', 'seeked']) audio.addEventListener(type, sync);
  // Les messages vocaux reçus à la suite s'enchaînent, comme une conversation.
  audio.addEventListener('ended', () => {
    const old = now;
    halt();
    if (!old?.voice || old.channel !== cid) return;
    const list = msgs(),
      next = list[list.findIndex((m) => m.id === old.mid) + 1];
    const i = next?.files?.findIndex((f) => read(f.name)) ?? -1;
    if (i < 0 || next.author === who) return;
    const el = document.querySelector(`#msg-${CSS.escape(next.id)} [data-vo-id="${next.files[i].id}"]`);
    if (el) play(el);
  });
  // Un message redessiné retrouve tout de suite l'état de lecture.
  new MutationObserver(() => now && sync()).observe($('#messages'), { childList: true });
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element && e.target.closest('.vo-card');
    if (!el) return;
    const act = e.target.closest('[data-vo]')?.dataset.vo;
    if (act === 'play') play(el);
    if (act === 'rate') {
      rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
      try {
        localStorage.setItem('kumo.vitesse', rate);
      } catch {}
      if (now?.voice) audio.playbackRate = rate;
      document.querySelectorAll('.vo-rate').forEach((b) => (b.textContent = speed()));
    }
    const bar = e.target.closest('[data-vo-seek]');
    if (bar) {
      const r = bar.getBoundingClientRect();
      play(el, (e.clientX - r.left) / r.width);
    }
  });
  document.addEventListener('keydown', (e) => {
    const bar = e.target instanceof Element && e.target.closest('[data-vo-seek]');
    if (!bar || !['ArrowLeft', 'ArrowRight'].includes(e.key) || now?.id !== bar.parentNode.dataset.voId) return;
    e.preventDefault();
    e.stopPropagation();
    seek((audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5)) / (total() || 1));
  });
  // Nom lisible dans les aperçus, les réponses et les notifications.
  const label = (name) => {
    const v = read(name);
    return v ? fill('Message vocal · {n}', { n: time(v.length) }) : name;
  };
  // Pendant un appel ou un enregistrement, la lecture s'arrête.
  window.addEventListener('kumo-voice', () => Voice.room && halt());
  return { ...model, card, label, halt, record, cancel, get busy() { return !!take; } };
})();
if (typeof module !== 'undefined') module.exports = KumoVocal;
