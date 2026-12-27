'use strict';
const KumoVoiceAudio = (() => {
  const rates = [0, 16000, 24000, 32000, 44100, 48000];
  const storageKey = (id) => 'kumo.voice.device.v1.' + id;
  function read(id) {
    let v;
    try {
      v = JSON.parse(localStorage.getItem(storageKey(id)));
    } catch {}
    return {
      rate: rates.includes(v?.rate) ? v.rate : 48000,
      threshold:
        Number.isInteger(v?.threshold) && v.threshold >= -70 && v.threshold <= -20 ? v.threshold : -48,
      gate: v?.gate === true,
      mic: typeof v?.mic === 'string' ? v.mic : '',
    };
  }
  function constraints(cfg, prefs) {
    return {
      audio: {
        echoCancellation: cfg.echo,
        noiseSuppression: cfg.noise,
        autoGainControl: cfg.gain,
        channelCount: { ideal: 1 },
        ...(prefs.mic ? { deviceId: { exact: prefs.mic } } : {}),
        ...(prefs.rate ? { sampleRate: { ideal: prefs.rate } } : {}),
      },
    };
  }
  // Aucun son de test ou relevé de niveau ne quitte cet appareil.
  function meter(ctx, track, listener) {
    const src = ctx.createMediaStreamSource(new MediaStream([track]));
    const node = ctx.createAnalyser();
    node.fftSize = 1024;
    src.connect(node);
    const samples = new Float32Array(node.fftSize);
    const timer = setInterval(() => {
      node.getFloatTimeDomainData(samples);
      let energy = 0;
      for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
      listener(
        track.enabled && !track.muted && ctx.state === 'running'
          ? 10 * Math.log10(Math.max(1e-10, energy / samples.length))
          : -100,
      );
    }, 60);
    return () => {
      clearInterval(timer);
      src.disconnect();
      node.disconnect();
    };
  }
  let current;
  async function begin(id, cfg) {
    const prefs = read(id);
    const state = (current = { id, prefs, monitors: new Map(), active: new Set(), db: -100 });
    const ctx = (state.ctx = typeof AudioContext === 'function' ? new AudioContext() : null);
    ctx?.resume().catch(() => {});
    const mic = await navigator.mediaDevices.getUserMedia(constraints(cfg, prefs));
    if (state !== current) {
      mic.getTracks().forEach((t) => t.stop());
      throw Error('cancelled');
    }
    state.mic = mic;
    state.track = mic.getAudioTracks()[0];
    if (ctx?.audioWorklet && ctx.state === 'running') {
      try {
        await ctx.audioWorklet.addModule('voice-gate.js');
        if (state !== current) throw Error('cancelled');
        const gate = new AudioWorkletNode(ctx, 'kumo-gate', {
          channelCount: 1,
          channelCountMode: 'explicit',
          outputChannelCount: [1],
          processorOptions: { threshold: prefs.gate ? prefs.threshold : 0 },
        });
        const source = ctx.createMediaStreamSource(mic);
        const dst = ctx.createMediaStreamDestination();
        source.connect(gate).connect(dst);
        Object.assign(state, { source, gate, dst });
      } catch {
        if (state !== current) throw Error('cancelled');
      }
    }
    // Ne jamais ignorer une porte de bruit choisie par l'utilisateur.
    if (prefs.gate && !state.gate) {
      stop();
      throw Error('gate');
    }
    if (ctx) observe('local', id, state.track);
    return state.dst?.stream || mic;
  }
  function speak(state, member) {
    const speaking = [...state.monitors.values()].some((m) => m.id === member && m.on);
    if (state.active.has(member) === speaking) return;
    if (speaking) state.active.add(member);
    else state.active.delete(member);
    window.dispatchEvent(new CustomEvent('kumo-speaking', { detail: { user: member, speaking } }));
  }
  function mute(key, muted) {
    const m = current?.monitors.get(key);
    if (!m) return;
    m.muted = muted;
    if (muted && m.on) {
      m.on = false;
      m.until = 0;
      speak(current, m.id);
    }
  }
  function forget(key) {
    const m = current?.monitors.get(key);
    if (!m) return;
    m.stop();
    current.monitors.delete(key);
    speak(current, m.id);
  }
  function observe(key, id, track) {
    forget(key);
    const state = current;
    if (!state?.ctx) return;
    const m = { id, until: 0, on: false, muted: false };
    m.stop = meter(state.ctx, track, (db) => {
      const now = performance.now();
      if (key === 'local') state.db = db;
      if (!m.muted && db >= (key === 'local' ? state.prefs.threshold : -48)) m.until = now + 250;
      const on = !m.muted && now < m.until;
      if (on !== m.on) {
        m.on = on;
        speak(state, id);
      }
    });
    state.monitors.set(key, m);
  }
  function enable(enabled) {
    if (current?.track) current.track.enabled = enabled;
    mute('local', !enabled);
  }
  function stop() {
    if (!current) return;
    for (const key of current.monitors.keys()) forget(key);
    current.source?.disconnect();
    current.gate?.disconnect();
    current.mic?.getTracks().forEach((t) => t.stop());
    current.dst?.stream.getTracks().forEach((t) => t.stop());
    current.ctx?.close().catch(() => {});
    current = null;
  }
  function openSettings() {
    // Fenêtre hors des sélecteurs de i18n.js : chaque libellé est traduit ici, à l'ouverture.
    const tr = (text) => esc(KumoI18n.t(text));
    const say = (text) => KumoI18n.t(text);
    const hz = (n) => n.toLocaleString(KumoI18n.code) + ' Hz';
    const id = who;
    const prefs = read(id);
    const d = document.createElement('dialog');
    d.id = 'kv-audio';
    d.setAttribute('aria-labelledby', 'kv-audio-heading');
    d.innerHTML = `
      <header><h2 id="kv-audio-heading">${tr('Réglages du micro')}</h2>
      <button class="icon" aria-label="${tr('Fermer')}" data-dismiss>${icon('X', 19)}</button></header>
      <p class="hint">${tr('Préférences de cet appareil')}</p>
      <label>${tr('Microphone')}<select name="mic"><option value="">${tr('Micro par défaut')}</option></select></label>
      <label>${tr('Fréquence demandée')}<select name="rate"></select></label>
      <small>${tr('Le système peut adapter cette fréquence. Les changements de micro et de fréquence prennent effet au prochain appel.')}</small>
      <label class="kv-check"><input type="checkbox" name="gate"> ${tr('Filtrer les sons faibles')}</label>
      <label>${tr('Seuil de détection')} <output></output>
        <input aria-label="${tr('Seuil en décibels')}" name="threshold" type="range" min="-70" max="-20"></label>
      <small>${tr('Vers −70 dB, le micro détecte les voix faibles. Vers −20 dB, il faut parler plus fort. Active le filtre pour couper les sons sous le seuil.')}</small>
      <div class="kv-meter"><meter min="-80" max="0" value="-80" aria-label="${tr('Niveau du micro')}"></meter><i></i></div>
      <p class="hint" data-measure></p>
      <button class="secondary" data-test>${tr('Tester le micro')}</button>
      <p role="status"></p>
      <footer><button class="secondary" data-reset>${tr('Par défaut')}</button><button class="primary" data-save>${tr('Enregistrer')}</button></footer>`;
    const q = (s) => d.querySelector(s);
    const mic = q('[name=mic]'),
      rate = q('[name=rate]'),
      threshold = q('[name=threshold]'),
      gate = q('[name=gate]'),
      status = q('[role=status]'),
      test = q('[data-test]');
    rates.forEach((r) => rate.add(new Option(r ? hz(r) : say('Automatique'), String(r))));
    if (prefs.mic) mic.add(new Option(say('Micro sélectionné'), prefs.mic));
    async function devices() {
      try {
        const list = (await navigator.mediaDevices.enumerateDevices()).filter(
          (m) => m.kind === 'audioinput' && m.deviceId,
        );
        if (!list.length) return;
        const chosen = mic.value;
        mic.length = 1;
        list.forEach((m, i) => mic.add(new Option(m.label || say('Micro {n}').replace('{n}', i + 1), m.deviceId)));
        if (chosen && !list.some((m) => m.deviceId === chosen))
          mic.add(new Option(say('Micro indisponible'), chosen));
        mic.value = chosen;
      } catch {}
    }
    const render = () => {
      q('output').textContent = threshold.value + ' dB';
      q('.kv-meter i').style.left = (Number(threshold.value) + 80) * 1.25 + '%';
    };
    function fill(v) {
      mic.value = v.mic;
      rate.value = String(v.rate);
      threshold.value = v.threshold;
      gate.checked = v.gate;
      render();
    }
    const values = () => ({
      mic: mic.value,
      rate: Number(rate.value),
      threshold: Number(threshold.value),
      gate: gate.checked,
    });
    let capture,
      ctx,
      detach,
      db = -100,
      revision = 0;
    function cleanup() {
      revision++;
      detach?.();
      detach = null;
      capture?.getTracks().forEach((t) => t.stop());
      capture = null;
      ctx?.close().catch(() => {});
      ctx = null;
      db = -100;
      test.textContent = say('Tester le micro');
      test.disabled = false;
    }
    test.onclick = async () => {
      if (capture) return cleanup();
      const seq = ++revision;
      test.disabled = true;
      status.textContent = '';
      try {
        ctx = new AudioContext();
        ctx.resume().catch(() => {});
        const input = await navigator.mediaDevices.getUserMedia(constraints(Voice.config, values()));
        if (!d.open || current || seq !== revision) {
          input.getTracks().forEach((t) => t.stop());
          if (seq === revision) cleanup();
          return;
        }
        capture = input;
        const track = capture.getAudioTracks()[0];
        track.onended = cleanup;
        detach = meter(ctx, track, (level) => {
          db = level;
        });
        devices();
        test.disabled = false;
        test.textContent = say('Terminer le test');
      } catch {
        if (seq !== revision) return;
        cleanup();
        status.textContent = say('Micro indisponible. Vérifie ton autorisation et le périphérique choisi.');
      }
    };
    const refresh = () => {
      if (current && ctx) cleanup();
      test.hidden = !!current;
      const track = current?.track || capture?.getAudioTracks()[0];
      const rateNow = track?.getSettings?.().sampleRate;
      const level = Math.max(-80, Math.round(current?.db ?? db));
      q('meter').value = level;
      const text = track
        ? (rateNow ? hz(rateNow) + ' · ' : '') +
          (track.enabled ? (level <= -80 ? say('Silence') : level + ' dB') : say('Micro coupé'))
        : say('Le test est local. Aucun son n’est envoyé.');
      if (q('[data-measure]').textContent !== text) q('[data-measure]').textContent = text;
    };
    fill(prefs);
    devices();
    refresh();
    threshold.oninput = render;
    mic.onchange = rate.onchange = cleanup;
    q('[data-reset]').onclick = () => {
      cleanup();
      fill({ mic: '', rate: 0, threshold: -48, gate: false });
    };
    q('[data-dismiss]').onclick = () => d.close();
    q('[data-save]').onclick = () => {
      const v = values();
      if (v.gate && ((current && !current.gate) || typeof AudioWorkletNode === 'undefined')) {
        status.textContent = say('Filtre indisponible sur cet appareil. Désactive-le pour enregistrer.');
        return;
      }
      try {
        localStorage.setItem(storageKey(id), JSON.stringify(v));
      } catch {
        status.textContent = say('Stockage local indisponible.');
        return;
      }
      if (current?.id === id) {
        current.prefs = v;
        current.gate?.port.postMessage(v.gate ? v.threshold : 0);
      }
      d.close();
    };
    const timer = setInterval(refresh, 120);
    const close = () => {
      cleanup();
      d.close();
    };
    window.addEventListener('pagehide', close);
    d.onclose = () => {
      clearInterval(timer);
      cleanup();
      window.removeEventListener('pagehide', close);
      d.remove();
    };
    document.body.append(d);
    d.showModal();
  }
  return {
    begin,
    enable,
    stop,
    observe,
    forget,
    mute,
    openSettings,
    onEnd(fn) {
      if (current?.track) current.track.onended = fn;
    },
    isSpeaking: (id) => !!current?.active.has(id),
    resume() {
      if (current?.ctx?.state === 'suspended') current.ctx.resume().catch(() => {});
    },
  };
})();
