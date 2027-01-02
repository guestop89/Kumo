'use strict';
// Son de l'appel : capture traitée, niveau de chaque personne et sortie. Aucun relevé ne quitte cet appareil.
const KumoVoiceAudio = (() => {
  const loaded = new WeakMap();
  // 48 kHz du micro jusqu'à Opus : aucune conversion inutile.
  function newContext() {
    if (typeof AudioContext !== 'function') return null;
    try {
      return new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    } catch {
      return new AudioContext();
    }
  }
  async function awake(ctx) {
    if (ctx.state !== 'running')
      await Promise.race([ctx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 1200))]);
    return ctx.state === 'running';
  }
  let brain;
  const network = () =>
    (brain ||= fetch('assets/voix-nette.bin')
      .then((r) => (r.ok || r.status === 0 ? r.arrayBuffer() : null))
      .then((b) => (b?.byteLength > 1e6 ? b : null))
      .catch(() => null)
      .then((b) => {
        if (!b) brain = null;
        return b;
      }));
  // Branche un micro sur la chaîne de voix. Renvoie null si l'appareil ne sait pas le faire.
  async function chain(ctx, mic, listener) {
    if (!ctx?.audioWorklet || !(await awake(ctx))) return null;
    if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule('voice-gate.js'));
    await loaded.get(ctx);
    const gate = new AudioWorkletNode(ctx, 'kumo-gate', {
      channelCount: 1,
      channelCountMode: 'explicit',
      outputChannelCount: [1],
      processorOptions: KumoVoiceQuality.chain(),
    });
    let told = false;
    gate.port.onmessage = ({ data }) => {
      if (data.heavy && !told) {
        told = true;
        notify(KumoI18n.t('Voix nette demande trop à cet appareil : le filtre léger prend le relais.'));
      }
      if ('db' in data) listener?.(data);
    };
    // Le réseau de neurones arrive dès qu'il est lu : rejoindre un vocal n'attend pas. D'ici là, le filtre simple agit.
    const learn = () => KumoVoiceQuality.net() && !gate.taught && ((gate.taught = true), network().then((bytes) => bytes && gate.port.postMessage({ net: bytes })));
    gate.learn = learn;
    learn();
    const source = ctx.createMediaStreamSource(mic);
    source.connect(gate);
    return { gate, source };
  }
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
  const stopTracks = (stream) => stream?.getTracks().forEach((t) => t.stop());
  // Micro, puis chaîne si le préréglage est une voix. La musique passe telle quelle, en stéréo.
  async function capture(state, cfg) {
    const mic = await KumoVoiceQuality.open(cfg);
    if (state !== current) {
      stopTracks(mic);
      throw Error('cancelled');
    }
    let parts = null;
    if (KumoVoiceQuality.processed())
      try {
        parts = await chain(state.ctx, mic, (now) => {
          if (state.parts !== parts) return;
          state.clean = !!now.clean;
          heard(state, now.db, now.open);
        });
      } catch {
        parts = null;
      }
    if (state !== current) {
      stopTracks(mic);
      throw Error('cancelled');
    }
    return { mic, parts };
  }
  function install(state, { mic, parts }) {
    const old = { mic: state.mic, parts: state.parts };
    state.detach?.();
    state.detach = null;
    state.mic = mic;
    state.parts = parts;
    state.track = mic.getAudioTracks()[0];
    if (parts) {
      state.dst ||= state.ctx.createMediaStreamDestination();
      parts.gate.connect(state.dst);
    } else if (state.ctx)
      state.detach = meter(state.ctx, state.track, (db) => heard(state, db, db >= -48));
    if (old.mic) old.mic.getAudioTracks()[0].onended = null;
    old.parts?.source.disconnect();
    old.parts?.gate.disconnect();
    stopTracks(old.mic);
    // Avec la chaîne, la piste envoyée reste la même : changer de micro ne coupe pas l'appel.
    return parts ? state.dst.stream : mic;
  }
  async function begin(id, cfg) {
    stop();
    const state = (current = { id, monitors: new Map(), active: new Set(), db: -100, last: 0 });
    state.ctx = newContext();
    state.ctx?.resume().catch(() => {});
    KumoVoiceQuality.sink(state.ctx);
    return install(state, await capture(state, cfg));
  }
  async function swap(cfg) {
    const state = current;
    if (!state) throw Error('cancelled');
    const next = await capture(state, cfg);
    next.mic.getAudioTracks()[0].enabled = state.track.enabled;
    return install(state, next);
  }
  const tune = () => {
    const gate = current?.parts?.gate;
    gate?.port.postMessage(KumoVoiceQuality.chain());
    gate?.learn();
  };

  // ---- Qui parle
  function speak(state, member) {
    const speaking = [...state.monitors.values()].some((m) => m.id === member && m.on) || (member === state.id && !!state.self);
    if (state.active.has(member) === speaking) return;
    if (speaking) state.active.add(member);
    else state.active.delete(member);
    window.dispatchEvent(new CustomEvent('kumo-speaking', { detail: { user: member, speaking } }));
  }
  function heard(state, db, open) {
    if (state !== current) return;
    const enabled = state.track.enabled;
    state.db = enabled ? db : -100;
    const now = performance.now();
    if (enabled && open && db > -62) state.last = now;
    state.self = enabled && now - state.last < 250;
    speak(state, state.id);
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
    m.boost?.source.disconnect();
    m.boost?.gain.disconnect();
    current.monitors.delete(key);
    speak(current, m.id);
  }
  function observe(key, id, track) {
    forget(key);
    const state = current;
    if (!state?.ctx) return;
    const m = { id, track, until: 0, on: false, muted: false, loud: null };
    m.stop = meter(state.ctx, track, (db) => {
      const now = performance.now();
      if (!m.muted && db >= -48) {
        m.until = now + 250;
        // Force moyenne de sa voix, sur quelques secondes de parole seulement.
        if (db > -42) m.loud = m.loud === null ? db : m.loud + (db - m.loud) * 0.02;
      }
      const on = !m.muted && now < m.until;
      if (on !== m.on) {
        m.on = on;
        speak(state, id);
        if (!on) window.dispatchEvent(new Event('kumo-balance'));
      }
    });
    state.monitors.set(key, m);
  }
  // Rapproche les voix d'un même niveau : au plus 9 dB vers le bas ou 8 dB vers le haut.
  function balance(key) {
    const loud = current?.monitors.get(key)?.loud;
    if (loud == null || !KumoVoiceQuality.equal()) return 1;
    return Math.max(0.35, Math.min(2.5, 10 ** ((-24 - loud) / 20)));
  }
  // Au-delà de 100 %, la voix passe par un amplificateur limité. En dessous, lecture directe.
  function play(key, audio, volume) {
    const state = current,
      m = state?.monitors.get(key);
    const able = m && volume > 1 && state.ctx.state === 'running' && KumoVoiceQuality.canSink(state.ctx);
    if (!able) {
      if (m?.boost) m.boost.gain.gain.value = 0;
      audio.volume = Math.min(1, volume);
      return;
    }
    if (!state.out) {
      state.out = state.ctx.createDynamicsCompressor();
      Object.entries({ threshold: -8, knee: 6, ratio: 14, attack: 0.002, release: 0.12 }).forEach(([k, v]) => (state.out[k].value = v));
      state.out.connect(state.ctx.destination);
    }
    if (!m.boost) {
      const source = state.ctx.createMediaStreamSource(new MediaStream([m.track])),
        gain = state.ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(state.out);
      m.boost = { source, gain };
    }
    // L'élément continue de tourner à zéro : sans lui, Chrome arrête la piste distante.
    audio.volume = 0;
    m.boost.gain.gain.setTargetAtTime(audio.muted ? 0 : volume, state.ctx.currentTime, 0.05);
  }
  function enable(enabled) {
    if (!current?.track) return;
    current.track.enabled = enabled;
    if (!enabled) heard(current, -100, false);
  }
  function stop() {
    const state = current;
    if (!state) return;
    for (const key of [...state.monitors.keys()]) forget(key);
    state.self = false;
    speak(state, state.id);
    state.detach?.();
    state.parts?.source.disconnect();
    state.parts?.gate.disconnect();
    stopTracks(state.mic);
    stopTracks(state.dst?.stream);
    state.ctx?.close().catch(() => {});
    current = null;
  }
  return {
    begin,
    swap,
    tune,
    chain,
    newContext,
    enable,
    stop,
    observe,
    forget,
    mute,
    balance,
    play,
    sink: () => KumoVoiceQuality.sink(current?.ctx),
    openSettings: () => KumoSettings.open('sound'),
    onEnd(fn) {
      if (current?.track) current.track.onended = fn;
    },
    isSpeaking: (id) => !!current?.active.has(id),
    level: () => current?.db ?? -100,
    clean: () => !!current?.clean && KumoVoiceQuality.net(),
    resume() {
      if (current?.ctx && current.ctx.state !== 'running') current.ctx.resume().catch(() => {});
    },
  };
})();
